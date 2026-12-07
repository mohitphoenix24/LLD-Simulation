// @step types
#include <cstdlib>
#include <functional>
#include <iostream>
#include <memory>
#include <set>
#include <string>
#include <vector>
using namespace std;

enum class Direction { UP, DOWN, IDLE };

string toString(Direction d) {
    return d == Direction::UP ? "UP" : d == Direction::DOWN ? "DOWN" : "IDLE";
}

struct HallCall {                   // someone on a floor pressed up or down
    int floor;
    Direction dir;
};

// @step elevator
class Elevator {
    int id, floor = 0;
    Direction dir = Direction::IDLE;
    set<int> upStops;                       // served ascending while going up
    set<int, greater<int>> downStops;       // served descending while going down
public:
    explicit Elevator(int id) : id(id) {}
    int getId() const { return id; }
    int getFloor() const { return floor; }
    Direction getDir() const { return dir; }
    int load() const { return (int)(upStops.size() + downStops.size()); }

    void addStop(int f) {
        if (f > floor) upStops.insert(f);
        else if (f < floor) downStops.insert(f);
        else cout << "  E" << id << " doors open at " << floor << "\n";
    }

    // LOOK algorithm: keep going while there are stops ahead, then turn around.
    void step() {
        if (dir == Direction::IDLE) {
            if (!upStops.empty()) dir = Direction::UP;
            else if (!downStops.empty()) dir = Direction::DOWN;
            else return;
        }
        if (dir == Direction::UP) {
            if (upStops.empty()) { dir = downStops.empty() ? Direction::IDLE : Direction::DOWN; return; }
            ++floor;
            if (upStops.erase(floor)) cout << "  E" << id << " stops at " << floor << " (going up)\n";
        } else {
            if (downStops.empty()) { dir = upStops.empty() ? Direction::IDLE : Direction::UP; return; }
            --floor;
            if (downStops.erase(floor)) cout << "  E" << id << " stops at " << floor << " (going down)\n";
        }
    }
};

// @step strategy
class DispatchStrategy {
public:
    virtual ~DispatchStrategy() = default;
    virtual Elevator* select(vector<Elevator>& cars, const HallCall& call) = 0;
};

// Cost = distance, plus a penalty if the car must turn around first
class NearestCarStrategy : public DispatchStrategy {
    int floors;
public:
    explicit NearestCarStrategy(int floors) : floors(floors) {}
    int cost(const Elevator& e, const HallCall& c) const {
        int d = abs(e.getFloor() - c.floor);
        if (e.getDir() == Direction::IDLE) return d;
        bool onTheWay = (e.getDir() == Direction::UP && c.floor >= e.getFloor() && c.dir == Direction::UP) ||
                        (e.getDir() == Direction::DOWN && c.floor <= e.getFloor() && c.dir == Direction::DOWN);
        return onTheWay ? d : d + 2 * floors;
    }
    Elevator* select(vector<Elevator>& cars, const HallCall& c) override {
        Elevator* best = &cars[0];
        for (auto& e : cars) if (cost(e, c) < cost(*best, c)) best = &e;
        return best;
    }
};

// Fewest pending stops wins: spreads work evenly
class LeastLoadStrategy : public DispatchStrategy {
public:
    Elevator* select(vector<Elevator>& cars, const HallCall& c) override {
        Elevator* best = &cars[0];
        for (auto& e : cars) {
            int a = e.load(), b = best->load();
            if (a < b || (a == b && abs(e.getFloor() - c.floor) < abs(best->getFloor() - c.floor))) best = &e;
        }
        return best;
    }
};

// @step controller
class ElevatorSystem {
    vector<Elevator> cars;
    unique_ptr<DispatchStrategy> strategy;
public:
    ElevatorSystem(int numCars, unique_ptr<DispatchStrategy> s) : strategy(move(s)) {
        for (int i = 0; i < numCars; ++i) cars.emplace_back(i);
    }
    void setStrategy(unique_ptr<DispatchStrategy> s) { strategy = move(s); }

    // Hall button: the system picks the car
    void hallCall(int floor, Direction dir) {
        Elevator* e = strategy->select(cars, {floor, dir});
        cout << "hall call " << floor << " " << toString(dir) << " -> E" << e->getId() << "\n";
        e->addStop(floor);
    }
    // Button inside a car: that car must go
    void carCall(int carId, int floor) {
        cout << "inside E" << carId << ": go to " << floor << "\n";
        cars[carId].addStop(floor);
    }
    void tick() { for (auto& e : cars) e.step(); }
    void status() const {
        for (const auto& e : cars)
            cout << "  E" << e.getId() << " @" << e.getFloor() << " " << toString(e.getDir()) << "\n";
    }
};

// @step main
int main() {
    const int FLOORS = 10;
    ElevatorSystem sys(2, make_unique<NearestCarStrategy>(FLOORS));

    sys.hallCall(5, Direction::UP);        // E0 (both idle at 0, tie goes to first)
    sys.tick(); sys.tick();
    sys.hallCall(3, Direction::DOWN);      // E0 is going up past 3: penalty, so E1
    sys.carCall(0, 8);
    for (int t = 0; t < 8; ++t) sys.tick();
    sys.status();
    return 0;
}
