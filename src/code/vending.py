# @step money
from __future__ import annotations
from abc import ABC
from dataclasses import dataclass
from typing import Optional

DENOMS = [50, 20, 10, 5, 2, 1]          # accepted coins and notes, in rupees


@dataclass
class Product:
    name: str
    price: int


# @step inventory
class Inventory:
    def __init__(self):
        self._slots: dict[str, list] = {}           # "A1" -> [product, qty]

    def add(self, code: str, p: Product, qty: int):
        self._slots[code] = [p, qty]

    def has(self, code: str) -> bool:
        return code in self._slots and self._slots[code][1] > 0

    def get(self, code: str) -> Product:
        return self._slots[code][0]

    def take(self, code: str):
        self._slots[code][1] -= 1

    def all_empty(self) -> bool:
        return all(qty == 0 for _, qty in self._slots.values())


class CoinBox:
    def __init__(self):
        self.coins = {d: 0 for d in DENOMS}

    def add(self, d: int, n: int = 1):
        self.coins[d] += n

    def make_change(self, amount: int) -> Optional[dict[int, int]]:
        """Greedy change with a LIMITED supply. Commits only on success."""
        stock = dict(self.coins)
        out = {}
        for d in DENOMS:                         # largest first
            use = min(stock[d], amount // d)
            if use:
                out[d] = use
                stock[d] -= use
                amount -= use * d
        if amount:
            return None                          # cannot pay this exactly
        self.coins = stock
        return out


# @step state
class State(ABC):
    name = "State"

    # Default behaviour: the action is illegal in this state
    def insert_coin(self, m: "VendingMachine", coin: int): self._reject("insert_coin")
    def select_product(self, m: "VendingMachine", code: str): self._reject("select_product")
    def cancel(self, m: "VendingMachine"): self._reject("cancel")
    def dispense(self, m: "VendingMachine"): self._reject("dispense")

    def _reject(self, action):
        print(f"  ! {action}() is not allowed in state {self.name}")


# @step states
class IdleState(State):
    name = "Idle"

    def insert_coin(self, m, coin):
        if coin not in DENOMS:
            print(f"  rejected coin {coin}")
            return
        m.escrow.append(coin)
        m.set_state(m.has_money)


class HasMoneyState(State):
    name = "HasMoney"

    def insert_coin(self, m, coin):
        if coin not in DENOMS:
            print(f"  rejected coin {coin}")
            return
        m.escrow.append(coin)
        print(f"  balance = {m.balance()}")

    def select_product(self, m, code):
        if not m.inventory.has(code):
            print(f"  {code} is unavailable")
            return
        price = m.inventory.get(code).price
        if m.balance() < price:
            print(f"  insert {price - m.balance()} more")
            return
        m.selected = code
        m.set_state(m.dispensing)
        m.dispense()

    def cancel(self, m):
        print(f"  refund {m.balance()}")
        m.escrow.clear()
        m.refresh()


class DispensingState(State):
    name = "Dispensing"

    def dispense(self, m):
        p = m.inventory.get(m.selected)
        change_due = m.balance() - p.price
        for c in m.escrow:
            m.box.add(c)                         # commit the customer's coins
        change = m.box.make_change(change_due)
        if change is None:                       # undo and refund everything
            for c in m.escrow:
                m.box.add(c, -1)
            print(f"  exact change only, refund {m.balance()}")
        else:
            m.inventory.take(m.selected)
            parts = " ".join(f"[{n} x {d}]" for d, n in change.items())
            print(f"  >>> dispensed {p.name}, change {change_due} {parts}")
        m.escrow.clear()
        m.selected = None
        m.refresh()


class SoldOutState(State):                       # everything is illegal here
    name = "SoldOut"


# @step machine
class VendingMachine:
    def __init__(self):
        self.idle, self.has_money = IdleState(), HasMoneyState()
        self.dispensing, self.sold_out = DispensingState(), SoldOutState()
        self.inventory = Inventory()
        self.box = CoinBox()
        self.escrow: list[int] = []              # this customer's coins, not yet committed
        self.selected: Optional[str] = None
        self._state: State = self.idle

    def set_state(self, s: State):
        print(f"  state: {self._state.name} -> {s.name}")
        self._state = s

    def balance(self) -> int:
        return sum(self.escrow)

    def refresh(self):
        self.set_state(self.sold_out if self.inventory.all_empty() else self.idle)

    # The public API only delegates. No if/else on state anywhere.
    def insert_coin(self, c): self._state.insert_coin(self, c)
    def select_product(self, code): self._state.select_product(self, code)
    def cancel(self): self._state.cancel(self)
    def dispense(self): self._state.dispense(self)


# @step main
if __name__ == "__main__":
    vm = VendingMachine()
    vm.inventory.add("A1", Product("Cola", 40), 2)
    vm.inventory.add("A2", Product("Chips", 25), 1)
    for d, n in ((10, 3), (5, 2), (2, 2), (1, 2)):
        vm.box.add(d, n)

    print("-- select before paying");   vm.select_product("A1")
    print("-- Cola with a 50 note");     vm.insert_coin(50); vm.select_product("A1")
    print("-- Chips with 20 + 10");      vm.insert_coin(20); vm.insert_coin(10); vm.select_product("A2")
    print("-- insert, then cancel");     vm.insert_coin(20); vm.cancel()
    print("-- last Cola, exact money");  vm.insert_coin(20); vm.insert_coin(20); vm.select_product("A1")
    print("-- machine is empty");        vm.insert_coin(10)
