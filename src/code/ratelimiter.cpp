// @step clock
#include <algorithm>
#include <atomic>
#include <cmath>
#include <deque>
#include <iomanip>
#include <iostream>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>
using namespace std;

// Time is injected, never read from the system directly: tests and this demo move it by hand.
class Clock {
public:
    virtual ~Clock() = default;
    virtual long long nowMs() const = 0;
};

class ManualClock : public Clock {
    long long t = 0;
public:
    long long nowMs() const override { return t; }
    void set(long long ms) { t = ms; }
    void advance(long long ms) { t += ms; }
};

// @step limiter
struct Decision {
    bool allowed;
    long long remaining;      // requests left right now (sent back as X-RateLimit-Remaining)
    long long retryAfterMs;   // when it is worth trying again (sent back as Retry-After)
};

class RateLimiter {
public:
    virtual ~RateLimiter() = default;
    virtual Decision allow(const string& key) = 0;   // key = who is being limited: user id, API key, IP
    virtual string name() const = 0;
};

// @step fixed
// Count requests per calendar window: [0, 1000), [1000, 2000) ...
class FixedWindowLimiter : public RateLimiter {
    struct Window { long long start = -1, count = 0; };
    const Clock& clock;
    long long limit, windowMs;
    unordered_map<string, Window> windows;
    mutex mtx;
public:
    FixedWindowLimiter(const Clock& c, long long limit, long long windowMs) : clock(c), limit(limit), windowMs(windowMs) {}
    Decision allow(const string& key) override {
        lock_guard<mutex> guard(mtx);
        long long now = clock.nowMs(), start = now / windowMs * windowMs;
        Window& w = windows[key];
        if (w.start != start) { w.start = start; w.count = 0; }      // a new window: the counter resets
        if (w.count < limit) { ++w.count; return {true, limit - w.count, 0}; }
        return {false, 0, start + windowMs - now};
    }
    string name() const override { return "fixed window"; }
};

// @step sliding_log
// Remember the time of every accepted request; count those inside the last windowMs.
class SlidingLogLimiter : public RateLimiter {
    const Clock& clock;
    long long limit, windowMs;
    unordered_map<string, deque<long long>> logs;
    mutex mtx;
public:
    SlidingLogLimiter(const Clock& c, long long limit, long long windowMs) : clock(c), limit(limit), windowMs(windowMs) {}
    Decision allow(const string& key) override {
        lock_guard<mutex> guard(mtx);
        long long now = clock.nowMs();
        deque<long long>& log = logs[key];
        while (!log.empty() && log.front() <= now - windowMs) log.pop_front();   // forget what slid out
        if ((long long)log.size() < limit) { log.push_back(now); return {true, limit - (long long)log.size(), 0}; }
        return {false, 0, log.front() + windowMs - now};                        // when the oldest slides out
    }
    string name() const override { return "sliding log"; }
};

// @step sliding_counter
// Two counters per key. Estimate the last windowMs as: previous window, weighted by how much of it
// still overlaps, plus the current window. O(1) memory, close to the sliding log in accuracy.
class SlidingWindowCounterLimiter : public RateLimiter {
    struct State { long long start = -1, curr = 0, prev = 0; };
    const Clock& clock;
    long long limit, windowMs;
    unordered_map<string, State> states;
    mutex mtx;
public:
    SlidingWindowCounterLimiter(const Clock& c, long long limit, long long windowMs) : clock(c), limit(limit), windowMs(windowMs) {}
    Decision allow(const string& key) override {
        lock_guard<mutex> guard(mtx);
        long long now = clock.nowMs(), start = now / windowMs * windowMs;
        State& s = states[key];
        if (s.start != start) {
            s.prev = (s.start == start - windowMs) ? s.curr : 0;      // older than one window: nothing overlaps
            s.curr = 0;
            s.start = start;
        }
        double prevWeight = double(windowMs - (now - start)) / windowMs;
        double estimate = s.prev * prevWeight + s.curr;
        if (estimate + 1 <= limit) { ++s.curr; return {true, (long long)(limit - estimate - 1), 0}; }
        return {false, 0, start + windowMs - now};                     // upper bound
    }
    string name() const override { return "sliding counter"; }
};

// @step token
// A bucket of `capacity` tokens refilled at `perSec`. A request takes one token.
// Refill is computed from elapsed time when a request arrives: no background timer.
class TokenBucketLimiter : public RateLimiter {
    struct Bucket { double tokens; long long last; };
    const Clock& clock;
    long long capacity;
    double perSec;
    unordered_map<string, Bucket> buckets;
    mutex mtx;
public:
    TokenBucketLimiter(const Clock& c, long long capacity, double perSec) : clock(c), capacity(capacity), perSec(perSec) {}
    Decision allow(const string& key) override {
        lock_guard<mutex> guard(mtx);
        long long now = clock.nowMs();
        auto it = buckets.find(key);
        if (it == buckets.end()) it = buckets.emplace(key, Bucket{double(capacity), now}).first;   // new keys start full
        Bucket& b = it->second;
        b.tokens = min(double(capacity), b.tokens + (now - b.last) * perSec / 1000.0);
        b.last = now;
        if (b.tokens >= 1) { b.tokens -= 1; return {true, (long long)b.tokens, 0}; }
        return {false, 0, (long long)ceil((1 - b.tokens) * 1000 / perSec)};
    }
    string name() const override { return "token bucket"; }
};

