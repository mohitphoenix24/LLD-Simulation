# @step model
from __future__ import annotations
import heapq
from abc import ABC, abstractmethod
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum, IntEnum


class Channel(Enum):
    EMAIL = 0
    SMS = 1
    PUSH = 2


class Priority(IntEnum):
    LOW = 0
    NORMAL = 1
    CRITICAL = 2


@dataclass
class Notification:
    id: str
    user_id: str
    category: str
    template_id: str
    params: dict[str, str]
    priority: Priority = Priority.NORMAL


@dataclass
class Delivery:
    """One notification fans out into one Delivery per channel; each retries on its own."""
    n: Notification
    channel: Channel
    attempt: int = 1
    seq: int = 0          # arrival order: breaks ties inside the same priority
    due_min: int = 0


# @step template
class TemplateEngine:
    def __init__(self):
        self.templates: dict[str, str] = {}

    def add(self, tid: str, text: str):
        self.templates[tid] = text

    def render(self, tid: str, params: dict[str, str]) -> str:
        """Replace every {key} with params[key]. Content lives in data, not in code."""
        s = self.templates[tid]
        for k, v in params.items():
            s = s.replace("{" + k + "}", v)
        return s


# @step channels
class ChannelSender(ABC):
    @abstractmethod
    def send(self, user_id: str, text: str) -> bool:
        """False = provider failed."""


class EmailSender(ChannelSender):
    def send(self, user, text):
        print(f"    EMAIL to {user}: {text}")
        return True


class SmsSender(ChannelSender):
    def __init__(self, fail_first: int):
        self.failures_left = fail_first              # simulates a flaky SMS gateway

    def send(self, user, text):
        if self.failures_left > 0:
            self.failures_left -= 1
            print(f"    SMS   to {user}: gateway timeout")
            return False
        print(f"    SMS   to {user}: {text}")
        return True


class PushSender(ChannelSender):
    def send(self, user, text):
        print(f"    PUSH  to {user}: {text}")
        return True


class SenderFactory:
    @staticmethod
    def create(c: Channel, sms_failures: int = 0) -> ChannelSender:
        if c is Channel.EMAIL:
            return EmailSender()
        if c is Channel.SMS:
            return SmsSender(sms_failures)
        return PushSender()


# @step preferences
class UserPreferences:
    def __init__(self, quiet_from: int = 22, quiet_to: int = 7):
        self.opt_in: dict[str, set[Channel]] = {}    # category -> channels the user wants
        self.quiet_from, self.quiet_to = quiet_from, quiet_to

    def allow(self, category: str, channels: set[Channel]):
        self.opt_in[category] = channels

    def channels_for(self, category: str) -> set[Channel]:
        return self.opt_in.get(category, set())

    def is_quiet(self, hour: int) -> bool:
        return hour >= self.quiet_from or hour < self.quiet_to


# @step ratelimit
class TokenBucket:
    """Holds up to `capacity` tokens, refills `per_min` tokens a minute.
    Each notification spends one. Bursts up to capacity pass, then the steady rate applies."""

    def __init__(self, capacity: float = 3, per_min: float = 0.5):
        self.capacity, self.per_min = capacity, per_min
        self.tokens, self.last_min = capacity, 0

    def try_take(self, now_min: int) -> bool:
        self.tokens = min(self.capacity, self.tokens + (now_min - self.last_min) * self.per_min)
        self.last_min = now_min
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True


# @step retry
class RetryPolicy:
    max_attempts = 3

    def delay_after(self, attempt: int) -> int:
        """Exponential backoff: wait 1, 2, 4 ... minutes so a struggling provider can recover."""
        return 1 << (attempt - 1)

    def can_retry(self, attempt: int) -> bool:
        return attempt < self.max_attempts


