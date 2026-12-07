// @step entities
#include <atomic>
#include <iostream>
#include <map>
#include <mutex>
#include <optional>
#include <set>
#include <string>
#include <thread>
#include <unordered_map>
#include <utility>
#include <vector>
using namespace std;

enum class SeatCategory { SILVER, GOLD, RECLINER };

struct Movie   { string id, title; int minutes; };
struct Seat    { string id; SeatCategory category; int price; };
struct Screen  { string id; vector<Seat> seats; };
struct Theatre { string id, name, city; vector<Screen> screens; };

// @step show
struct Show {                       // one movie on one screen at one time
    string id;
    Movie movie;
    const Screen* screen;
    long startTime;
    set<string> booked;             // seats sold for good

    int priceOf(const string& seatId) const {
        for (const auto& s : screen->seats) if (s.id == seatId) return s.price;
        return 0;
    }
};

// @step lock
class SeatLockProvider {            // interface: swap in-memory for Redis later
public:
    virtual ~SeatLockProvider() = default;
    virtual bool lockSeats(const string& show, const vector<string>& seats, const string& user, long now) = 0;
    virtual bool validate(const string& show, const string& seat, const string& user, long now) = 0;
    virtual void unlock(const string& show, const vector<string>& seats, const string& user) = 0;
};

class InMemorySeatLockProvider : public SeatLockProvider {
    struct Lock { string user; long expiresAt; };
    map<pair<string, string>, Lock> locks;          // (show, seat) -> lock
    mutex mtx;
    long ttl;

    bool heldByOther(const string& show, const string& seat, const string& user, long now) const {
        auto it = locks.find({show, seat});
        return it != locks.end() && it->second.expiresAt > now && it->second.user != user;
    }
public:
    explicit InMemorySeatLockProvider(long ttlSeconds) : ttl(ttlSeconds) {}

    // All or nothing: every seat is locked for `user`, or none is.
    bool lockSeats(const string& show, const vector<string>& seats, const string& user, long now) override {
        lock_guard<mutex> g(mtx);
        for (const auto& s : seats) if (heldByOther(show, s, user, now)) return false;
        for (const auto& s : seats) locks[{show, s}] = {user, now + ttl};
        return true;
    }
    bool validate(const string& show, const string& seat, const string& user, long now) override {
        lock_guard<mutex> g(mtx);
        auto it = locks.find({show, seat});
        return it != locks.end() && it->second.user == user && it->second.expiresAt > now;
    }
    void unlock(const string& show, const vector<string>& seats, const string& user) override {
        lock_guard<mutex> g(mtx);
        for (const auto& s : seats) {
            auto it = locks.find({show, s});
            if (it != locks.end() && it->second.user == user) locks.erase(it);
        }
    }
};

// @step booking
enum class BookingStatus { PENDING, CONFIRMED, EXPIRED, FAILED };

struct Booking {
    string id, showId, user;
    vector<string> seats;
    int amount = 0;
    BookingStatus status = BookingStatus::PENDING;
};

// @step payment
class PaymentGateway {              // Strategy: UPI, card, wallet...
public:
    virtual ~PaymentGateway() = default;
    virtual bool pay(const string& user, int amount) = 0;
};

class UpiGateway : public PaymentGateway {
public:
    bool pay(const string& user, int amount) override {
        cout << "  UPI charged " << user << " Rs " << amount << "\n";
        return true;
    }
};

// @step service
class BookingService {
    unordered_map<string, Show>& shows;
    SeatLockProvider& locks;
    PaymentGateway& payments;
    unordered_map<string, Booking> bookings;
    mutex mtx;
    int nextId = 1;
public:
    BookingService(unordered_map<string, Show>& s, SeatLockProvider& l, PaymentGateway& p)
        : shows(s), locks(l), payments(p) {}

    // Step 1: hold the seats for a few minutes while the user pays
    optional<Booking> createBooking(const string& showId, const string& user, const vector<string>& seats, long now) {
        Show& show = shows.at(showId);
        {
            lock_guard<mutex> g(mtx);
            for (const auto& s : seats) if (show.booked.count(s)) return nullopt;   // already sold
        }
        if (!locks.lockSeats(showId, seats, user, now)) return nullopt;           // someone else holds one
        lock_guard<mutex> g(mtx);
        Booking b{"B" + to_string(nextId++), showId, user, seats};
        for (const auto& s : seats) b.amount += show.priceOf(s);
        bookings[b.id] = b;
        return b;
    }

    // Step 2: pay, then turn the temporary locks into a permanent sale
    bool confirm(const string& bookingId, long now) {
        Booking& b = bookings.at(bookingId);
        for (const auto& s : b.seats)
            if (!locks.validate(b.showId, s, b.user, now)) {
                b.status = BookingStatus::EXPIRED;
                cout << "  " << b.id << " expired: " << b.user << " paid too late\n";
                return false;
            }
        if (!payments.pay(b.user, b.amount)) {
            b.status = BookingStatus::FAILED;
            locks.unlock(b.showId, b.seats, b.user);
            return false;
        }
        {
            lock_guard<mutex> g(mtx);
            for (const auto& s : b.seats) shows.at(b.showId).booked.insert(s);
        }
        locks.unlock(b.showId, b.seats, b.user);
        b.status = BookingStatus::CONFIRMED;
        cout << "  " << b.id << " confirmed for " << b.user << "\n";
        return true;
    }
};

// @step main
int main() {
    Screen audi1{"audi-1", {}};
    for (int i = 1; i <= 4; ++i) audi1.seats.push_back({"A" + to_string(i), SeatCategory::SILVER, 150});
    for (int i = 1; i <= 4; ++i) audi1.seats.push_back({"B" + to_string(i), SeatCategory::GOLD, 250});
    for (int i = 1; i <= 2; ++i) audi1.seats.push_back({"C" + to_string(i), SeatCategory::RECLINER, 450});

    unordered_map<string, Show> shows;
    shows["show-1"] = Show{"show-1", {"m1", "Interstellar", 169}, &audi1, 1800, {}};

    InMemorySeatLockProvider locks(300);         // a hold lasts 5 minutes
    UpiGateway upi;
    BookingService svc(shows, locks, upi);

    auto a = svc.createBooking("show-1", "alice", {"B1", "B2"}, 0);
    auto b = svc.createBooking("show-1", "bob", {"B2", "B3"}, 10);
    cout << "alice holds B1,B2: " << (a ? "yes" : "no") << "; bob wants B2,B3: " << (b ? "yes" : "no") << "\n";

    auto b2 = svc.createBooking("show-1", "bob", {"B2", "B3"}, 400);   // alice's hold ran out at 300
    cout << "bob retries at t=400: " << (b2 ? "yes, Rs " + to_string(b2->amount) : "no") << "\n";
    svc.confirm(a->id, 410);                     // too late
    svc.confirm(b2->id, 420);

    // Race: 8 threads try to grab recliner C1 at the same moment
    atomic<int> winners{0};
    vector<thread> threads;
    for (int i = 0; i < 8; ++i)
        threads.emplace_back([&, i] {
            if (svc.createBooking("show-1", "user" + to_string(i), {"C1"}, 500)) ++winners;
        });
    for (auto& t : threads) t.join();
    cout << "threads that got C1: " << winners << " (always 1)\n";
    return 0;
}
