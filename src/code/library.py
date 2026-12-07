# @step book
from __future__ import annotations
from abc import ABC, abstractmethod
from collections import defaultdict, deque
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


class ItemStatus(Enum):
    AVAILABLE = "available"
    LOANED = "loaned"
    ON_HOLD = "on hold"
    LOST = "lost"


@dataclass(frozen=True)
class Book:                          # the title: one row in the catalog
    isbn: str
    title: str
    author: str
    subject: str


# @step item
@dataclass
class BookItem:                      # one physical copy on the shelf
    barcode: str
    isbn: str
    status: ItemStatus = ItemStatus.AVAILABLE
    holder: Optional[str] = None     # member id while LOANED or ON_HOLD
    due_day: int = 0


# @step member
@dataclass
class Member:
    MAX_BOOKS = 3                    # class constant, not a dataclass field
    id: str
    name: str
    loans: list[str] = field(default_factory=list)
    fines: int = 0

    def can_borrow(self) -> bool:
        return len(self.loans) < self.MAX_BOOKS and self.fines == 0


# @step catalog
class Catalog:
    def __init__(self):
        self.books: dict[str, Book] = {}
        self.index: dict[str, set[str]] = defaultdict(set)   # word -> isbns (inverted index)

    def add(self, b: Book):
        self.books[b.isbn] = b
        for text in (b.title, b.author, b.subject):
            for w in text.lower().split():
                self.index[w].add(b.isbn)

    def get(self, isbn: str) -> Book:
        return self.books[isbn]

    def search(self, query: str) -> list[Book]:
        """Every query word must match (AND). Each lookup is O(1) on average."""
        sets = [self.index.get(w, set()) for w in query.lower().split()]
        hits = set.intersection(*sets) if sets else set()
        return [self.books[i] for i in sorted(hits)]


# @step fine
class FinePolicy(ABC):               # Strategy
    @abstractmethod
    def fine(self, days_late: int) -> int: ...


class FlatPerDayFine(FinePolicy):
    def __init__(self, per_day: int):
        self.per_day = per_day

    def fine(self, days_late):
        return max(0, days_late) * self.per_day


# @step notify
class Notifier(ABC):                 # Observer
    @abstractmethod
    def notify(self, m: Member, msg: str): ...


class EmailNotifier(Notifier):
    def notify(self, m, msg):
        print(f"  [email to {m.name}] {msg}")


# @step library
class Library:
    LOAN_DAYS = 14

    def __init__(self, fine_policy: FinePolicy = FlatPerDayFine(5)):
        self.catalog = Catalog()
        self.items: dict[str, BookItem] = {}
        self.members: dict[str, Member] = {}
        self.waitlist: dict[str, deque[str]] = defaultdict(deque)   # isbn -> member ids
        self.fine_policy = fine_policy
        self.notifiers: list[Notifier] = []
        self.today = 0

    def subscribe(self, n: Notifier):
        self.notifiers.append(n)

    def advance_days(self, d: int):
        self.today += d
        print(f"  ... day {self.today}")

    def add_book(self, b: Book, copies: int):
        self.catalog.add(b)
        for i in range(1, copies + 1):
            bc = f"{b.isbn}-{i}"
            self.items[bc] = BookItem(bc, b.isbn)

    def add_member(self, mid: str, name: str):
        self.members[mid] = Member(mid, name)

    def checkout(self, mid: str, isbn: str) -> bool:
        m = self.members[mid]
        if not m.can_borrow():
            print(f"  {m.name} cannot borrow: limit reached or unpaid fine")
            return False
        copies = [it for it in self.items.values() if it.isbn == isbn]
        held = [it for it in copies if it.status == ItemStatus.ON_HOLD and it.holder == mid]
        free = [it for it in copies if it.status == ItemStatus.AVAILABLE]
        pick = (held or free or [None])[0]
        if pick is None:
            print(f"  no free copy of '{self.catalog.get(isbn).title}'")
            return False
        pick.status, pick.holder = ItemStatus.LOANED, mid
        pick.due_day = self.today + self.LOAN_DAYS
        m.loans.append(pick.barcode)
        print(f"  {m.name} borrowed {pick.barcode}, due day {pick.due_day}")
        return True

    def reserve(self, mid: str, isbn: str):
        self.waitlist[isbn].append(mid)
        print(f"  {self.members[mid].name} is #{len(self.waitlist[isbn])} "
              f"in line for '{self.catalog.get(isbn).title}'")

    def return_book(self, barcode: str):
        it = self.items[barcode]
        m = self.members[it.holder]
        f = self.fine_policy.fine(self.today - it.due_day)
        m.fines += f
        m.loans.remove(barcode)
        print(f"  {m.name} returned {barcode}" + (f" late, fine Rs {f}" if f else ""))

        line = self.waitlist[it.isbn]
        if line:                                     # hold it for the next person in line
            nxt = line.popleft()
            it.status, it.holder = ItemStatus.ON_HOLD, nxt
            for n in self.notifiers:
                n.notify(self.members[nxt], f"'{self.catalog.get(it.isbn).title}' is waiting for you")
        else:
            it.status, it.holder = ItemStatus.AVAILABLE, None

    def pay_fine(self, mid: str):
        m = self.members[mid]
        print(f"  {m.name} paid Rs {m.fines}")
        m.fines = 0


# @step main
if __name__ == "__main__":
    lib = Library()
    lib.subscribe(EmailNotifier())
    lib.add_book(Book("111", "Clean Code", "Robert Martin", "software craft"), 1)
    lib.add_book(Book("222", "Design Patterns", "Gang of Four", "software design"), 2)
    lib.add_member("m1", "Alice")
    lib.add_member("m2", "Bob")

    print("search 'software':", "; ".join(b.title for b in lib.catalog.search("software")))

    lib.checkout("m1", "111")       # Alice takes the only copy
    lib.checkout("m2", "111")       # Bob cannot
    lib.reserve("m2", "111")        # so he joins the waitlist
    lib.advance_days(20)            # 6 days past due
    lib.return_book("111-1")        # fine for Alice, hold + email for Bob
    lib.checkout("m1", "222")       # blocked by Alice's fine
    lib.pay_fine("m1")
    lib.checkout("m1", "222")
    lib.checkout("m2", "111")       # Bob collects his hold