# @step service
class NotificationService:
    def __init__(self, templates: TemplateEngine, prefs: dict[str, UserPreferences], sms_failures: int):
        self.templates, self.prefs = templates, prefs
        self.senders = {c: SenderFactory.create(c, sms_failures) for c in Channel}
        self.buckets: dict[str, TokenBucket] = defaultdict(TokenBucket)
        self.retry = RetryPolicy()
        self.ready: list[tuple[int, int, Delivery]] = []     # (-priority, seq): CRITICAL first, then FIFO
        self.delayed: list[Delivery] = []
        self.dead_letters: list[Delivery] = []
        self.seq = 0

    def _push(self, d: Delivery):
        heapq.heappush(self.ready, (-d.n.priority, d.seq, d))

    def notify(self, n: Notification, now_min: int, hour: int):
        print(f"  notify {n.id} {n.category} {n.priority.name}")
        p = self.prefs[n.user_id]
        chs = p.channels_for(n.category)
        if not chs:
            print("    dropped: user opted out")
            return
        critical = n.priority is Priority.CRITICAL           # OTPs and security alerts skip both checks
        if not critical and p.is_quiet(hour):
            print("    dropped: quiet hours")
            return
        if not critical and not self.buckets[n.user_id].try_take(now_min):
            print("    dropped: rate limited")
            return
        for c in sorted(chs, key=lambda c: c.value):
            self._push(Delivery(n, c, 1, self.seq, now_min))
            self.seq += 1

    def tick(self, now_min: int):
        print(f"tick t={now_min}")
        due = [d for d in self.delayed if d.due_min <= now_min]       # promote retries that are due
        self.delayed = [d for d in self.delayed if d.due_min > now_min]
        for d in due:
            self._push(d)
        while self.ready:
            _, _, d = heapq.heappop(self.ready)
            text = self.templates.render(d.n.template_id, d.n.params)
            if self.senders[d.channel].send(d.n.user_id, text):
                continue
            if self.retry.can_retry(d.attempt):
                d.due_min = now_min + self.retry.delay_after(d.attempt)
                print(f"    retry {d.n.id}/{d.channel.name} attempt {d.attempt + 1} at t={d.due_min}")
                d.attempt += 1
                self.delayed.append(d)
            else:
                print(f"    dead letter: {d.n.id}/{d.channel.name}")
                self.dead_letters.append(d)


# @step main
if __name__ == "__main__":
    t = TemplateEngine()
    t.add("otp", "Your OTP is {code}")
    t.add("ship", "Order {order} has shipped")
    t.add("promo", "{pct}% off today only")

    prefs = {"asha": UserPreferences()}
    prefs["asha"].allow("security", {Channel.SMS, Channel.PUSH})
    prefs["asha"].allow("orders", {Channel.EMAIL, Channel.PUSH})
    prefs["asha"].allow("marketing", {Channel.EMAIL})

    svc = NotificationService(t, prefs, sms_failures=2)   # the SMS gateway fails twice, then recovers

    # t=0, 2 pm: three arrive out of order; the queue sends the OTP first
    svc.notify(Notification("N1", "asha", "marketing", "promo", {"pct": "20"}, Priority.LOW), 0, 14)
    svc.notify(Notification("N2", "asha", "orders", "ship", {"order": "#4417"}, Priority.NORMAL), 0, 14)
    svc.notify(Notification("N3", "asha", "security", "otp", {"code": "4821"}, Priority.CRITICAL), 0, 14)
    svc.tick(0)
    svc.tick(1)
    svc.tick(3)

    # t=4, 11 pm: quiet hours hold back the promo but not the OTP
    svc.notify(Notification("N4", "asha", "marketing", "promo", {"pct": "30"}, Priority.LOW), 4, 23)
    svc.notify(Notification("N5", "asha", "security", "otp", {"code": "7730"}, Priority.CRITICAL), 4, 23)
    svc.tick(4)

    # t=5: a burst of four promos; the bucket lets three through
    for i in range(6, 10):
        svc.notify(Notification(f"N{i}", "asha", "marketing", "promo", {"pct": str(i * 5)}, Priority.LOW), 5, 14)
    svc.tick(5)
    print(f"dead letters: {len(svc.dead_letters)}")
