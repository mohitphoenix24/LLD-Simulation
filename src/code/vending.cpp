// @step money
#include <functional>
#include <iostream>
#include <map>
#include <optional>
#include <string>
#include <vector>
using namespace std;

const vector<int> DENOMS = {50, 20, 10, 5, 2, 1};   // accepted coins and notes, in rupees

bool validCoin(int c) {
    for (int d : DENOMS) if (d == c) return true;
    return false;
}

struct Product {
    string name;
    int price;
};

// @step inventory
class Inventory {
    struct Slot { Product product; int qty; };
    map<string, Slot> slots;                        // "A1" -> slot
public:
    void add(const string& code, Product p, int qty) { slots[code] = {move(p), qty}; }
    bool has(const string& code) const {
        auto it = slots.find(code);
        return it != slots.end() && it->second.qty > 0;
    }
    const Product& get(const string& code) const { return slots.at(code).product; }
    void take(const string& code) { slots.at(code).qty--; }
    bool allEmpty() const {
        for (const auto& [code, s] : slots) if (s.qty > 0) return false;
        return true;
    }
};

class CoinBox {
    map<int, int, greater<int>> coins;              // denomination -> count, largest first
public:
    void add(int d, int n = 1) { coins[d] += n; }

    // Greedy change with a LIMITED supply of each coin. Commits only on success.
    optional<map<int, int>> makeChange(int amount) {
        auto stock = coins;
        map<int, int> out;
        for (auto& [d, n] : stock) {
            int use = min(n, amount / d);
            if (use > 0) { out[d] = use; n -= use; amount -= use * d; }
        }
        if (amount != 0) return nullopt;            // cannot pay this exactly
        coins = stock;
        return out;
    }
};

// @step state
class VendingMachine;                               // the context, defined later

class State {
public:
    virtual ~State() = default;
    virtual string name() const = 0;
    // Default behaviour: the action is illegal in this state
    virtual void insertCoin(VendingMachine&, int) { reject("insertCoin"); }
    virtual void selectProduct(VendingMachine&, const string&) { reject("selectProduct"); }
    virtual void cancel(VendingMachine&) { reject("cancel"); }
    virtual void dispense(VendingMachine&) { reject("dispense"); }
protected:
    void reject(const string& action) const {
        cout << "  ! " << action << "() is not allowed in state " << name() << "\n";
    }
};

// @step states
class IdleState : public State {
public:
    string name() const override { return "Idle"; }
    void insertCoin(VendingMachine& m, int coin) override;
};

class HasMoneyState : public State {
public:
    string name() const override { return "HasMoney"; }
    void insertCoin(VendingMachine& m, int coin) override;
    void selectProduct(VendingMachine& m, const string& code) override;
    void cancel(VendingMachine& m) override;
};

class DispensingState : public State {
public:
    string name() const override { return "Dispensing"; }
    void dispense(VendingMachine& m) override;
};

class SoldOutState : public State {                // everything is illegal here
public:
    string name() const override { return "SoldOut"; }
};

// @step machine
class VendingMachine {
public:
    IdleState idle;
    HasMoneyState hasMoney;
    DispensingState dispensing;
    SoldOutState soldOut;

    Inventory inventory;
    CoinBox box;
    vector<int> escrow;                            // this customer's coins, not yet committed
    string selected;

    void setState(State* s) {
        cout << "  state: " << state->name() << " -> " << s->name() << "\n";
        state = s;
    }
    int balance() const {
        int b = 0;
        for (int c : escrow) b += c;
        return b;
    }
    void refresh() { setState(inventory.allEmpty() ? static_cast<State*>(&soldOut) : &idle); }

    // The public API only delegates. No if/else on state anywhere.
    void insertCoin(int c) { state->insertCoin(*this, c); }
    void selectProduct(const string& code) { state->selectProduct(*this, code); }
    void cancel() { state->cancel(*this); }
    void dispense() { state->dispense(*this); }
private:
    State* state = &idle;
};

// @step transitions
void IdleState::insertCoin(VendingMachine& m, int coin) {
    if (!validCoin(coin)) { cout << "  rejected coin " << coin << "\n"; return; }
    m.escrow.push_back(coin);
    m.setState(&m.hasMoney);
}

void HasMoneyState::insertCoin(VendingMachine& m, int coin) {
    if (!validCoin(coin)) { cout << "  rejected coin " << coin << "\n"; return; }
    m.escrow.push_back(coin);
    cout << "  balance = " << m.balance() << "\n";
}

void HasMoneyState::selectProduct(VendingMachine& m, const string& code) {
    if (!m.inventory.has(code)) { cout << "  " << code << " is unavailable\n"; return; }
    int price = m.inventory.get(code).price;
    if (m.balance() < price) { cout << "  insert " << price - m.balance() << " more\n"; return; }
    m.selected = code;
    m.setState(&m.dispensing);
    m.dispense();
}

void HasMoneyState::cancel(VendingMachine& m) {
    cout << "  refund " << m.balance() << "\n";
    m.escrow.clear();
    m.refresh();
}

void DispensingState::dispense(VendingMachine& m) {
    const Product& p = m.inventory.get(m.selected);
    int changeDue = m.balance() - p.price;
    for (int c : m.escrow) m.box.add(c);           // commit the customer's coins
    auto change = m.box.makeChange(changeDue);
    if (!change) {                                 // undo and refund everything
        for (int c : m.escrow) m.box.add(c, -1);
        cout << "  exact change only, refund " << m.balance() << "\n";
    } else {
        m.inventory.take(m.selected);
        cout << "  >>> dispensed " << p.name << ", change " << changeDue;
        for (const auto& [d, n] : *change) cout << " [" << n << " x " << d << "]";
        cout << "\n";
    }
    m.escrow.clear();
    m.selected.clear();
    m.refresh();
}

// @step main
int main() {
    VendingMachine vm;
    vm.inventory.add("A1", {"Cola", 40}, 2);
    vm.inventory.add("A2", {"Chips", 25}, 1);
    vm.box.add(10, 3); vm.box.add(5, 2); vm.box.add(2, 2); vm.box.add(1, 2);

    cout << "-- select before paying\n";   vm.selectProduct("A1");
    cout << "-- Cola with a 50 note\n";     vm.insertCoin(50); vm.selectProduct("A1");
    cout << "-- Chips with 20 + 10\n";      vm.insertCoin(20); vm.insertCoin(10); vm.selectProduct("A2");
    cout << "-- insert, then cancel\n";     vm.insertCoin(20); vm.cancel();
    cout << "-- last Cola, exact money\n";  vm.insertCoin(20); vm.insertCoin(20); vm.selectProduct("A1");
    cout << "-- machine is empty\n";        vm.insertCoin(10);
    return 0;
}
