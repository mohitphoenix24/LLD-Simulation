# @step models
from __future__ import annotations
import heapq
from abc import ABC, abstractmethod
from collections import defaultdict
from dataclasses import dataclass, field


@dataclass(frozen=True)
class User:
    id: str
    name: str


@dataclass
class Split:
    """Money is stored in paise (1 rupee = 100 paise). Integers never drift like floats do."""
    user_id: str
    amount: int


def rupees(paise: int) -> str:
    return f"Rs {paise / 100:.2f}"


# @step strategy
class SplitStrategy(ABC):
    @abstractmethod
    def split(self, total: int, users: list[str], values: list[int]) -> list[Split]:
        """`values` means something different per strategy: nothing, exact paise, or percents."""


class EqualSplit(SplitStrategy):
    def split(self, total, users, values=()):
        base, extra = divmod(total, len(users))
        return [Split(u, base + (1 if i < extra else 0)) for i, u in enumerate(users)]   # spread leftover paise


class ExactSplit(SplitStrategy):
    def split(self, total, users, values):
        if len(values) != len(users):
            raise ValueError("one amount per person")
        if sum(values) != total:
            raise ValueError(f"exact amounts add up to {rupees(sum(values))}, not {rupees(total)}")
        return [Split(u, v) for u, v in zip(users, values)]


class PercentSplit(SplitStrategy):
    def split(self, total, users, values):
        if len(values) != len(users):
            raise ValueError("one percent per person")
        if sum(values) != 100:
            raise ValueError(f"percents add up to {sum(values)}, not 100")
        out, given = [], 0
        for i, (u, p) in enumerate(zip(users, values)):
            share = total - given if i == len(users) - 1 else total * p // 100   # last one absorbs rounding
            given += share
            out.append(Split(u, share))
        return out


# @step expense
@dataclass
class Expense:
    id: str
    description: str
    paid_by: str
    amount: int
    splits: list[Split] = field(default_factory=list)


# @step balances
class BalanceSheet:
    """bal[a][b] > 0 means b owes a that much. Every entry has a mirror: bal[b][a] = -bal[a][b]."""

    def __init__(self):
        self.bal: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))

    def record(self, payer: str, s: Split):
        if s.user_id == payer:
            return                                   # your own share is not a debt
        self.bal[payer][s.user_id] += s.amount
        self.bal[s.user_id][payer] -= s.amount

    def settle(self, frm: str, to: str, amount: int):
        self.bal[to][frm] -= amount
        self.bal[frm][to] += amount

    def net(self) -> dict[str, int]:
        """Net position per person: positive = others owe you."""
        return {a: sum(row.values()) for a, row in self.bal.items()}

    def debts(self) -> list[tuple[str, str, int]]:   # (debtor, creditor, amount)
        return [(b, a, v) for a in sorted(self.bal) for b, v in sorted(self.bal[a].items()) if v > 0]


# @step simplify
@dataclass
class Transfer:
    frm: str
    to: str
    amount: int


class DebtSimplifier:
    @staticmethod
    def simplify(net: dict[str, int]) -> list[Transfer]:
        """Greedy: the biggest debtor pays the biggest creditor, repeat.
        Uses at most (people - 1) transfers instead of one per pair."""
        creditors = [(-v, u) for u, v in net.items() if v > 0]     # heapq is a min-heap: negate
        debtors = [(v, u) for u, v in net.items() if v < 0]
        heapq.heapify(creditors)
        heapq.heapify(debtors)
        out = []
        while creditors and debtors:
            c, cu = heapq.heappop(creditors)
            d, du = heapq.heappop(debtors)
            c, d = -c, -d
            x = min(c, d)
            out.append(Transfer(du, cu, x))
            if c > x:
                heapq.heappush(creditors, (-(c - x), cu))
            if d > x:
                heapq.heappush(debtors, (-(d - x), du))
        return out


# @step service
class Splitwise:
    def __init__(self):
        self.users: dict[str, User] = {}
        self.expenses: list[Expense] = []
        self.sheet = BalanceSheet()
        self._next = 1

    def add_user(self, uid: str, name: str):
        self.users[uid] = User(uid, name)

    def name(self, uid: str) -> str:
        return self.users[uid].name

    def add_expense(self, desc, paid_by, amount, who, how: SplitStrategy, values=()) -> Expense:
        splits = how.split(amount, list(who), list(values))      # raises if the input is invalid
        e = Expense(f"E{self._next}", desc, paid_by, amount, splits)
        self._next += 1
        for s in splits:
            self.sheet.record(paid_by, s)
        self.expenses.append(e)
        print(f"  {e.id} {desc}: {self.name(paid_by)} paid {rupees(amount)}")
        return e

    def settle_up(self, frm: str, to: str, amount: int):
        self.sheet.settle(frm, to, amount)
        print(f"  {self.name(frm)} paid {self.name(to)} {rupees(amount)}")

    def show_balances(self):
        for debtor, creditor, amount in self.sheet.debts():
            print(f"  {self.name(debtor)} owes {self.name(creditor)} {rupees(amount)}")

    def simplified(self) -> list[Transfer]:
        return DebtSimplifier.simplify(self.sheet.net())


# @step main
if __name__ == "__main__":
    app = Splitwise()
    for uid, n in (("a", "Asha"), ("b", "Bilal"), ("c", "Chen"), ("d", "Dev")):
        app.add_user(uid, n)

    app.add_expense("Dinner", "a", 120000, "abcd", EqualSplit())                       # 300 each
    app.add_expense("Cab", "b", 45000, "bcd", ExactSplit(), [10000, 20000, 15000])
    app.add_expense("Hotel", "c", 600000, "abcd", PercentSplit(), [40, 20, 20, 20])
    try:
        app.add_expense("Snacks", "d", 10000, "ab", ExactSplit(), [3000, 3000])
    except ValueError as e:
        print(f"  rejected: {e}")

    print("pairwise balances:")
    app.show_balances()
    print("simplified:")
    for t in app.simplified():
        print(f"  {app.name(t.frm)} pays {app.name(t.to)} {rupees(t.amount)}")

    app.settle_up("d", "c", 120000)
    print("after Dev settles with Chen:")
    app.show_balances()
