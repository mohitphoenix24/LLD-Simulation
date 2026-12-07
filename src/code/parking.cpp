// @step enums
#include <algorithm>
#include <iostream>
#include <memory>
#include <mutex>
#include <optional>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

enum class VehicleType { BIKE, CAR, TRUCK };
enum class SpotSize    { SMALL, MEDIUM, LARGE };   // ordered: SMALL < MEDIUM < LARGE

string toString(VehicleType t) {
    switch (t) {
        case VehicleType::BIKE: return "Bike";
        case VehicleType::CAR:  return "Car";
        default:                return "Truck";
    }
}

// The smallest spot each vehicle is allowed to use
SpotSize minSpotFor(VehicleType t) {
    switch (t) {
        case VehicleType::BIKE: return SpotSize::SMALL;
        case VehicleType::CAR:  return SpotSize::MEDIUM;
        default:                return SpotSize::LARGE;
    }
}

// @step vehicle
class Vehicle {
protected:
    string plate;
    VehicleType type;
public:
    Vehicle(string plate, VehicleType type) : plate(move(plate)), type(type) {}
    virtual ~Vehicle() = default;
    const string& getPlate() const { return plate; }
    VehicleType getType() const { return type; }
};

class Bike  : public Vehicle { public: explicit Bike(string p)  : Vehicle(move(p), VehicleType::BIKE)  {} };
class Car   : public Vehicle { public: explicit Car(string p)   : Vehicle(move(p), VehicleType::CAR)   {} };
class Truck : public Vehicle { public: explicit Truck(string p) : Vehicle(move(p), VehicleType::TRUCK) {} };

// Factory: callers never write `new Car(...)` themselves
class VehicleFactory {
public:
    static shared_ptr<Vehicle> create(VehicleType t, const string& plate) {
        switch (t) {
            case VehicleType::BIKE: return make_shared<Bike>(plate);
            case VehicleType::CAR:  return make_shared<Car>(plate);
            default:                return make_shared<Truck>(plate);
        }
    }
};

// @step spot
class ParkingSpot {
    string id;
    int floor;
    SpotSize size;
    shared_ptr<Vehicle> vehicle;          // nullptr while the spot is free
public:
    ParkingSpot(string id, int floor, SpotSize size) : id(move(id)), floor(floor), size(size) {}

    bool isFree() const { return vehicle == nullptr; }
    // A spot fits a vehicle if it is free and at least as big as the vehicle needs
    bool canFit(const Vehicle& v) const { return isFree() && size >= minSpotFor(v.getType()); }
    void assign(shared_ptr<Vehicle> v) { vehicle = move(v); }
    void release() { vehicle.reset(); }

    const string& getId() const { return id; }
    int getFloor() const { return floor; }
    SpotSize getSize() const { return size; }
};

// @step floor
class FloorObserver {                       // Observer interface
public:
    virtual ~FloorObserver() = default;
    virtual void onChange(int floor, SpotSize size, int freeCount) = 0;
};

class DisplayBoard : public FloorObserver {
public:
    void onChange(int floor, SpotSize size, int freeCount) override {
        static const char* names[] = {"Small", "Medium", "Large"};
        cout << "  [Board] floor " << floor << " " << names[(int)size] << " free = " << freeCount << "\n";
    }
};

class ParkingFloor {
    int number;
    vector<ParkingSpot> spots;
    vector<FloorObserver*> observers;
public:
    ParkingFloor(int number, int small, int medium, int large) : number(number) {
        auto add = [&](int n, SpotSize s, char tag) {
            for (int i = 0; i < n; ++i)
                spots.emplace_back("F" + to_string(number) + tag + to_string(i + 1), number, s);
        };
        add(small, SpotSize::SMALL, 'S');
        add(medium, SpotSize::MEDIUM, 'M');
        add(large, SpotSize::LARGE, 'L');
    }
    void subscribe(FloorObserver* o) { observers.push_back(o); }

    int freeCount(SpotSize s) const {
        return (int)count_if(spots.begin(), spots.end(),
                             [&](const ParkingSpot& p) { return p.isFree() && p.getSize() == s; });
    }
    void notify(SpotSize s) {
        for (auto* o : observers) o->onChange(number, s, freeCount(s));
    }
    vector<ParkingSpot>& getSpots() { return spots; }
};

// @step strategy
class ParkingStrategy {                     // Strategy interface
public:
    virtual ~ParkingStrategy() = default;
    virtual ParkingSpot* findSpot(vector<ParkingFloor>& floors, const Vehicle& v) = 0;
};

