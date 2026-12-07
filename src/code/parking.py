# @step enums
from __future__ import annotations
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum, IntEnum
from typing import Optional


class VehicleType(Enum):
    BIKE = "Bike"
    CAR = "Car"
    TRUCK = "Truck"


class SpotSize(IntEnum):          # IntEnum so sizes can be compared: SMALL < MEDIUM < LARGE
    SMALL = 0
    MEDIUM = 1
    LARGE = 2


MIN_SPOT = {VehicleType.BIKE: SpotSize.SMALL,
            VehicleType.CAR: SpotSize.MEDIUM,
            VehicleType.TRUCK: SpotSize.LARGE}


# @step vehicle
class Vehicle(ABC):
    def __init__(self, plate: str, vtype: VehicleType):
        self.plate = plate
        self.type = vtype


class Bike(Vehicle):
    def __init__(self, plate): super().__init__(plate, VehicleType.BIKE)


class Car(Vehicle):
    def __init__(self, plate): super().__init__(plate, VehicleType.CAR)


class Truck(Vehicle):
    def __init__(self, plate): super().__init__(plate, VehicleType.TRUCK)


class VehicleFactory:
    _registry = {VehicleType.BIKE: Bike, VehicleType.CAR: Car, VehicleType.TRUCK: Truck}

    @staticmethod
    def create(vtype: VehicleType, plate: str) -> Vehicle:
        return VehicleFactory._registry[vtype](plate)


# @step spot
class ParkingSpot:
    def __init__(self, spot_id: str, floor: int, size: SpotSize):
        self.id = spot_id
        self.floor = floor
        self.size = size
        self.vehicle: Optional[Vehicle] = None     # None while free

    def is_free(self) -> bool:
        return self.vehicle is None

    def can_fit(self, v: Vehicle) -> bool:
        return self.is_free() and self.size >= MIN_SPOT[v.type]

    def assign(self, v: Vehicle) -> None:
        self.vehicle = v

    def release(self) -> None:
        self.vehicle = None


# @step floor
class FloorObserver(ABC):
    @abstractmethod
    def on_change(self, floor: int, size: SpotSize, free: int) -> None: ...


class DisplayBoard(FloorObserver):
    def on_change(self, floor, size, free):
        print(f"  [Board] floor {floor} {size.name.title()} free = {free}")


class ParkingFloor:
    def __init__(self, number: int, small: int, medium: int, large: int):
        self.number = number
        self.spots: list[ParkingSpot] = []
        self._observers: list[FloorObserver] = []
        for count, size, tag in ((small, SpotSize.SMALL, "S"),
                                 (medium, SpotSize.MEDIUM, "M"),
                                 (large, SpotSize.LARGE, "L")):
            for i in range(count):
                self.spots.append(ParkingSpot(f"F{number}{tag}{i + 1}", number, size))

    def subscribe(self, o: FloorObserver) -> None:
        self._observers.append(o)

    def free_count(self, size: SpotSize) -> int:
        return sum(1 for s in self.spots if s.is_free() and s.size == size)

    def notify(self, size: SpotSize) -> None:
        for o in self._observers:
            o.on_change(self.number, size, self.free_count(size))


# @step strategy
class ParkingStrategy(ABC):
    @abstractmethod
    def find_spot(self, floors: list[ParkingFloor], v: Vehicle) -> Optional[ParkingSpot]: ...


class NearestFirstStrategy(ParkingStrategy):
    """Lowest floor first, first spot that fits."""
    def find_spot(self, floors, v):
        for f in floors:
            for s in f.spots:
                if s.can_fit(v):
                    return s
        return None


class BestFitStrategy(ParkingStrategy):
    """Smallest spot that fits: keeps large spots free for trucks."""
    def find_spot(self, floors, v):
        fits = [s for f in floors for s in f.spots if s.can_fit(v)]
        return min(fits, key=lambda s: s.size, default=None)


# @step pricing
class PricingStrategy(ABC):
    @abstractmethod
    def fee(self, vtype: VehicleType, minutes: int) -> float: ...


class HourlyPricing(PricingStrategy):
    RATE = {VehicleType.BIKE: 10, VehicleType.CAR: 20, VehicleType.TRUCK: 40}

    def fee(self, vtype, minutes):
        hours = max(1, (minutes + 59) // 60)     # every started hour is billed, minimum 1
        return hours * self.RATE[vtype]


# @step ticket
@dataclass
class Ticket:
    id: str
    vehicle: Vehicle
    spot: ParkingSpot
    entry_minute: int                           # simulated clock


# @step lot
class ParkingLot:
    _instance: Optional["ParkingLot"] = None
    _instance_lock = threading.Lock()

    def __new__(cls):                           # Singleton
        with cls._instance_lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._init()
        return cls._instance

    def _init(self):
        self.floors: list[ParkingFloor] = []
        self.strategy: ParkingStrategy = NearestFirstStrategy()
        self.pricing: PricingStrategy = HourlyPricing()
        self.active: dict[str, Ticket] = {}
        self._next = 1
        self._lock = threading.Lock()           # several gates may park at once

    def add_floor(self, f: ParkingFloor) -> None:
        self.floors.append(f)

    def set_strategy(self, s: ParkingStrategy) -> None:
        with self._lock:
            self.strategy = s

    def park(self, v: Vehicle, now: int) -> Optional[Ticket]:
        with self._lock:                        # find + assign must be atomic
            spot = self.strategy.find_spot(self.floors, v)
            if spot is None:
                return None
            spot.assign(v)
            t = Ticket(f"T{self._next}", v, spot, now)
            self._next += 1
            self.active[t.id] = t
            self.floors[spot.floor].notify(spot.size)
            return t

    def unpark(self, ticket_id: str, now: int) -> float:
        with self._lock:
            t = self.active.pop(ticket_id, None)
            if t is None:
                raise ValueError(f"unknown ticket {ticket_id}")
            t.spot.release()
            self.floors[t.spot.floor].notify(t.spot.size)
            return self.pricing.fee(t.vehicle.type, now - t.entry_minute)


# @step main
if __name__ == "__main__":
    lot = ParkingLot()
    assert lot is ParkingLot()                  # same object every time
    board = DisplayBoard()
    for i in range(2):
        f = ParkingFloor(i, small=2, medium=3, large=1)
        f.subscribe(board)
        lot.add_floor(f)

    car = VehicleFactory.create(VehicleType.CAR, "KA-01-1234")
    truck = VehicleFactory.create(VehicleType.TRUCK, "MH-12-9999")
    bike = VehicleFactory.create(VehicleType.BIKE, "DL-3S-0042")

    t1 = lot.park(car, 0)
    t2 = lot.park(truck, 5)
    lot.set_strategy(BestFitStrategy())         # swap algorithm at runtime
    t3 = lot.park(bike, 10)

    for t in (t1, t2, t3):
        print(f"{t.id}: {t.vehicle.type.value} {t.vehicle.plate} -> {t.spot.id}")
    fee = lot.unpark(t1.id, 135)                # 135 min = 3 started hours x Rs 20
    print(f"Car leaves after 135 min, fee = Rs {fee}")