// @step leaky
// The mirror image: each request pours one unit into a bucket that drains at `leakPerSec`.
// If it would overflow, reject. Output never exceeds the drain rate: traffic is smoothed.
class LeakyBucketLimiter : public RateLimiter {
    struct Bucket { double level = 0; long long last = 0; };
    const Clock& clock;
    long long capacity;
    double leakPerSec;
    unordered_map<string, Bucket> buckets;
    mutex mtx;
public:
    LeakyBucketLimiter(const Clock& c, long long capacity, double leakPerSec) : clock(c), capacity(capacity), leakPerSec(leakPerSec) {}
    Decision allow(const string& key) override {
        lock_guard<mutex> guard(mtx);
        long long now = clock.nowMs();
        auto it = buckets.find(key);
        if (it == buckets.end()) it = buckets.emplace(key, Bucket{0, now}).first;
        Bucket& b = it->second;
        b.level = max(0.0, b.level - (now - b.last) * leakPerSec / 1000.0);
        b.last = now;
        if (b.level + 1 <= capacity) { b.level += 1; return {true, (long long)(capacity - b.level), 0}; }
        return {false, 0, (long long)ceil((b.level + 1 - capacity) * 1000 / leakPerSec)};
    }
    string name() const override { return "leaky bucket"; }
};

// @step factory
enum class Algorithm { FIXED_WINDOW, SLIDING_LOG, SLIDING_COUNTER, TOKEN_BUCKET, LEAKY_BUCKET };

// "limit requests per windowMs". Buckets read it as capacity = limit, rate = limit per window.
struct Rule { Algorithm algo; long long limit; long long windowMs; };

class LimiterFactory {
public:
    static unique_ptr<RateLimiter> create(const Rule& r, const Clock& c) {
        double perSec = r.limit * 1000.0 / r.windowMs;
        switch (r.algo) {
            case Algorithm::FIXED_WINDOW:    return make_unique<FixedWindowLimiter>(c, r.limit, r.windowMs);
            case Algorithm::SLIDING_LOG:     return make_unique<SlidingLogLimiter>(c, r.limit, r.windowMs);
            case Algorithm::SLIDING_COUNTER: return make_unique<SlidingWindowCounterLimiter>(c, r.limit, r.windowMs);
            case Algorithm::TOKEN_BUCKET:    return make_unique<TokenBucketLimiter>(c, r.limit, perSec);
            default:                         return make_unique<LeakyBucketLimiter>(c, r.limit, perSec);
        }
    }
};

// @step service
// What the API gateway calls for every request: one rule per route, one counter per client.
class RateLimiterService {
    const Clock& clock;
    unordered_map<string, unique_ptr<RateLimiter>> byRoute;
public:
    explicit RateLimiterService(const Clock& c) : clock(c) {}
    void addRule(const string& route, const Rule& r) { byRoute[route] = LimiterFactory::create(r, clock); }

    int handle(const string& route, const string& client) {
        cout << "  t=" << setw(5) << clock.nowMs() << "  " << setw(7) << left << client << setw(8) << route << right;
        auto it = byRoute.find(route);
        if (it == byRoute.end()) { cout << "200 (no rule)\n"; return 200; }
        Decision d = it->second->allow(client);
        if (d.allowed) { cout << "200 remaining " << d.remaining << "\n"; return 200; }
        cout << "429 retry after " << d.retryAfterMs << " ms\n";
        return 429;
    }
};

// @step main
int main() {
    ManualClock clock;

    // 1. Same traffic, five algorithms: 5 per second allowed, 5 requests at t=990 and 5 at t=1000
    cout << "boundary burst (limit 5 per 1000 ms):\n";
    for (Algorithm a : {Algorithm::FIXED_WINDOW, Algorithm::SLIDING_LOG, Algorithm::SLIDING_COUNTER,
                        Algorithm::TOKEN_BUCKET, Algorithm::LEAKY_BUCKET}) {
        auto lim = LimiterFactory::create({a, 5, 1000}, clock);
        string marks;
        int ok = 0;
        for (long long t : {990, 1000}) {
            clock.set(t);
            for (int i = 0; i < 5; ++i) { bool y = lim->allow("u").allowed; ok += y; marks += y ? '#' : '.'; }
            marks += ' ';
        }
        cout << "  " << setw(16) << left << lim->name() << right << marks << ok << " of 10\n";
    }

    // 2. A gateway with two routes
    cout << "gateway:\n";
    clock.set(0);
    RateLimiterService svc(clock);
    svc.addRule("/login", {Algorithm::SLIDING_LOG, 3, 60000});        // 3 tries a minute
    svc.addRule("/search", {Algorithm::TOKEN_BUCKET, 5, 1000});       // bursts of 5, 5 a second
    for (int i = 0; i < 4; ++i) svc.handle("/login", "alice");
    svc.handle("/login", "bob");                                       // each client has its own counter
    for (int i = 0; i < 6; ++i) svc.handle("/search", "alice");
    clock.advance(400);
    svc.handle("/search", "alice");
    svc.handle("/search", "alice");
    svc.handle("/search", "alice");
    svc.handle("/health", "alice");

    // 3. Eight threads race for 20 tokens; the mutex lets exactly 20 through
    clock.set(5000);
    TokenBucketLimiter shared(clock, 20, 1);
    atomic<int> granted{0};
    vector<thread> pool;
    for (int t = 0; t < 8; ++t)
        pool.emplace_back([&] { for (int i = 0; i < 10; ++i) if (shared.allow("api-key-1").allowed) ++granted; });
    for (auto& th : pool) th.join();
    cout << "8 threads x 10 requests, capacity 20: " << granted << " allowed\n";
    return 0;
}