// Lowest floor first, first spot that fits
class NearestFirstStrategy : public ParkingStrategy {
public:
    ParkingSpot* findSpot(vector<ParkingFloor>& floors, const Vehicle& v) override {
        for (auto& f : floors)
            for (auto& s : f.getSpots())
                if (s.canFit(v)) return &s;
        return nullptr;
    }
};

// Smallest spot that fits: keeps large spots free for trucks
class BestFitStrategy : public ParkingStrategy {
public:
    ParkingSpot* findSpot(vector<ParkingFloor>& floors, const Vehicle& v) override {
        ParkingSpot* best = nullptr;
        for (auto& f : floors)
            for (auto& s : f.getSpots())
                if (s.canFit(v) && (!best || s.getSize() < best->getSize())) best = &s;
        return best;
    }
};

// @step pricing
class PricingStrategy {
public:
    virtual ~PricingStrategy() = default;
    virtual double fee(VehicleType t, long minutes) const = 0;
};

class HourlyPricing : public PricingStrategy {
    unordered_map<VehicleType, double> rate{
        {VehicleType::BIKE, 10}, {VehicleType::CAR, 20}, {VehicleType::TRUCK, 40}};
public:
    double fee(VehicleType t, long minutes) const override {
        long hours = max(1L, (minutes + 59) / 60);   // every started hour is billed, minimum 1
        return hours * rate.at(t);
    }
};

// @step ticket
struct Ticket {
    string id;
    shared_ptr<Vehicle> vehicle;
    ParkingSpot* spot = nullptr;
    long entryMinute = 0;                     // simulated clock: minutes since opening
};

// @step lot
class ParkingLot {
    vector<ParkingFloor> floors;
    unique_ptr<ParkingStrategy> strategy = make_unique<NearestFirstStrategy>();
    unique_ptr<PricingStrategy> pricing = make_unique<HourlyPricing>();
    unordered_map<string, Ticket> active;     // ticketId -> ticket
    int nextTicket = 1;
    mutex mtx;                                // several gates may call park() at once
    ParkingLot() = default;
public:
    static ParkingLot& instance() {           // Singleton (thread-safe since C++11)
        static ParkingLot lot;
        return lot;
    }
    ParkingLot(const ParkingLot&) = delete;
    ParkingLot& operator=(const ParkingLot&) = delete;

    void addFloor(ParkingFloor f) { floors.push_back(move(f)); }
    void setStrategy(unique_ptr<ParkingStrategy> s) { lock_guard<mutex> g(mtx); strategy = move(s); }

    optional<Ticket> park(shared_ptr<Vehicle> v, long now) {
        lock_guard<mutex> g(mtx);             // find + assign must happen atomically
        ParkingSpot* spot = strategy->findSpot(floors, *v);
        if (!spot) return nullopt;            // no spot fits this vehicle
        spot->assign(v);
        Ticket t{"T" + to_string(nextTicket++), v, spot, now};
        active[t.id] = t;
        floors[spot->getFloor()].notify(spot->getSize());
        return t;
    }

    double unpark(const string& ticketId, long now) {
        lock_guard<mutex> g(mtx);
        auto it = active.find(ticketId);
        if (it == active.end()) throw invalid_argument("unknown ticket " + ticketId);
        Ticket t = it->second;
        active.erase(it);
        t.spot->release();
        floors[t.spot->getFloor()].notify(t.spot->getSize());
        return pricing->fee(t.vehicle->getType(), now - t.entryMinute);
    }
};

// @step main
int main() {
    ParkingLot& lot = ParkingLot::instance();
    DisplayBoard board;
    for (int i = 0; i < 2; ++i) {
        ParkingFloor f(i, 2, 3, 1);           // 2 small, 3 medium, 1 large per floor
        f.subscribe(&board);
        lot.addFloor(move(f));
    }

    auto car   = VehicleFactory::create(VehicleType::CAR,   "KA-01-1234");
    auto truck = VehicleFactory::create(VehicleType::TRUCK, "MH-12-9999");
    auto bike  = VehicleFactory::create(VehicleType::BIKE,  "DL-3S-0042");

    auto t1 = lot.park(car, 0);
    auto t2 = lot.park(truck, 5);
    lot.setStrategy(make_unique<BestFitStrategy>());   // swap algorithm at runtime
    auto t3 = lot.park(bike, 10);

    for (const auto& t : {t1, t2, t3})
        if (t) cout << t->id << ": " << toString(t->vehicle->getType())
                    << " " << t->vehicle->getPlate() << " -> " << t->spot->getId() << "\n";

    double fee = lot.unpark(t1->id, 135);     // 135 min = 3 started hours x Rs 20
    cout << "Car leaves after 135 min, fee = Rs " << fee << "\n";
    return 0;
}
