// @step model
#include <algorithm>
#include <iostream>
#include <map>
#include <memory>
#include <queue>
#include <set>
#include <string>
#include <vector>
using namespace std;

enum class Channel { EMAIL, SMS, PUSH };
enum class Priority { LOW = 0, NORMAL = 1, CRITICAL = 2 };

string channelName(Channel c) { return c == Channel::EMAIL ? "EMAIL" : c == Channel::SMS ? "SMS" : "PUSH"; }
string priorityName(Priority p) { return p == Priority::LOW ? "LOW" : p == Priority::NORMAL ? "NORMAL" : "CRITICAL"; }

struct Notification {
    string id, userId, category, templateId;
    map<string, string> params;
    Priority priority = Priority::NORMAL;
};

// One notification fans out into one Delivery per channel; each retries on its own.
struct Delivery {
    Notification n;
    Channel channel;
    int attempt = 1;
    long seq = 0;      // arrival order: breaks ties inside the same priority
    int dueMin = 0;
};

// @step template
class TemplateEngine {
    map<string, string> templates;
public:
    void add(const string& id, const string& text) { templates[id] = text; }
    // Replace every {key} with params[key]. Content lives in data, not in code.
    string render(const string& id, const map<string, string>& params) const {
        string s = templates.at(id);
        for (const auto& [k, v] : params) {
            string tag = "{" + k + "}";
            for (size_t pos = s.find(tag); pos != string::npos; pos = s.find(tag, pos + v.size()))
                s.replace(pos, tag.size(), v);
        }
        return s;
    }
};

// @step channels
class ChannelSender {
public:
    virtual ~ChannelSender() = default;
    virtual bool send(const string& userId, const string& text) = 0;   // false = provider failed
};

class EmailSender : public ChannelSender {
public:
    bool send(const string& user, const string& text) override {
        cout << "    EMAIL to " << user << ": " << text << "\n";
        return true;
    }
};

class SmsSender : public ChannelSender {
    int failuresLeft;                                  // simulates a flaky SMS gateway
public:
    explicit SmsSender(int failFirst) : failuresLeft(failFirst) {}
    bool send(const string& user, const string& text) override {
        if (failuresLeft > 0) { --failuresLeft; cout << "    SMS   to " << user << ": gateway timeout\n"; return false; }
        cout << "    SMS   to " << user << ": " << text << "\n";
        return true;
    }
};

class PushSender : public ChannelSender {
public:
    bool send(const string& user, const string& text) override {
        cout << "    PUSH  to " << user << ": " << text << "\n";
        return true;
    }
};

class SenderFactory {
public:
    static unique_ptr<ChannelSender> create(Channel c, int smsFailures = 0) {
        switch (c) {
            case Channel::EMAIL: return make_unique<EmailSender>();
            case Channel::SMS:   return make_unique<SmsSender>(smsFailures);
            default:             return make_unique<PushSender>();
        }
    }
};

// @step preferences
class UserPreferences {
    map<string, set<Channel>> optIn;                   // category -> channels the user wants
    int quietFrom = 22, quietTo = 7;                   // 22:00 to 07:00
public:
    void allow(const string& category, set<Channel> chs) { optIn[category] = move(chs); }
    set<Channel> channelsFor(const string& category) const {
        auto it = optIn.find(category);
        return it == optIn.end() ? set<Channel>{} : it->second;
    }
    bool isQuiet(int hour) const { return hour >= quietFrom || hour < quietTo; }
};

// @step ratelimit
// Token bucket: holds up to `capacity` tokens, refills `perMin` tokens a minute.
// Each notification spends one. Bursts up to capacity pass, then the steady rate applies.
class TokenBucket {
    double capacity, perMin, tokens;
    int lastMin = 0;
public:
    TokenBucket(double cap = 3, double rate = 0.5) : capacity(cap), perMin(rate), tokens(cap) {}
    bool tryTake(int nowMin) {
        tokens = min(capacity, tokens + (nowMin - lastMin) * perMin);
        lastMin = nowMin;
        if (tokens < 1) return false;
        tokens -= 1;
        return true;
    }
};

// @step retry
class RetryPolicy {
public:
    int maxAttempts = 3;
    // Exponential backoff: wait 1, 2, 4 ... minutes so a struggling provider can recover.
    int delayAfter(int attempt) const { return 1 << (attempt - 1); }
    bool canRetry(int attempt) const { return attempt < maxAttempts; }
};

