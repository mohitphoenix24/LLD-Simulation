// @step book
#include <algorithm>
#include <deque>
#include <iostream>
#include <memory>
#include <set>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

enum class ItemStatus { AVAILABLE, LOANED, ON_HOLD, LOST };

struct Book {                       // the title: one row in the catalog
    string isbn, title, author, subject;
};

// @step item
class BookItem {                    // one physical copy on the shelf
public:
    string barcode, isbn;
    ItemStatus status = ItemStatus::AVAILABLE;
    string holder;                  // member id while LOANED or ON_HOLD
    int dueDay = 0;
    BookItem(string barcode, string isbn) : barcode(move(barcode)), isbn(move(isbn)) {}
};

// @step member
class Member {
public:
    static constexpr int MAX_BOOKS = 3;
    string id, name;
    vector<string> loans;           // barcodes currently borrowed
    int fines = 0;
    Member(string id, string name) : id(move(id)), name(move(name)) {}
    bool canBorrow() const { return (int)loans.size() < MAX_BOOKS && fines == 0; }
};

// @step catalog
class Catalog {
    unordered_map<string, Book> books;                       // isbn -> book
    unordered_map<string, set<string>> index;                // word -> isbns (inverted index)

    static vector<string> words(const string& s) {
        vector<string> out;
        string w;
        istringstream in(s);
        while (in >> w) {
            transform(w.begin(), w.end(), w.begin(), ::tolower);
            out.push_back(w);
        }
        return out;
    }
public:
    void add(const Book& b) {
        books[b.isbn] = b;
        for (const string& field : {b.title, b.author, b.subject})
            for (const string& w : words(field)) index[w].insert(b.isbn);
    }
    const Book& get(const string& isbn) const { return books.at(isbn); }

    // Every query word must match (AND). Each lookup is O(1) on average.
    vector<Book> search(const string& query) const {
        set<string> hits;
        bool first = true;
        for (const string& w : words(query)) {
            auto it = index.find(w);
            set<string> found = it == index.end() ? set<string>{} : it->second;
            if (first) { hits = found; first = false; continue; }
            set<string> both;
            set_intersection(hits.begin(), hits.end(), found.begin(), found.end(),
                             inserter(both, both.begin()));
            hits = both;
        }
        vector<Book> out;
        for (const string& isbn : hits) out.push_back(books.at(isbn));
        return out;
    }
};

// @step fine
class FinePolicy {                  // Strategy
public:
    virtual ~FinePolicy() = default;
    virtual int fine(int daysLate) const = 0;
};

class FlatPerDayFine : public FinePolicy {
    int perDay;
public:
    explicit FlatPerDayFine(int perDay) : perDay(perDay) {}
    int fine(int daysLate) const override { return max(0, daysLate) * perDay; }
};

// @step notify
class Notifier {                    // Observer
public:
    virtual ~Notifier() = default;
    virtual void notify(const Member& m, const string& msg) = 0;
};

class EmailNotifier : public Notifier {
public:
    void notify(const Member& m, const string& msg) override {
        cout << "  [email to " << m.name << "] " << msg << "\n";
    }
};

// @step library
class Library {
    static constexpr int LOAN_DAYS = 14;
    Catalog catalog;
    unordered_map<string, BookItem> items;            // barcode -> copy
    unordered_map<string, Member> members;            // id -> member
    unordered_map<string, deque<string>> waitlist;    // isbn -> member ids, FIFO
    unique_ptr<FinePolicy> finePolicy = make_unique<FlatPerDayFine>(5);
    vector<Notifier*> notifiers;
    int today = 0;
public:
    Catalog& getCatalog() { return catalog; }
    void subscribe(Notifier* n) { notifiers.push_back(n); }
    void advanceDays(int d) { today += d; cout << "  ... day " << today << "\n"; }

    void addBook(const Book& b, int copies) {
        catalog.add(b);
        for (int i = 1; i <= copies; ++i) {
            string bc = b.isbn + "-" + to_string(i);
            items.emplace(bc, BookItem(bc, b.isbn));
        }
    }
    void addMember(const string& id, const string& name) { members.emplace(id, Member(id, name)); }

    bool checkout(const string& memberId, const string& isbn) {
        Member& m = members.at(memberId);
        if (!m.canBorrow()) { cout << "  " << m.name << " cannot borrow: limit reached or unpaid fine\n"; return false; }
        BookItem* pick = nullptr;
        for (auto& [bc, it] : items) {
            if (it.isbn != isbn) continue;
            if (it.status == ItemStatus::ON_HOLD && it.holder == memberId) { pick = &it; break; }
            if (it.status == ItemStatus::AVAILABLE && !pick) pick = &it;
        }
        if (!pick) { cout << "  no free copy of '" << catalog.get(isbn).title << "'\n"; return false; }
        pick->status = ItemStatus::LOANED;
        pick->holder = memberId;
        pick->dueDay = today + LOAN_DAYS;
        m.loans.push_back(pick->barcode);
        cout << "  " << m.name << " borrowed " << pick->barcode << ", due day " << pick->dueDay << "\n";
        return true;
    }

    void reserve(const string& memberId, const string& isbn) {
        waitlist[isbn].push_back(memberId);
        cout << "  " << members.at(memberId).name << " is #" << waitlist[isbn].size()
             << " in line for '" << catalog.get(isbn).title << "'\n";
    }

    void returnBook(const string& barcode) {
        BookItem& it = items.at(barcode);
        Member& m = members.at(it.holder);
        int f = finePolicy->fine(today - it.dueDay);
        m.fines += f;
        m.loans.erase(find(m.loans.begin(), m.loans.end(), barcode));
        cout << "  " << m.name << " returned " << barcode;
        if (f > 0) cout << " late, fine Rs " << f;
        cout << "\n";

        auto& line = waitlist[it.isbn];
        if (!line.empty()) {                          // hold it for the next person in line
            string next = line.front();
            line.pop_front();
            it.status = ItemStatus::ON_HOLD;
            it.holder = next;
            for (auto* n : notifiers)
                n->notify(members.at(next), "'" + catalog.get(it.isbn).title + "' is waiting for you");
        } else {
            it.status = ItemStatus::AVAILABLE;
            it.holder.clear();
        }
    }

    void payFine(const string& memberId) {
        Member& m = members.at(memberId);
        cout << "  " << m.name << " paid Rs " << m.fines << "\n";
        m.fines = 0;
    }
};

// @step main
int main() {
    Library lib;
    EmailNotifier email;
    lib.subscribe(&email);
    lib.addBook({"111", "Clean Code", "Robert Martin", "software craft"}, 1);
    lib.addBook({"222", "Design Patterns", "Gang of Four", "software design"}, 2);
    lib.addMember("m1", "Alice");
    lib.addMember("m2", "Bob");

    cout << "search 'software': ";
    for (const auto& b : lib.getCatalog().search("software")) cout << b.title << "; ";
    cout << "\n";

    lib.checkout("m1", "111");          // Alice takes the only copy
    lib.checkout("m2", "111");          // Bob cannot
    lib.reserve("m2", "111");           // so he joins the waitlist
    lib.advanceDays(20);                // 6 days past due
    lib.returnBook("111-1");            // fine for Alice, hold + email for Bob
    lib.checkout("m1", "222");          // blocked by Alice's fine
    lib.payFine("m1");
    lib.checkout("m1", "222");
    lib.checkout("m2", "111");          // Bob collects his hold
    return 0;
}
