// @step models
#include <iomanip>
#include <iostream>
#include <map>
#include <queue>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
using namespace std;

struct User { string id, name; };

// Money is stored in paise (1 rupee = 100 paise). Integers never drift like doubles do.
struct Split { string userId; long amount = 0; };

string rupees(long paise) {
    ostringstream out;
    out << "Rs " << fixed << setprecision(2) << paise / 100.0;
    return out.str();
}

// @step strategy
class SplitStrategy {
public:
    virtual ~SplitStrategy() = default;
    // `values` means something different per strategy: nothing, exact paise, or percents
    virtual vector<Split> split(long total, const vector<string>& users, const vector<long>& values) const = 0;
};

class EqualSplit : public SplitStrategy {
public:
    vector<Split> split(long total, const vector<string>& users, const vector<long>&) const override {
        long n = (long)users.size(), base = total / n, extra = total % n;
        vector<Split> out;
        for (long i = 0; i < n; ++i) out.push_back({users[i], base + (i < extra ? 1 : 0)});   // spread leftover paise
        return out;
    }
};

class ExactSplit : public SplitStrategy {
public:
    vector<Split> split(long total, const vector<string>& users, const vector<long>& values) const override {
        if (values.size() != users.size()) throw invalid_argument("one amount per person");
        long sum = 0;
        for (long v : values) sum += v;
        if (sum != total) throw invalid_argument("exact amounts add up to " + rupees(sum) + ", not " + rupees(total));
        vector<Split> out;
        for (size_t i = 0; i < users.size(); ++i) out.push_back({users[i], values[i]});
        return out;
    }
};

class PercentSplit : public SplitStrategy {
public:
    vector<Split> split(long total, const vector<string>& users, const vector<long>& values) const override {
        if (values.size() != users.size()) throw invalid_argument("one percent per person");
        long pct = 0;
        for (long v : values) pct += v;
        if (pct != 100) throw invalid_argument("percents add up to " + to_string(pct) + ", not 100");
        vector<Split> out;
        long given = 0;
        for (size_t i = 0; i < users.size(); ++i) {
            long share = (i + 1 == users.size()) ? total - given : total * values[i] / 100;  // last one absorbs rounding
            given += share;
            out.push_back({users[i], share});
        }
        return out;
    }
};

// @step expense
struct Expense {
    string id, description, paidBy;
    long amount;
    vector<Split> splits;
};

// @step balances
// bal[a][b] > 0 means b owes a that much. Every entry has a mirror: bal[b][a] = -bal[a][b].
class BalanceSheet {
    map<string, map<string, long>> bal;
public:
    void record(const string& payer, const Split& s) {
        if (s.userId == payer) return;             // your own share is not a debt
        bal[payer][s.userId] += s.amount;
        bal[s.userId][payer] -= s.amount;
    }
    void settle(const string& from, const string& to, long amount) {
        bal[to][from] -= amount;
        bal[from][to] += amount;
    }
    // Net position per person: positive = others owe you
    map<string, long> net() const {
        map<string, long> n;
        for (const auto& [a, row] : bal)
            for (const auto& [b, v] : row) n[a] += v;
        return n;
    }
    vector<pair<pair<string, string>, long>> debts() const {     // ((debtor, creditor), amount)
        vector<pair<pair<string, string>, long>> out;
        for (const auto& [a, row] : bal)
            for (const auto& [b, v] : row)
                if (v > 0) out.push_back({{b, a}, v});
        return out;
    }
};

// @step simplify
struct Transfer { string from, to; long amount; };

class DebtSimplifier {
public:
    // Greedy: the biggest debtor pays the biggest creditor, repeat.
    // Uses at most (people - 1) transfers instead of one per pair.
    static vector<Transfer> simplify(const map<string, long>& net) {
        priority_queue<pair<long, string>> creditors, debtors;   // max-heaps by amount
        for (const auto& [u, v] : net) {
            if (v > 0) creditors.push({v, u});
            else if (v < 0) debtors.push({-v, u});
        }
        vector<Transfer> out;
        while (!creditors.empty() && !debtors.empty()) {
            auto [c, cu] = creditors.top(); creditors.pop();
            auto [d, du] = debtors.top(); debtors.pop();
            long x = min(c, d);
            out.push_back({du, cu, x});
            if (c > x) creditors.push({c - x, cu});
            if (d > x) debtors.push({d - x, du});
        }
        return out;
    }
};

// @step service
class Splitwise {
    map<string, User> users;
    vector<Expense> expenses;
    BalanceSheet sheet;
    int nextId = 1;
public:
    void addUser(const string& id, const string& name) { users[id] = {id, name}; }
    const string& name(const string& id) const { return users.at(id).name; }

    Expense addExpense(const string& desc, const string& paidBy, long amount, const vector<string>& who,
                       const SplitStrategy& how, const vector<long>& values = {}) {
        vector<Split> splits = how.split(amount, who, values);       // throws if the input is invalid
        Expense e{"E" + to_string(nextId++), desc, paidBy, amount, splits};
        for (const auto& s : splits) sheet.record(paidBy, s);
        expenses.push_back(e);
        cout << "  " << e.id << " " << desc << ": " << name(paidBy) << " paid " << rupees(amount) << "\n";
        return e;
    }
    void settleUp(const string& from, const string& to, long amount) {
        sheet.settle(from, to, amount);
        cout << "  " << name(from) << " paid " << name(to) << " " << rupees(amount) << "\n";
    }
    void showBalances() const {
        for (const auto& [pair, amount] : sheet.debts())
            cout << "  " << name(pair.first) << " owes " << name(pair.second) << " " << rupees(amount) << "\n";
    }
    vector<Transfer> simplified() const { return DebtSimplifier::simplify(sheet.net()); }
};

// @step main
int main() {
    Splitwise app;
    for (auto [id, n] : vector<pair<string, string>>{{"a", "Asha"}, {"b", "Bilal"}, {"c", "Chen"}, {"d", "Dev"}})
        app.addUser(id, n);
    EqualSplit equal;
    ExactSplit exact;
    PercentSplit percent;

    app.addExpense("Dinner", "a", 120000, {"a", "b", "c", "d"}, equal);                       // 300 each
    app.addExpense("Cab", "b", 45000, {"b", "c", "d"}, exact, {10000, 20000, 15000});
    app.addExpense("Hotel", "c", 600000, {"a", "b", "c", "d"}, percent, {40, 20, 20, 20});
    try {
        app.addExpense("Snacks", "d", 10000, {"a", "b"}, exact, {3000, 3000});
    } catch (const invalid_argument& e) {
        cout << "  rejected: " << e.what() << "\n";
    }

    cout << "pairwise balances:\n";
    app.showBalances();
    cout << "simplified:\n";
    for (const auto& t : app.simplified())
        cout << "  " << app.name(t.from) << " pays " << app.name(t.to) << " " << rupees(t.amount) << "\n";

    app.settleUp("d", "c", 120000);
    cout << "after Dev settles with Chen:\n";
    app.showBalances();
    return 0;
}
