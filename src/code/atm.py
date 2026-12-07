# @step bank
from __future__ import annotations
from dataclasses import dataclass
from typing import Optional


@dataclass
class Account:
    pin: str
    balance: int
    failed_pins: int = 0
    blocked: bool = False


class Bank:
    """The ATM never stores balances or PINs: it asks the bank."""
    MAX_PIN_TRIES = 3

    def __init__(self):
        self.accounts: dict[str, Account] = {}        # card number -> account

    def open(self, card, pin, balance):
        self.accounts[card] = Account(pin, balance)

    def exists(self, card): return card in self.accounts
    def is_blocked(self, card): return self.accounts[card].blocked
    def tries_left(self, card): return self.MAX_PIN_TRIES - self.accounts[card].failed_pins
    def balance(self, card): return self.accounts[card].balance

    def verify_pin(self, card, pin) -> bool:
        a = self.accounts[card]
        if a.blocked:
            return False
        if a.pin == pin:
            a.failed_pins = 0
            return True
        a.failed_pins += 1
        if a.failed_pins >= self.MAX_PIN_TRIES:
            a.blocked = True
        return False

    def debit(self, card, amt) -> bool:
        a = self.accounts[card]
        if a.balance < amt:
            return False
        a.balance -= amt
        return True

    def credit(self, card, amt):
        self.accounts[card].balance += amt


# @step chain
class NoteDispenser:
    """Chain of Responsibility: pay what you can, pass the rest on."""

    def __init__(self, note: int, count: int):
        self.note, self.count = note, count
        self.next: Optional[NoteDispenser] = None

    def set_next(self, n: "NoteDispenser") -> "NoteDispenser":
        self.next = n
        return n

    def can_dispense(self, amount: int) -> bool:        # dry run, changes nothing
        use = min(self.count, amount // self.note)
        rest = amount - use * self.note
        return rest == 0 or (self.next is not None and self.next.can_dispense(rest))

    def dispense(self, amount: int, out: dict[int, int]):
        use = min(self.count, amount // self.note)
        if use:
            self.count -= use
            out[self.note] = use
        rest = amount - use * self.note
        if rest:
            self.next.dispense(rest, out)               # safe: can_dispense() was checked


# @step state
class ATMState:
    name = "State"

    def insert_card(self, atm, card): self._reject("insert_card")
    def enter_pin(self, atm, pin): self._reject("enter_pin")
    def check_balance(self, atm): self._reject("check_balance")
    def withdraw(self, atm, amount): self._reject("withdraw")
    def deposit(self, atm, amount): self._reject("deposit")
    def eject(self, atm): self._reject("eject")

    def _reject(self, a):
        print(f"  ! {a}() not allowed in {self.name}")


class IdleState(ATMState):
    name = "Idle"

    def insert_card(self, atm, card):
        if not atm.bank.exists(card) or atm.bank.is_blocked(card):
            print("  card rejected")
            return
        atm.card = card
        atm.set_state(atm.has_card)


class HasCardState(ATMState):
    name = "HasCard"

    def enter_pin(self, atm, pin):
        if atm.bank.verify_pin(atm.card, pin):
            atm.set_state(atm.authenticated)
        elif atm.bank.is_blocked(atm.card):
            print("  too many wrong PINs: card retained")
            atm.card = None
            atm.set_state(atm.idle)
        else:
            print(f"  wrong PIN, {atm.bank.tries_left(atm.card)} tries left")

    def eject(self, atm):
        atm.card = None
        atm.set_state(atm.idle)


class AuthenticatedState(ATMState):
    name = "Authenticated"

    def check_balance(self, atm):
        print(f"  balance: Rs {atm.bank.balance(atm.card)}")

    def withdraw(self, atm, amount):
        if amount <= 0 or amount % 100:
            print("  amount must be a multiple of 100"); return
        if atm.bank.balance(atm.card) < amount:
            print("  insufficient funds"); return
        if not atm.cash.can_dispense(amount):
            print("  ATM cannot pay this amount now"); return
        atm.bank.debit(atm.card, amount)                # debit first, then hand out notes
        notes: dict[int, int] = {}
        atm.cash.dispense(amount, notes)
        print(f"  dispensed Rs {amount}:", " ".join(f"{n}x{d}" for d, n in notes.items()))

    def deposit(self, atm, amount):
        atm.bank.credit(atm.card, amount)
        print(f"  deposited Rs {amount}")

    def eject(self, atm):
        atm.card = None
        atm.set_state(atm.idle)


# @step atm
class ATM:
    def __init__(self, bank: Bank):
        self.idle, self.has_card, self.authenticated = IdleState(), HasCardState(), AuthenticatedState()
        self.bank = bank
        self.card: Optional[str] = None
        self.cash = NoteDispenser(2000, 2)              # head of the chain
        self.cash.set_next(NoteDispenser(500, 4)).set_next(NoteDispenser(200, 5)).set_next(NoteDispenser(100, 10))
        self._state: ATMState = self.idle

    def set_state(self, s: ATMState):
        print(f"  [{self._state.name} -> {s.name}]")
        self._state = s

    def insert_card(self, c): self._state.insert_card(self, c)
    def enter_pin(self, p): self._state.enter_pin(self, p)
    def check_balance(self): self._state.check_balance(self)
    def withdraw(self, a): self._state.withdraw(self, a)
    def deposit(self, a): self._state.deposit(self, a)
    def eject(self): self._state.eject(self)


# @step main
if __name__ == "__main__":
    bank = Bank()
    bank.open("4111", "1234", 10000)
    bank.open("5222", "0000", 500)
    atm = ATM(bank)

    print("-- withdraw before card"); atm.withdraw(500)
    print("-- happy path")
    atm.insert_card("4111")
    atm.enter_pin("9999")
    atm.enter_pin("1234")
    atm.check_balance()
    atm.withdraw(4700)                   # 2x2000 + 1x500 + 1x200
    atm.withdraw(150)                    # not a multiple of 100
    atm.check_balance()
    atm.eject()

    print("-- three wrong PINs")
    atm.insert_card("5222")
    for p in ("1", "2", "3"):
        atm.enter_pin(p)
    atm.insert_card("5222")              # blocked now
