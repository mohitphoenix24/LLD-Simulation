# @step clock
from __future__ import annotations
import math
import threading
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass
from enum import Enum


class Clock(ABC):
    """Time is injected, never read from the system directly: tests and this demo move it by hand."""

    @abstractmethod
    def now_ms(self) -> int: ...


class ManualClock(Clock):
    def __init__(self):
        self.t = 0

    def now_ms(self) -> int:
        return self.t

    def set(self, ms: int):
        self.t = ms

    def advance(self, ms: int):
        self.t += ms


# @step limiter
@dataclass
class Decision:
    allowed: bool
    remaining: int        # requests left right now (sent back as X-RateLimit-Remaining)
    retry_after_ms: int   # when it is worth trying again (sent back as Retry-After)


class RateLimiter(ABC):
    @abstractmethod
    def allow(self, key: str) -> Decision:
        """key = who is being limited: user id, API key, IP."""

    @property
    @abstractmethod
    def name(self) -> str: ...


# @step fixed
class FixedWindowLimiter(RateLimiter):
    """Count requests per calendar window: [0, 1000), [1000, 2000) ..."""
    name = "fixed window"

    def __init__(self, clock: Clock, limit: int, window_ms: int):
        self.clock, self.limit, self.window_ms = clock, limit, window_ms
        self.windows: dict[str, list[int]] = {}           # key -> [start, count]
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            now = self.clock.now_ms()
            start = now // self.window_ms * self.window_ms
            w = self.windows.setdefault(key, [-1, 0])
            if w[0] != start:
                w[0], w[1] = start, 0                         # a new window: the counter resets
            if w[1] < self.limit:
                w[1] += 1
                return Decision(True, self.limit - w[1], 0)
            return Decision(False, 0, start + self.window_ms - now)


# @step sliding_log
class SlidingLogLimiter(RateLimiter):
    """Remember the time of every accepted request; count those inside the last window_ms."""
    name = "sliding log"

    def __init__(self, clock: Clock, limit: int, window_ms: int):
        self.clock, self.limit, self.window_ms = clock, limit, window_ms
        self.logs: dict[str, deque[int]] = {}
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            now = self.clock.now_ms()
            log = self.logs.setdefault(key, deque())
            while log and log[0] <= now - self.window_ms:
                log.popleft()                                 # forget what slid out
            if len(log) < self.limit:
                log.append(now)
                return Decision(True, self.limit - len(log), 0)
            return Decision(False, 0, log[0] + self.window_ms - now)   # when the oldest slides out


# @step sliding_counter
class SlidingWindowCounterLimiter(RateLimiter):
    """Two counters per key. Estimate the last window_ms as: previous window, weighted by how much
    of it still overlaps, plus the current window. O(1) memory, close to the sliding log in accuracy."""
    name = "sliding counter"

    def __init__(self, clock: Clock, limit: int, window_ms: int):
        self.clock, self.limit, self.window_ms = clock, limit, window_ms
        self.states: dict[str, list[int]] = {}            # key -> [start, curr, prev]
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            now = self.clock.now_ms()
            start = now // self.window_ms * self.window_ms
            s = self.states.setdefault(key, [-1, 0, 0])
            if s[0] != start:
                s[2] = s[1] if s[0] == start - self.window_ms else 0   # older than one window: nothing overlaps
                s[1] = 0
                s[0] = start
            prev_weight = (self.window_ms - (now - start)) / self.window_ms
            estimate = s[2] * prev_weight + s[1]
            if estimate + 1 <= self.limit:
                s[1] += 1
                return Decision(True, int(self.limit - estimate - 1), 0)
            return Decision(False, 0, start + self.window_ms - now)    # upper bound


# @step token
class TokenBucketLimiter(RateLimiter):
    """A bucket of `capacity` tokens refilled at `per_sec`. A request takes one token.
    Refill is computed from elapsed time when a request arrives: no background timer."""
    name = "token bucket"

    def __init__(self, clock: Clock, capacity: int, per_sec: float):
        self.clock, self.capacity, self.per_sec = clock, capacity, per_sec
        self.buckets: dict[str, list[float]] = {}         # key -> [tokens, last]
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            now = self.clock.now_ms()
            b = self.buckets.setdefault(key, [float(self.capacity), now])   # new keys start full
            b[0] = min(float(self.capacity), b[0] + (now - b[1]) * self.per_sec / 1000)
            b[1] = now
            if b[0] >= 1:
                b[0] -= 1
                return Decision(True, int(b[0]), 0)
            return Decision(False, 0, math.ceil((1 - b[0]) * 1000 / self.per_sec))


