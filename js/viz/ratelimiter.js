{
const { b, p, t, n, H, run } = LLD.V;
const five = (o) => ({ l1: o, l2: o, l3: o, l4: o, l5: o });
LLD.viz('rate-limiter', {
  clock: { h: 170, it: {
    c: b(20, 40, 170, 70, 'Clock', 'nowMs()'), m: b(290, 40, 170, 70, 'ManualClock', 't = 0'), nt: n(20, 135, 440, '', H)
  }, f: [
    ['Limiters never read the system clock. They ask a Clock.', 'virtual long long nowMs|def now_ms(self) -> int: ...', { c: { k: 'hot' } }],
    ['Tests and this demo use a ManualClock.', 'class ManualClock', { c: { k: '' }, m: { k: 'hot' } }, [['m', 'c', 'implements']]],
    ['advance(60000) is a minute, instantly. No sleeping, no flaky tests.', 'void advance|def advance', { m: { s: 't = 60000', k: 'ok' }, nt: { o: 1, l: 'every time-based case runs in microseconds' } }, [['m', 'c', 'implements']]]
  ] },
  limiter: { h: 190, it: {
    k: p(20, 45, 130, 'key "alice"'), r: b(175, 30, 140, 60, 'RateLimiter', 'allow(key)'), d: b(345, 10, 120, 100, 'Decision', 'allowed\nremaining\nretryAfter', H),
    h: n(20, 140, 440, '', H)
  }, f: [
    ['The whole interface is one method: allow(key).', 'virtual Decision allow|def allow(self, key: str) -> Decision', { r: { k: 'hot' } }, [['k', 'r', '']]],
    ['The answer carries everything the HTTP response needs.', 'struct Decision|class Decision', { r: { k: '' }, d: { o: 1, k: 'hot' } }, [['k', 'r', ''], ['r', 'd', '']]],
    ['remaining becomes X-RateLimit-Remaining; retryAfterMs becomes Retry-After.', 'long long retryAfterMs|retry_after_ms: int', { d: { k: '' }, h: { o: 1, l: '429 Too Many Requests · Retry-After: 2' } }, [['k', 'r', ''], ['r', 'd', '']]]
  ] },
  fixed: { h: 230, it: {
    w1: b(20, 20, 210, 80, 'window [0, 1000)', '0 / 5'), w2: b(250, 20, 210, 80, 'window [1000, 2000)', '0 / 5'),
    r1: n(20, 118, 210, '', H), r2: n(250, 118, 210, '', H), bad: p(20, 172, 440, '', H)
  }, f: [
    ['Which window is this? start = now / window × window.', 'start = now / windowMs * windowMs|start = now // self.window_ms * self.window_ms', { w1: { k: 'hot' } }],
    ['Five requests at t = 990: count 1, 2 … 5. All allowed.', 'if (w.count < limit)|if w[1] < self.limit', { w1: { s: '5 / 5', k: 'ok' }, r1: { o: 1, l: '##### at 990 ms' } }],
    ['t = 1000 is a new window, so the counter resets to 0.', 'w.start = start; w.count = 0|w[0], w[1] = start, 0', { w1: { k: '' }, w2: { k: 'hot' } }],
    ['Five more pass: 10 requests in 10 ms, with a limit of 5 per second.', 'if (w.count < limit)|if w[1] < self.limit', { w2: { s: '5 / 5', k: 'ok' }, r2: { o: 1, l: '##### at 1000 ms' }, bad: { o: 1, l: '10 in 10 ms: the boundary problem', k: 'bad' } }],
    ['A 6th in this window is refused until the window ends.', 'return {false, 0, start + windowMs - now}|return Decision(False, 0, start + self.window_ms - now)', { w2: { k: 'bad' }, bad: { l: '6th → 429, Retry-After 1000 ms', k: '' } }]
  ] },
  sliding_log: { h: 220, it: {
    l1: t(20, 40, ''), l2: t(70, 40, ''), l3: t(120, 40, ''), l4: t(170, 40, ''), l5: t(220, 40, ''),
    nw: p(290, 45, 170, 'now = 1000'), nt: n(20, 118, 440, '', H), win: n(20, 160, 440, '', H)
  }, f: [
    ['The log keeps the time of each accepted request: five at t = 990.', 'deque<long long>> logs|self.logs: dict[str, deque[int]]', five({ l: '990', k: 'ok' })],
    ['At t = 1000, drop entries at or before now − 1000 = 0. None are that old.', 'while (!log.empty() && log.front() <= now - windowMs)|while log and log[0] <= now - self.window_ms', { nt: { o: 1, l: '990 > 0: all five still count' } }],
    ['Five of five are used, so the request is refused. No boundary problem here.', 'if ((long long)log.size() < limit)|if len(log) < self.limit', { nw: { l: '1000 → 429', k: 'bad' } }],
    ['Retry-After is exact: when the oldest entry leaves, at 990 + 1000.', 'log.front() + windowMs - now|log[0] + self.window_ms - now', { l1: { k: 'hot' }, win: { o: 1, l: 'retry after 990 ms' } }],
    ['At t = 1990 all five slide out and there is room again.', 'log.pop_front()|log.popleft()', { ...five({ k: 'dim' }), nw: { l: '1990 → 200', k: 'ok' }, nt: { l: 'all five ≤ 990: dropped' }, win: { o: 0 } }]
  ] },
  sliding_counter: { h: 230, it: {
    prev: b(20, 30, 200, 70, 'previous window', '5 requests'), curr: b(260, 30, 200, 70, 'current window', '2 requests'),
    f: p(20, 130, 440, '', H), r: n(20, 182, 440, '', H)
  }, f: [
    ['Just two counters per key: the previous window and the current one.', 'struct State { long long start = -1, curr = 0, prev = 0; }|key -> [start, curr, prev]', {}],
    ['30% into the current window, 70% of the previous one still overlaps the last second.', 'double prevWeight|prev_weight = ', { prev: { s: '5 × 0.70', k: 'hot' } }],
    ['Estimate = 5 × 0.70 + 2 = 5.5 requests in the last second.', 'double estimate|estimate = s[2] * prev_weight + s[1]', { prev: { k: '' }, f: { o: 1, l: '5 × 0.70 + 2 = 5.5' } }],
    ['5.5 + 1 is over 5, so this request is refused.', 'if (estimate + 1 <= limit)|if estimate + 1 <= self.limit', { f: { k: 'bad' }, r: { o: 1, l: '429 · constant memory, nearly exact' } }],
    ['When a new window starts, current becomes previous.', 's.prev = (s.start == start - windowMs) ? s.curr : 0|s[2] = s[1] if s[0] == start - self.window_ms else 0', { f: { o: 0, k: '' }, r: { o: 0 }, prev: { s: '2 requests', k: 'hot' }, curr: { s: '0 requests' } }]
  ] },
  token: { h: 220, it: {
    l1: t(20, 36, '●'), l2: t(70, 36, '●'), l3: t(120, 36, '●'), l4: t(170, 36, '●'), l5: t(220, 36, '●'),
    rf: n(290, 45, 170, '+5 tokens per second'), m: p(20, 110, 440, '', H), nt: n(20, 168, 440, '', H)
  }, f: [
    ['A new key starts with a full bucket: 5 tokens.', 'Bucket{double(capacity), now}|[float(self.capacity), now]', five({ k: 'ok' })],
    ['A burst of 5 takes all five. Bursts up to capacity are allowed.', 'b.tokens -= 1|b[0] -= 1', { ...five({ k: 'dim', l: '' }), m: { o: 1, l: '##### all allowed', k: 'ok' } }],
    ['The 6th finds no token: 429, retry in (1 − 0) ÷ 5 per second = 200 ms.', 'ceil((1 - b.tokens) * 1000 / perSec)|math.ceil((1 - b[0]) * 1000 / self.per_sec)', { m: { l: '#####.  6th → 429, retry after 200 ms', k: 'bad' } }],
    ['400 ms later, refill adds 0.4 × 5 = 2 tokens, worked out only now. No timer ran.', 'b.tokens + (now - b.last) * perSec / 1000.0|b[0] + (now - b[1]) * self.per_sec / 1000', { l1: { k: 'ok', l: '●' }, l2: { k: 'ok', l: '●' }, m: { k: '' }, nt: { o: 1, l: '0 + 400 ms × 5 per s = 2 tokens' } }],
    ['Refill stops at capacity, so an idle hour still buys a burst of only 5.', 'min(double(capacity)|min(float(self.capacity)', { ...five({ k: 'ok', l: '●' }), m: { o: 0 }, nt: { l: 'capacity caps the burst' } }]
  ] },
  leaky: { h: 220, it: {
    bk: b(20, 20, 180, 150, 'bucket', 'level 0 / 5'), in: p(240, 30, 220, 'request: +1', H), out: p(240, 90, 220, 'drains 5 per second', H), nt: n(240, 150, 220, '', H)
  }, f: [
    ['Each request pours one unit into the bucket.', 'b.level += 1|b[0] += 1', { bk: { s: 'level 1 / 5', k: 'hot' }, in: { o: 1 } }],
    ['It drains at a fixed rate, worked out from the time since the last request.', 'b.level - (now - b.last) * leakPerSec / 1000.0|b[0] - (now - b[1]) * self.leak_per_sec / 1000', { bk: { k: '' }, out: { o: 1 } }],
    ['A quick burst fills it to the brim.', 'if (b.level + 1 <= capacity)|if b[0] + 1 <= self.capacity', { bk: { s: 'level 5 / 5', k: 'ok' } }],
    ['One more would overflow, so it is rejected.', 'ceil((b.level + 1 - capacity)|math.ceil((b[0] + 1 - self.capacity)', { bk: { k: 'bad' }, nt: { o: 1, l: '429', k: 'bad' } }],
    ['Built as a queue instead of a meter, it would hold requests and release them at an even pace.', 'class LeakyBucketLimiter', { bk: { k: '' }, out: { k: 'ok' }, nt: { l: 'steady output', k: '' } }]
  ] },
  factory: { h: 190, it: {
    rule: p(20, 20, 220, '{TOKEN_BUCKET, 5, 1000}'), fac: b(20, 90, 200, 70, 'LimiterFactory', 'create(rule, clock)'),
    out: b(270, 90, 190, 70, 'TokenBucketLimiter', 'capacity 5 · 5 / s', H)
  }, f: [
    ['A Rule is data: algorithm, limit and window. It can live in config.', 'struct Rule|class Rule', { rule: { k: 'hot' } }],
    ['The factory turns "limit per window" into a rate for the buckets.', 'double perSec = r.limit * 1000.0 / r.windowMs|per_sec = r.limit * 1000 / r.window_ms', { rule: { k: '' }, fac: { k: 'hot' } }, [['rule', 'fac', '']]],
    ['Then it builds the matching limiter. The gateway never names a class.', 'make_unique<TokenBucketLimiter>|TokenBucketLimiter(clock, r.limit, per_sec)', { fac: { k: '' }, out: { o: 1, k: 'ok' } }, [['rule', 'fac', ''], ['fac', 'out', 'creates']]]
  ] },
  service: { h: 220, it: {
    rt: p(20, 20, 140, '/login'), rs: p(20, 80, 140, '/search'),
    lg: b(200, 10, 260, 50, 'SlidingLogLimiter', '3 per minute'), tb: b(200, 70, 260, 50, 'TokenBucketLimiter', '5 burst · 5 / s'),
    res: p(20, 160, 440, '', H)
  }, f: [
    ['addRule() builds one limiter per route.', 'void addRule|def add_rule', {}, [['rt', 'lg', ''], ['rs', 'tb', '']]],
    ['alice\'s 4th login inside a minute is refused.', 'Decision d = it->second->allow(client)|d = lim.allow(client)', { rt: { k: 'hot' }, lg: { k: 'bad' }, res: { o: 1, l: 'alice /login → 429 retry after 60000 ms', k: 'bad' } }, [['rt', 'lg', 'alice', 'h'], ['rs', 'tb', '']]],
    ['bob has a separate counter on the same limiter, so bob gets in.', 'Decision d = it->second->allow(client)|d = lim.allow(client)', { lg: { k: 'ok' }, res: { l: 'bob /login → 200 remaining 2', k: 'ok' } }, [['rt', 'lg', 'bob', 'h'], ['rs', 'tb', '']]],
    ['A route with no rule passes straight through.', 'byRoute.end()|if lim is None', { rt: { k: '' }, lg: { k: '' }, res: { l: 'alice /health → 200 (no rule)', k: '' } }, [['rt', 'lg', ''], ['rs', 'tb', '']]]
  ] },
  main: run(290, [
    ['The same boundary burst through all five algorithms.', 'for (Algorithm a :|for a in Algorithm:', 'boundary burst (limit 5 per 1000 ms):\n  fixed window    ##### ##### 10 of 10\n  sliding log     ##### ..... 5 of 10\n  sliding counter ##### ..... 5 of 10\n  token bucket    ##### ..... 5 of 10\n  leaky bucket    ##### ..... 5 of 10'],
    ['alice\'s 4th login is refused; bob is unaffected.', 'svc.handle("/login", "bob")', '  t=    0  alice  /login  429 retry after 60000 ms\n  t=    0  bob    /login  200 remaining 2'],
    ['Search: a burst of 5, then 429. 400 ms later two tokens are back.', 'clock.advance(400)', '  t=    0  alice  /search 429 retry after 200 ms\n  t=  400  alice  /search 200 remaining 1\n  t=  400  alice  /search 200 remaining 0'],
    ['8 threads race for 20 tokens. The lock lets exactly 20 through.', 'pool.emplace_back|threading.Thread(target=worker)', '8 threads x 10 requests, capacity 20: 20 allowed']
  ])
});
}
