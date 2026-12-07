# @step entities
from __future__ import annotations
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


class SeatCategory(Enum):
    SILVER = "Silver"
    GOLD = "Gold"
    RECLINER = "Recliner"


@dataclass(frozen=True)
class Movie:
    id: str
    title: str
    minutes: int


@dataclass(frozen=True)
class Seat:
    id: str
    category: SeatCategory
    price: int


@dataclass
class Screen:
    id: str
    seats: list[Seat]


@dataclass
class Theatre:
    id: str
    name: str
    city: str
    screens: list[Screen]


# @step show
@dataclass
class Show:                          # one movie on one screen at one time
    id: str
    movie: Movie
    screen: Screen
    start_time: int
    booked: set[str] = field(default_factory=set)     # seats sold for good

    def price_of(self, seat_id: str) -> int:
        return next(s.price for s in self.screen.seats if s.id == seat_id)


# @step lock
class SeatLockProvider(ABC):         # interface: swap in-memory for Redis later
    @abstractmethod
    def lock_seats(self, show: str, seats: list[str], user: str, now: int) -> bool: ...
    @abstractmethod
    def validate(self, show: str, seat: str, user: str, now: int) -> bool: ...
    @abstractmethod
    def unlock(self, show: str, seats: list[str], user: str) -> None: ...


class InMemorySeatLockProvider(SeatLockProvider):
    def __init__(self, ttl: int):
        self.ttl = ttl
        self.locks: dict[tuple[str, str], tuple[str, int]] = {}   # (show, seat) -> (user, expires_at)
        self._mtx = threading.Lock()

    def _held_by_other(self, show, seat, user, now):
        lk = self.locks.get((show, seat))
        return lk is not None and lk[1] > now and lk[0] != user

    def lock_seats(self, show, seats, user, now):
        """All or nothing: every seat is locked for `user`, or none is."""
        with self._mtx:
            if any(self._held_by_other(show, s, user, now) for s in seats):
                return False
            for s in seats:
                self.locks[(show, s)] = (user, now + self.ttl)
            return True

    def validate(self, show, seat, user, now):
        with self._mtx:
            lk = self.locks.get((show, seat))
            return lk is not None and lk[0] == user and lk[1] > now

    def unlock(self, show, seats, user):
        with self._mtx:
            for s in seats:
                if self.locks.get((show, s), ("",))[0] == user:
                    del self.locks[(show, s)]


# @step booking
class BookingStatus(Enum):
    PENDING = 1
    CONFIRMED = 2
    EXPIRED = 3
    FAILED = 4


@dataclass
class Booking:
    id: str
    show_id: str
    user: str
    seats: list[str]
    amount: int = 0
    status: BookingStatus = BookingStatus.PENDING


# @step payment
class PaymentGateway(ABC):           # Strategy: UPI, card, wallet...
    @abstractmethod
    def pay(self, user: str, amount: int) -> bool: ...


class UpiGateway(PaymentGateway):
    def pay(self, user, amount):
        print(f"  UPI charged {user} Rs {amount}")
        return True


# @step service
class BookingService:
    def __init__(self, shows: dict[str, Show], locks: SeatLockProvider, payments: PaymentGateway):
        self.shows, self.locks, self.payments = shows, locks, payments
        self.bookings: dict[str, Booking] = {}
        self._mtx = threading.Lock()
        self._next = 1

    def create_booking(self, show_id, user, seats, now) -> Optional[Booking]:
        """Step 1: hold the seats for a few minutes while the user pays."""
        show = self.shows[show_id]
        with self._mtx:
            if any(s in show.booked for s in seats):
                return None                                   # already sold
        if not self.locks.lock_seats(show_id, seats, user, now):
            return None                                       # someone else holds one
        with self._mtx:
            b = Booking(f"B{self._next}", show_id, user, list(seats),
                        sum(show.price_of(s) for s in seats))
            self._next += 1
            self.bookings[b.id] = b
            return b

    def confirm(self, booking_id, now) -> bool:
        """Step 2: pay, then turn the temporary locks into a permanent sale."""
        b = self.bookings[booking_id]
        if not all(self.locks.validate(b.show_id, s, b.user, now) for s in b.seats):
            b.status = BookingStatus.EXPIRED
            print(f"  {b.id} expired: {b.user} paid too late")
            return False
        if not self.payments.pay(b.user, b.amount):
            b.status = BookingStatus.FAILED
            self.locks.unlock(b.show_id, b.seats, b.user)
            return False
        with self._mtx:
            self.shows[b.show_id].booked.update(b.seats)
        self.locks.unlock(b.show_id, b.seats, b.user)
        b.status = BookingStatus.CONFIRMED
        print(f"  {b.id} confirmed for {b.user}")
        return True


# @step main
if __name__ == "__main__":
    seats = [Seat(f"A{i}", SeatCategory.SILVER, 150) for i in range(1, 5)] + \
            [Seat(f"B{i}", SeatCategory.GOLD, 250) for i in range(1, 5)] + \
            [Seat(f"C{i}", SeatCategory.RECLINER, 450) for i in range(1, 3)]
    audi1 = Screen("audi-1", seats)
    shows = {"show-1": Show("show-1", Movie("m1", "Interstellar", 169), audi1, 1800)}

    svc = BookingService(shows, InMemorySeatLockProvider(ttl=300), UpiGateway())   # holds last 5 min

    a = svc.create_booking("show-1", "alice", ["B1", "B2"], now=0)
    b = svc.create_booking("show-1", "bob", ["B2", "B3"], now=10)
    print(f"alice holds B1,B2: {a is not None}; bob wants B2,B3: {b is not None}")

    b2 = svc.create_booking("show-1", "bob", ["B2", "B3"], now=400)   # alice's hold ran out at 300
    print(f"bob retries at t=400: {b2 is not None}, Rs {b2.amount}")
    svc.confirm(a.id, now=410)                   # too late
    svc.confirm(b2.id, now=420)

    # Race: 8 threads try to grab recliner C1 at the same moment
    winners = []
    def grab(i):
        if svc.create_booking("show-1", f"user{i}", ["C1"], now=500):
            winners.append(i)
    threads = [threading.Thread(target=grab, args=(i,)) for i in range(8)]
    for t in threads: t.start()
    for t in threads: t.join()
    print(f"threads that got C1: {len(winners)} (always 1)")
