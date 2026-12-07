// @step bank
#include <algorithm>
#include <iostream>
#include <map>
#include <memory>
#include <string>
#include <unordered_map>
using namespace std;

// The ATM never stores balances or PINs: it asks the bank.
class Bank {
    struct Account { string pin; long balance; int failedPins = 0; bool blocked = false; };
    unordered_map<string, Account> accounts;        // card number -> account
public:
    static constexpr int MAX_PIN_TRIES = 3;
    void open(const string& card, const string& pin, long balance) { accounts[card] = {pin, balance}; }
    bool exists(const string& card) const { return accounts.count(card) > 0; }
    bool isBlocked(const string& card) const { return accounts.at(card).blocked; }

    bool verifyPin(const string& card, const string& pin) {
        Account& a = accounts.at(card);
        if (a.blocked) return false;
        if (a.pin == pin) { a.failedPins = 0; return true; }
        if (++a.failedPins >= MAX_PIN_TRIES) a.blocked = true;
        return false;
    }
    int triesLeft(const string& card) const { return MAX_PIN_TRIES - accounts.at(card).failedPins; }
    long balance(const string& card) const { return accounts.at(card).balance; }
    bool debit(const string& card, long amt) {
        Account& a = accounts.at(card);
        if (a.balance < amt) return false;
        a.balance -= amt;
        return true;
    }
    void credit(const string& card, long amt) { accounts.at(card).balance += amt; }
};

// @step chain
// Chain of Responsibility: each handler pays what it can, then passes the rest on.
class NoteDispenser {
    int note, count;
    NoteDispenser* next = nullptr;
public:
    NoteDispenser(int note, int count) : note(note), count(count) {}
    NoteDispenser* setNext(NoteDispenser* n) { next = n; return n; }

    // Dry run: can the chain pay `amount` with the notes it holds?
    bool canDispense(long amount) const {
        long use = min<long>(count, amount / note);
        long rest = amount - use * note;
        return rest == 0 || (next && next->canDispense(rest));
    }
    void dispense(long amount, map<int, int>& out) {
        long use = min<long>(count, amount / note);
        if (use > 0) { count -= use; out[note] = use; }
        long rest = amount - use * note;
        if (rest > 0) next->dispense(rest, out);     // safe: canDispense() was checked first
    }
    void load(int n) { count += n; }
};

// @step state
class ATM;

class ATMState {
public:
    virtual ~ATMState() = default;
    virtual string name() const = 0;
    virtual void insertCard(ATM&, const string&) { reject("insertCard"); }
    virtual void enterPin(ATM&, const string&) { reject("enterPin"); }
    virtual void checkBalance(ATM&) { reject("checkBalance"); }
    virtual void withdraw(ATM&, long) { reject("withdraw"); }
    virtual void deposit(ATM&, long) { reject("deposit"); }
    virtual void eject(ATM&) { reject("eject"); }
protected:
    void reject(const string& a) const { cout << "  ! " << a << "() not allowed in " << name() << "\n"; }
};

class IdleState : public ATMState {
public:
    string name() const override { return "Idle"; }
    void insertCard(ATM& atm, const string& card) override;
};

class HasCardState : public ATMState {
public:
    string name() const override { return "HasCard"; }
    void enterPin(ATM& atm, const string& pin) override;
    void eject(ATM& atm) override;
};

class AuthenticatedState : public ATMState {
public:
    string name() const override { return "Authenticated"; }
    void checkBalance(ATM& atm) override;
    void withdraw(ATM& atm, long amount) override;
    void deposit(ATM& atm, long amount) override;
    void eject(ATM& atm) override;
};

// @step atm
class ATM {
public:
    IdleState idle;
    HasCardState hasCard;
    AuthenticatedState authenticated;

    Bank& bank;
    string card;                                    // the card currently inside
    NoteDispenser n2000{2000, 2}, n500{500, 4}, n200{200, 5}, n100{100, 10};

    explicit ATM(Bank& b) : bank(b) { n2000.setNext(&n500)->setNext(&n200)->setNext(&n100); }

    void setState(ATMState* s) { cout << "  [" << state->name() << " -> " << s->name() << "]\n"; state = s; }
    NoteDispenser& cash() { return n2000; }         // head of the chain

    void insertCard(const string& c) { state->insertCard(*this, c); }
    void enterPin(const string& p) { state->enterPin(*this, p); }
    void checkBalance() { state->checkBalance(*this); }
    void withdraw(long a) { state->withdraw(*this, a); }
    void deposit(long a) { state->deposit(*this, a); }
    void eject() { state->eject(*this); }
private:
    ATMState* state = &idle;
};

// @step transitions
void IdleState::insertCard(ATM& atm, const string& card) {
    if (!atm.bank.exists(card) || atm.bank.isBlocked(card)) { cout << "  card rejected\n"; return; }
    atm.card = card;
    atm.setState(&atm.hasCard);
}

void HasCardState::enterPin(ATM& atm, const string& pin) {
    if (atm.bank.verifyPin(atm.card, pin)) { atm.setState(&atm.authenticated); return; }
    if (atm.bank.isBlocked(atm.card)) {
        cout << "  too many wrong PINs: card retained\n";
        atm.card.clear();
        atm.setState(&atm.idle);
    } else {
        cout << "  wrong PIN, " << atm.bank.triesLeft(atm.card) << " tries left\n";
    }
}

void HasCardState::eject(ATM& atm) { atm.card.clear(); atm.setState(&atm.idle); }

void AuthenticatedState::checkBalance(ATM& atm) {
    cout << "  balance: Rs " << atm.bank.balance(atm.card) << "\n";
}

void AuthenticatedState::withdraw(ATM& atm, long amount) {
    if (amount <= 0 || amount % 100 != 0) { cout << "  amount must be a multiple of 100\n"; return; }
    if (atm.bank.balance(atm.card) < amount) { cout << "  insufficient funds\n"; return; }
    if (!atm.cash().canDispense(amount)) { cout << "  ATM cannot pay this amount now\n"; return; }
    atm.bank.debit(atm.card, amount);               // debit first, then hand out notes
    map<int, int> notes;
    atm.cash().dispense(amount, notes);
    cout << "  dispensed Rs " << amount << ":";
    for (auto it = notes.rbegin(); it != notes.rend(); ++it) cout << " " << it->second << "x" << it->first;
    cout << "\n";
}

void AuthenticatedState::deposit(ATM& atm, long amount) {
    atm.bank.credit(atm.card, amount);
    cout << "  deposited Rs " << amount << "\n";
}

void AuthenticatedState::eject(ATM& atm) { atm.card.clear(); atm.setState(&atm.idle); }

// @step main
int main() {
    Bank bank;
    bank.open("4111", "1234", 10000);
    bank.open("5222", "0000", 500);
    ATM atm(bank);

    cout << "-- withdraw before card\n";  atm.withdraw(500);
    cout << "-- happy path\n";
    atm.insertCard("4111");
    atm.enterPin("9999");
    atm.enterPin("1234");
    atm.checkBalance();
    atm.withdraw(4700);                   // 2x2000 + 1x500 + 1x200
    atm.withdraw(150);                    // not a multiple of 100
    atm.checkBalance();
    atm.eject();

    cout << "-- three wrong PINs\n";
    atm.insertCard("5222");
    atm.enterPin("1"); atm.enterPin("2"); atm.enterPin("3");
    atm.insertCard("5222");               // blocked now
    return 0;
}