# @step leaky
class LeakyBucketLimiter(RateLimiter):
    """The mirror image: each request pours one unit into a bucket that drains at `leak_per_sec`.
    If it would overflow, reject. Output never exceeds the drain rate: traffic is smoothed."""
    name = "leaky bucket"

    def __init__(self, clock: Clock, capacity: int, leak_per_sec: float):
        self.clock, self.capacity, self.leak_per_sec = clock, capacity, leak_per_sec
        self.buckets: dict[str, list[float]] = {}         # key -> [level, last]
        self.lock = threading.Lock()

    def allow(self, key):
        with self.lock:
            now = self.clock.now_ms()
            b = self.buckets.setdefault(key, [0.0, now])
            b[0] = max(0.0, b[0] - (now - b[1]) * self.leak_per_sec / 1000)
            b[1] = now
            if b[0] + 1 <= self.capacity:
                b[0] += 1
                return Decision(True, int(self.capacity - b[0]), 0)
            return Decision(False, 0, math.ceil((b[0] + 1 - self.capacity) * 1000 / self.leak_per_sec))


# @step factory
class Algorithm(Enum):
    FIXED_WINDOW = 1
    SLIDING_LOG = 2
    SLIDING_COUNTER = 3
    TOKEN_BUCKET = 4
    LEAKY_BUCKET = 5


@dataclass(frozen=True)
class Rule:
    """'limit requests per window_ms'. Buckets read it as capacity = limit, rate = limit per window."""
    algo: Algorithm
    limit: int
    window_ms: int


class LimiterFactory:
    @staticmethod
    def create(r: Rule, clock: Clock) -> RateLimiter:
        per_sec = r.limit * 1000 / r.window_ms
        if r.algo is Algorithm.FIXED_WINDOW:
            return FixedWindowLimiter(clock, r.limit, r.window_ms)
        if r.algo is Algorithm.SLIDING_LOG:
            return SlidingLogLimiter(clock, r.limit, r.window_ms)
        if r.algo is Algorithm.SLIDING_COUNTER:
            return SlidingWindowCounterLimiter(clock, r.limit, r.window_ms)
        if r.algo is Algorithm.TOKEN_BUCKET:
            return TokenBucketLimiter(clock, r.limit, per_sec)
        return LeakyBucketLimiter(clock, r.limit, per_sec)


# @step service
class RateLimiterService:
    """What the API gateway calls for every request: one rule per route, one counter per client."""

    def __init__(self, clock: Clock):
        self.clock = clock
        self.by_route: dict[str, RateLimiter] = {}

    def add_rule(self, route: str, r: Rule):
        self.by_route[route] = LimiterFactory.create(r, self.clock)

    def handle(self, route: str, client: str) -> int:
        head = f"  t={self.clock.now_ms():>5}  {client:<7}{route:<8}"
        lim = self.by_route.get(route)
        if lim is None:
            print(head + "200 (no rule)")
            return 200
        d = lim.allow(client)
        if d.allowed:
            print(head + f"200 remaining {d.remaining}")
            return 200
        print(head + f"429 retry after {d.retry_after_ms} ms")
        return 429


# @step main
if __name__ == "__main__":
    clock = ManualClock()

    # 1. Same traffic, five algorithms: 5 per second allowed, 5 requests at t=990 and 5 at t=1000
    print("boundary burst (limit 5 per 1000 ms):")
    for a in Algorithm:
        lim = LimiterFactory.create(Rule(a, 5, 1000), clock)
        marks, ok = "", 0
        for t in (990, 1000):
            clock.set(t)
            for _ in range(5):
                y = lim.allow("u").allowed
                ok += y
                marks += "#" if y else "."
            marks += " "
        print(f"  {lim.name:<16}{marks}{ok} of 10")

    # 2. A gateway with two routes
    print("gateway:")
    clock.set(0)
    svc = RateLimiterService(clock)
    svc.add_rule("/login", Rule(Algorithm.SLIDING_LOG, 3, 60000))      # 3 tries a minute
    svc.add_rule("/search", Rule(Algorithm.TOKEN_BUCKET, 5, 1000))     # bursts of 5, 5 a second
    for _ in range(4):
        svc.handle("/login", "alice")
    svc.handle("/login", "bob")                                         # each client has its own counter
    for _ in range(6):
        svc.handle("/search", "alice")
    clock.advance(400)
    svc.handle("/search", "alice")
    svc.handle("/search", "alice")
    svc.handle("/search", "alice")
    svc.handle("/health", "alice")

    # 3. Eight threads race for 20 tokens; the lock lets exactly 20 through
    clock.set(5000)
    shared = TokenBucketLimiter(clock, 20, 1)
    granted = 0
    count_lock = threading.Lock()

    def worker():
        global granted
        for _ in range(10):
            if shared.allow("api-key-1").allowed:
                with count_lock:
                    granted += 1

    pool = [threading.Thread(target=worker) for _ in range(8)]
    for th in pool:
        th.start()
    for th in pool:
        th.join()
    print(f"8 threads x 10 requests, capacity 20: {granted} allowed")