// @step service
class NotificationService {
    struct ByPriority {      // CRITICAL first; same priority -> earlier seq first
        bool operator()(const Delivery& a, const Delivery& b) const {
            if (a.n.priority != b.n.priority) return a.n.priority < b.n.priority;
            return a.seq > b.seq;
        }
    };
    TemplateEngine& templates;
    map<string, UserPreferences>& prefs;
    map<Channel, unique_ptr<ChannelSender>> senders;
    map<string, TokenBucket> buckets;
    RetryPolicy retry;
    priority_queue<Delivery, vector<Delivery>, ByPriority> ready;
    vector<Delivery> delayed, deadLetters;
    long seq = 0;
public:
    NotificationService(TemplateEngine& t, map<string, UserPreferences>& p, int smsFailures) : templates(t), prefs(p) {
        for (Channel c : {Channel::EMAIL, Channel::SMS, Channel::PUSH}) senders[c] = SenderFactory::create(c, smsFailures);
    }

    void notify(const Notification& n, int nowMin, int hour) {
        cout << "  notify " << n.id << " " << n.category << " " << priorityName(n.priority) << "\n";
        const UserPreferences& p = prefs.at(n.userId);
        set<Channel> chs = p.channelsFor(n.category);
        if (chs.empty()) { cout << "    dropped: user opted out\n"; return; }
        bool critical = n.priority == Priority::CRITICAL;            // OTPs and security alerts skip both checks
        if (!critical && p.isQuiet(hour)) { cout << "    dropped: quiet hours\n"; return; }
        if (!critical && !buckets[n.userId].tryTake(nowMin)) { cout << "    dropped: rate limited\n"; return; }
        for (Channel c : chs) ready.push({n, c, 1, seq++, nowMin});
    }

    void tick(int nowMin) {
        cout << "tick t=" << nowMin << "\n";
        for (auto it = delayed.begin(); it != delayed.end();) {       // promote retries that are due
            if (it->dueMin <= nowMin) { ready.push(*it); it = delayed.erase(it); }
            else ++it;
        }
        while (!ready.empty()) {
            Delivery d = ready.top(); ready.pop();
            string text = templates.render(d.n.templateId, d.n.params);
            if (senders[d.channel]->send(d.n.userId, text)) continue;
            if (retry.canRetry(d.attempt)) {
                d.dueMin = nowMin + retry.delayAfter(d.attempt);
                cout << "    retry " << d.n.id << "/" << channelName(d.channel) << " attempt " << d.attempt + 1 << " at t=" << d.dueMin << "\n";
                ++d.attempt;
                delayed.push_back(d);
            } else {
                cout << "    dead letter: " << d.n.id << "/" << channelName(d.channel) << "\n";
                deadLetters.push_back(d);
            }
        }
    }
    size_t deadCount() const { return deadLetters.size(); }
};

// @step main
int main() {
    TemplateEngine t;
    t.add("otp", "Your OTP is {code}");
    t.add("ship", "Order {order} has shipped");
    t.add("promo", "{pct}% off today only");

    map<string, UserPreferences> prefs;
    prefs["asha"].allow("security", {Channel::SMS, Channel::PUSH});
    prefs["asha"].allow("orders", {Channel::EMAIL, Channel::PUSH});
    prefs["asha"].allow("marketing", {Channel::EMAIL});

    NotificationService svc(t, prefs, 2);              // the SMS gateway fails twice, then recovers

    // t=0, 2 pm: three arrive out of order; the queue sends the OTP first
    svc.notify({"N1", "asha", "marketing", "promo", {{"pct", "20"}}, Priority::LOW}, 0, 14);
    svc.notify({"N2", "asha", "orders", "ship", {{"order", "#4417"}}, Priority::NORMAL}, 0, 14);
    svc.notify({"N3", "asha", "security", "otp", {{"code", "4821"}}, Priority::CRITICAL}, 0, 14);
    svc.tick(0);
    svc.tick(1);
    svc.tick(3);

    // t=4, 11 pm: quiet hours hold back the promo but not the OTP
    svc.notify({"N4", "asha", "marketing", "promo", {{"pct", "30"}}, Priority::LOW}, 4, 23);
    svc.notify({"N5", "asha", "security", "otp", {{"code", "7730"}}, Priority::CRITICAL}, 4, 23);
    svc.tick(4);

    // t=5: a burst of four promos; the bucket lets three through
    for (int i = 6; i <= 9; ++i)
        svc.notify({"N" + to_string(i), "asha", "marketing", "promo", {{"pct", to_string(i * 5)}}, Priority::LOW}, 5, 14);
    svc.tick(5);
    cout << "dead letters: " << svc.deadCount() << "\n";
    return 0;
}
