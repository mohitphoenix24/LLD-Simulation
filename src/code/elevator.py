# @step types
from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum


class Direction(Enum):
    UP = "UP"
    DOWN = "DOWN"
    IDLE = "IDLE"


@dataclass(frozen=True)
class HallCall:                     # someone on a floor pressed up or down
    floor: int
    dir: Direction


# @step elevator
class Elevator:
    def __init__(self, eid: int):
        self.id = eid
        self.floor = 0
        self.dir = Direction.IDLE
        self.up_stops: set[int] = set()       # served ascending while going up
        self.down_stops: set[int] = set()     # served descending while going down

    def load(self) -> int:
        return len(self.up_stops) + len(self.down_stops)

    def add_stop(self, f: int):
        if f > self.floor:
            self.up_stops.add(f)
        elif f < self.floor:
            self.down_stops.add(f)
        else:
            print(f"  E{self.id} doors open at {f}")

    def step(self):
        """LOOK algorithm: keep going while there are stops ahead, then turn around."""
        if self.dir == Direction.IDLE:
            if self.up_stops:
                self.dir = Direction.UP
            elif self.down_stops:
                self.dir = Direction.DOWN
            else:
                return
        if self.dir == Direction.UP:
            if not self.up_stops:
                self.dir = Direction.DOWN if self.down_stops else Direction.IDLE
                return
            self.floor += 1
            if self.floor in self.up_stops:
                self.up_stops.remove(self.floor)
                print(f"  E{self.id} stops at {self.floor} (going up)")
        else:
            if not self.down_stops:
                self.dir = Direction.UP if self.up_stops else Direction.IDLE
                return
            self.floor -= 1
            if self.floor in self.down_stops:
                self.down_stops.remove(self.floor)
                print(f"  E{self.id} stops at {self.floor} (going down)")


# @step strategy
class DispatchStrategy(ABC):
    @abstractmethod
    def select(self, cars: list[Elevator], call: HallCall) -> Elevator: ...


class NearestCarStrategy(DispatchStrategy):
    """Cost = distance, plus a penalty if the car must turn around first."""

    def __init__(self, floors: int):
        self.floors = floors

    def cost(self, e: Elevator, c: HallCall) -> int:
        d = abs(e.floor - c.floor)
        if e.dir == Direction.IDLE:
            return d
        on_the_way = (e.dir == Direction.UP and c.floor >= e.floor and c.dir == Direction.UP) or \
                     (e.dir == Direction.DOWN and c.floor <= e.floor and c.dir == Direction.DOWN)
        return d if on_the_way else d + 2 * self.floors

    def select(self, cars, call):
        return min(cars, key=lambda e: self.cost(e, call))    # min keeps the first on ties


class LeastLoadStrategy(DispatchStrategy):
    """Fewest pending stops wins: spreads work evenly."""

    def select(self, cars, call):
        return min(cars, key=lambda e: (e.load(), abs(e.floor - call.floor)))


# @step controller
class ElevatorSystem:
    def __init__(self, num_cars: int, strategy: DispatchStrategy):
        self.cars = [Elevator(i) for i in range(num_cars)]
        self.strategy = strategy

    def hall_call(self, floor: int, d: Direction):
        """Hall button: the system picks the car."""
        e = self.strategy.select(self.cars, HallCall(floor, d))
        print(f"hall call {floor} {d.value} -> E{e.id}")
        e.add_stop(floor)

    def car_call(self, car_id: int, floor: int):
        """Button inside a car: that car must go."""
        print(f"inside E{car_id}: go to {floor}")
        self.cars[car_id].add_stop(floor)

    def tick(self):
        for e in self.cars:
            e.step()

    def status(self):
        for e in self.cars:
            print(f"  E{e.id} @{e.floor} {e.dir.value}")


# @step main
if __name__ == "__main__":
    FLOORS = 10
    sys_ = ElevatorSystem(2, NearestCarStrategy(FLOORS))

    sys_.hall_call(5, Direction.UP)        # E0 (both idle at 0, tie goes to first)
    sys_.tick(); sys_.tick()
    sys_.hall_call(3, Direction.DOWN)      # E0 is going up past 3: penalty, so E1
    sys_.car_call(0, 8)
    for _ in range(8):
        sys_.tick()
    sys_.status()
