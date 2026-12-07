{
LLD.register({
  id: 'rate-limiter', code: 'ratelimiter', name: 'Rate Limiter', accent: '#087f6f', accentInk: '#ffffff',
  short: 'Five algorithms that decide whether one more request is too many.',
  tagline: 'Every API needs a bouncer. Fixed windows, sliding logs, sliding counters, token buckets and leaky buckets all answer "allow this request?" with different trade-offs in memory, accuracy and burst handling. Send the same traffic through all five and watch them disagree.',
  concepts: ['Strategy', 'Factory', 'Injected clock', 'Lazy refill', 'Mutex per limiter', 'HTTP 429'],
  art: `<svg viewBox="0 0 240 150"><rect width="240" height="150" rx="14" fill="#06352f"/>
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${22 + i * 14}" cy="${40 + (i % 2) * 6}" r="5" fill="${i > 4 ? '#ff6b7d' : '#6ff0d6'}"/>`).join('')}
    <path d="M118 28h22v18l-8 8v14h-6V54l-8-8z" fill="#c9fff3"/>
    <path d="M150 62h62l-7 64h-48z" fill="none" stroke="#c9fff3" stroke-width="4" stroke-linejoin="round"/>
    ${[[165, 112], [181, 112], [197, 112], [173, 98], [189, 98]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#6ff0d6"/>`).join('')}
    <text x="40" y="100" font-family="monospace" font-size="22" font-weight="700" fill="#ff6b7d">429</text>
    <text x="40" y="122" font-family="monospace" font-size="11" fill="#9fd9cc">Retry-After: 1s</text></svg>`,
  req: {
    lead: 'An API gateway must cap how often each client can call each route, answer 429 Too Many Requests with a Retry-After hint when the cap is hit, and do it in O(1) time per request.',
    fn: ['allow(key) answers yes or no for a client (user id, API key or IP)', 'Rules per route: for example 3 logins a minute, 5 searches a second', 'Each client is counted separately', 'Return remaining quota and when to retry', 'Support fixed window, sliding log, sliding counter, token bucket and leaky bucket', 'Routes without a rule pass through'],
    nfn: ['Correct under concurrent requests for the same key', 'Constant time per request; memory per key as small as possible', 'Testable without sleeping: time is injected', 'A new algorithm must not change the gateway code'],
    ent: ['<b>RateLimiter</b> interface and five implementations', '<b>Decision</b>: allowed, remaining, retryAfter', '<b>Rule</b> and <b>Algorithm</b>', '<b>LimiterFactory</b>', '<b>Clock</b> and <b>ManualClock</b>', '<b>RateLimiterService</b>: the gateway'],
    flow: ['request', 'find rule for route', 'limiter.allow(client)', 'refill / slide / reset', 'under limit?', '200 + remaining', 'or 429 + Retry-After']
  },
  classes: [
    { n: 'RateLimiterService', x: 20, y: 20, f: ['byRoute: route → limiter', 'clock'], m: ['addRule(route, rule)', 'handle(route, client) → status'], step: 'service', r: 'The gateway hook. Looks up the route\'s limiter and turns its Decision into 200 or 429.' },
    { n: 'LimiterFactory', x: 360, y: 20, m: ['create(rule, clock)'], step: 'factory', r: 'Turns a Rule into the right limiter. Buckets read "limit per window" as capacity = limit, rate = limit / window.' },
    { n: 'Rule', k: 'struct', x: 640, y: 20, f: ['algo', 'limit', 'windowMs'], step: 'factory', r: '"limit requests per windowMs, using algo". Usually loaded from config.' },
    { n: 'Algorithm', k: 'enum', x: 900, y: 20, f: ['FIXED_WINDOW', 'SLIDING_LOG', 'SLIDING_COUNTER', 'TOKEN_BUCKET', 'LEAKY_BUCKET'], step: 'factory', r: 'Which strategy a rule uses.' },
    { n: 'Decision', k: 'struct', x: 20, y: 260, f: ['allowed', 'remaining', 'retryAfterMs'], step: 'limiter', r: 'Everything the caller needs to build the HTTP response headers.' },
    { n: 'RateLimiter', k: 'interface', x: 360, y: 260, m: ['allow(key) → Decision', 'name()'], step: 'limiter', r: 'One method. The gateway never knows which algorithm is behind it.' },
    { n: 'Clock', k: 'interface', x: 680, y: 260, m: ['nowMs()'], step: 'clock', r: 'Time is a dependency. Production uses the system clock; tests use a clock they can move.' },
    { n: 'ManualClock', x: 940, y: 250, f: ['t'], m: ['set(ms)', 'advance(ms)'], step: 'clock', r: 'A clock you move by hand, so tests never sleep.' },
    { n: 'FixedWindowLimiter', x: 20, y: 470, f: ['limit, windowMs', 'windows: key → (start, count)'], m: ['allow(key)'], step: 'fixed', r: 'One counter per key per calendar window. Simplest, but allows up to 2× the limit across a window boundary.' },
    { n: 'SlidingLogLimiter', x: 270, y: 470, f: ['limit, windowMs', 'logs: key → deque<time>'], m: ['allow(key)'], step: 'sliding_log', r: 'Keeps a timestamp per accepted request. Exact, but memory grows with the limit.' },
    { n: 'SlidingWindowCounterLimiter', x: 520, y: 470, f: ['limit, windowMs', 'states: key → (start, curr, prev)'], m: ['allow(key)'], step: 'sliding_counter', r: 'Two counters and a weighted estimate. O(1) memory and nearly exact.' },
    { n: 'TokenBucketLimiter', x: 790, y: 470, f: ['capacity, perSec', 'buckets: key → (tokens, last)'], m: ['allow(key)'], step: 'token', r: 'Allows bursts up to capacity, then the refill rate. Refill is computed on demand.' },
    { n: 'LeakyBucketLimiter', x: 1040, y: 470, f: ['capacity, leakPerSec', 'buckets: key → (level, last)'], m: ['allow(key)'], step: 'leaky', r: 'A bucket that drains at a fixed rate. Smooths traffic to a steady flow.' }
  ],
  edges: [
    ['RateLimiterService', 'RateLimiter', 'comp', 'per route'], ['RateLimiterService', 'LimiterFactory', 'dep', 'builds via'], ['LimiterFactory', 'Rule', 'dep', 'reads'], ['Rule', 'Algorithm', 'assoc'],
    ['LimiterFactory', 'RateLimiter', 'dep', 'creates'], ['RateLimiter', 'Decision', 'dep', 'returns'], ['RateLimiter', 'Clock', 'assoc', 'nowMs()'], ['ManualClock', 'Clock', 'impl'],
    ['FixedWindowLimiter', 'RateLimiter', 'impl'], ['SlidingLogLimiter', 'RateLimiter', 'impl'], ['SlidingWindowCounterLimiter', 'RateLimiter', 'impl'], ['TokenBucketLimiter', 'RateLimiter', 'impl'], ['LeakyBucketLimiter', 'RateLimiter', 'impl']
  ],
  patterns: [
    { name: 'Strategy', where: '<code>RateLimiter</code> and its five implementations', why: 'Each algorithm trades memory, accuracy and burst behaviour differently. Routes pick one in config; the gateway code is the same for all.' },
    { name: 'Factory', where: '<code>LimiterFactory::create(rule, clock)</code>', why: 'Rules come from configuration as data. One place turns data into objects and translates "limit per window" into each algorithm\'s parameters.' },
    { name: 'Injected clock', icon: 'Clock', where: '<code>Clock</code>, <code>ManualClock</code>', why: 'Rate limiting is all about time. Reading the system clock directly makes tests slow (sleep) and flaky. Injecting it makes every case deterministic.' },
    { name: 'Lazy refill', icon: 'Bucket', where: 'token and leaky bucket <code>allow()</code>', why: 'No timer per key. When a request arrives, add <code>elapsed × rate</code> tokens and move on. A million idle keys cost nothing.' },
    { name: 'Lock per limiter', icon: 'Lock', where: '<code>mutex mtx</code> in every limiter', why: 'Read, check and update must happen together, or two threads both see the last token and both take it. The demo runs 8 threads against 20 tokens: exactly 20 pass.' }
  ],
  steps: [
    { key: 'clock', title: 'Time is a dependency', body: `<p>Every limiter asks a <code>Clock</code> for the time instead of calling the system clock. In production that is the real clock; in tests it is a <code>ManualClock</code> you move by hand.</p><p>"Wait 60 seconds and try again" becomes <code>clock.advance(60000)</code>: instant and exact.</p>` },
    { key: 'limiter', title: 'One question, one answer', body: `<p><code>allow(key)</code> is the whole interface. The key says <b>who</b> is being limited: a user id, an API key, an IP address, or a combination.</p><p>The answer is a <code>Decision</code>: allowed or not, how many requests remain, and how long to wait. These become the response headers <code>X-RateLimit-Remaining</code> and <code>Retry-After</code>.</p>` },
    { key: 'fixed', title: 'Fixed window counter', body: `<p>Split time into windows [0, 1000), [1000, 2000) and so on. Keep one counter per key. A new window resets it.</p><ul><li><b>Good:</b> one integer per key, trivial in Redis (<code>INCR</code> + <code>EXPIRE</code>).</li><li><b>Bad:</b> 5 requests at 0.99 s and 5 more at 1.00 s all pass: <b>10 in 10 ms</b> with a limit of 5 per second.</li></ul><p>Press <b>Boundary burst</b> in the simulation to see it happen.</p>` },
    { key: 'sliding_log', title: 'Sliding log', body: `<p>Store the timestamp of each accepted request in a queue. On each request, drop timestamps older than <code>now − window</code>; if fewer than <i>limit</i> remain, accept.</p><p>It is <b>exact</b>: no boundary problem. The cost is memory: up to <i>limit</i> timestamps per key. For 1000 requests an hour per user, that adds up.</p><p>Retry-After is precise too: the moment the oldest entry slides out.</p>` },
    { key: 'sliding_counter', title: 'Sliding window counter', body: `<p>Keep only two counters: the previous window and the current one. Estimate the last full window as</p><p><code>prev × (overlap of previous window) + curr</code></p><p>At 30% into the current window, 70% of the previous window still counts. It assumes the previous window's requests were spread evenly, which is close enough in practice: Cloudflare measured it at 0.003% wrong.</p>` },
    { key: 'token', title: 'Token bucket', body: `<p>A bucket holds up to <i>capacity</i> tokens and gains <i>rate</i> tokens a second. Each request takes one; no token, no entry.</p><ul><li>An idle client builds up a full bucket and can <b>burst</b> to capacity.</li><li>After that it is held to the refill rate.</li></ul><p>Refill is <b>lazy</b>: when a request arrives, add <code>elapsed × rate</code>, capped at capacity. No timers. Used by AWS API Gateway and Stripe.</p>` },
    { key: 'leaky', title: 'Leaky bucket', body: `<p>The mirror image: each request pours one unit in, and the bucket drains at a fixed rate. If one more unit would overflow it, reject.</p><p>As written here (a meter) it behaves much like a token bucket. As a <b>queue</b> it also <b>delays</b> requests so they leave at an even pace, which protects a fragile downstream service from bursts.</p>` },
    { key: 'factory', title: 'Rules and the factory', body: `<p>A <code>Rule</code> says "<i>limit</i> requests per <i>windowMs</i>, using <i>algo</i>". Rules live in configuration so operators can change them without a deploy.</p><p><code>LimiterFactory</code> builds the right object. For buckets it translates: capacity = limit, rate = limit per window.</p>` },
    { key: 'service', title: 'The gateway', body: `<p><code>RateLimiterService</code> holds one limiter per route. For each request it finds the route's limiter and asks it about this client. Each limiter keeps a separate counter per client key, so Bob never pays for Alice's traffic.</p><p>A route with no rule passes through. The result maps to <b>200</b> or <b>429 Too Many Requests</b>.</p>` },
    { key: 'main', title: 'Run it', body: `<p>First the same boundary burst goes through all five algorithms: only the fixed window lets all 10 through. Then a gateway limits logins with a sliding log and searches with a token bucket. Finally 8 threads race for 20 tokens and exactly 20 win.</p>` }
  ],
  qa: [
    ['How does this work across many gateway servers?', 'Keep the counters in Redis so every server sees the same state. Fixed window: <code>INCR key</code> plus <code>EXPIRE</code>. Sliding log: a sorted set with <code>ZREMRANGEBYSCORE</code>, <code>ZCARD</code>, <code>ZADD</code>. Token bucket: a Lua script that reads, refills, takes and writes in one atomic step.'],
    ['Which algorithm would you pick?', 'Token bucket for public APIs (bursts are fine, average is capped). Sliding window counter when you want a smooth per-window limit cheaply. Sliding log for small, strict limits such as login attempts. Leaky bucket as a queue when a downstream service needs an even rate.'],
    ['Redis is down. Allow or block everything?', 'Usually fail open: let traffic through and alert, because blocking every user is worse than briefly not limiting. For security limits such as login attempts, fail closed or fall back to a local in-memory limiter.'],
    ['How do you stop memory growing with idle keys?', 'Give every key a TTL of one window (Redis EXPIRE), or sweep entries untouched for longer than a window. A token bucket that has been idle that long is simply full again.'],
    ['What do you limit by?', 'Layers: per IP before login, per user or API key after, per route for expensive endpoints, and a global cap to protect the system. A request must pass all of them.'],
    ['How do you keep the counter cheap under very high traffic?', 'Count locally on each server and sync to Redis every few hundred milliseconds, accepting a small overshoot. Or shard keys across Redis nodes by key hash.']
  ],

  sim(host, T) {
    const ALG = [
      { id: 'fixed', s: 'fixed', n: 'Fixed window', cls: 'FixedWindowLimiter' }, { id: 'log', s: 'log', n: 'Sliding log', cls: 'SlidingLogLimiter' },
      { id: 'ctr', s: 'counter', n: 'Sliding counter', cls: 'SlidingWindowCounterLimiter' }, { id: 'tok', s: 'token', n: 'Token bucket', cls: 'TokenBucketLimiter' },
      { id: 'leak', s: 'leaky', n: 'Leaky bucket', cls: 'LeakyBucketLimiter' }
    ];
    let limit = 5, win = 4000, sel = 'fixed', client = 'alice', stream = 0, streamAcc = 0;
    let reqs = [], last = null, L = {};
    const t0 = performance.now(), now = () => Math.round(performance.now() - t0);
    const rate = () => limit * 1000 / win;               // per second, for the buckets
    const SPAN = () => Math.max(10000, win * 2.6);

    function build() {
      const fixed = { st: {},
        allow(k, n) { const s = Math.floor(n / win) * win, w = this.st[k] || (this.st[k] = { start: -1, c: 0 }); if (w.start !== s) { w.start = s; w.c = 0; } if (w.c < limit) { w.c++; return { ok: true, rem: limit - w.c, ra: 0 }; } return { ok: false, rem: 0, ra: s + win - n }; },
        view(k, n) { const s = Math.floor(n / win) * win, w = this.st[k]; return { count: w && w.start === s ? w.c : 0, start: s }; } };
      const log = { st: {},
        allow(k, n) { const q = this.st[k] || (this.st[k] = []); while (q.length && q[0] <= n - win) q.shift(); if (q.length < limit) { q.push(n); return { ok: true, rem: limit - q.length, ra: 0 }; } return { ok: false, rem: 0, ra: q[0] + win - n }; },
        view(k, n) { return (this.st[k] || []).filter(t => t > n - win); } };
      const ctr = { st: {},
        roll(k, n) { const s = Math.floor(n / win) * win, x = this.st[k] || { start: -1, curr: 0, prev: 0 }; if (x.start === s) return { ...x }; return { start: s, prev: x.start === s - win ? x.curr : 0, curr: 0 }; },
        allow(k, n) { const x = this.st[k] = this.roll(k, n), w = (win - (n - x.start)) / win, est = x.prev * w + x.curr; if (est + 1 <= limit) { x.curr++; return { ok: true, rem: Math.floor(limit - est - 1), ra: 0 }; } return { ok: false, rem: 0, ra: x.start + win - n }; },
        view(k, n) { const x = this.roll(k, n), w = (win - (n - x.start)) / win; return { ...x, w, est: x.prev * w + x.curr }; } };
      const tok = { st: {},
        level(k, n) { const b = this.st[k]; return b ? Math.min(limit, b.tokens + (n - b.last) * rate() / 1000) : limit; },
        allow(k, n) { const lv = this.level(k, n), b = this.st[k] = { tokens: lv, last: n }; if (b.tokens >= 1) { b.tokens -= 1; return { ok: true, rem: Math.floor(b.tokens), ra: 0 }; } return { ok: false, rem: 0, ra: Math.ceil((1 - b.tokens) * 1000 / rate()) }; } };
      const leak = { st: {},
        level(k, n) { const b = this.st[k]; return b ? Math.max(0, b.level - (n - b.last) * rate() / 1000) : 0; },
        allow(k, n) { const lv = this.level(k, n), b = this.st[k] = { level: lv, last: n }; if (b.level + 1 <= limit) { b.level += 1; return { ok: true, rem: Math.floor(limit - b.level), ra: 0 }; } return { ok: false, rem: 0, ra: Math.ceil((b.level + 1 - limit) * 1000 / rate()) }; } };
      L = { fixed, log, ctr, tok, leak };
      reqs = []; last = null;
    }

    host.innerHTML = `<style>
      .rl-ctl{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
      .rl-ctl .grow{flex:1}
      .rl-rule{display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-top:12px;font-size:14px}
      .rl-rule label{display:flex;gap:8px;align-items:center}
      .rl-rule input{accent-color:var(--acc);width:130px}
      .rl-rule b{font:600 14px var(--mono);min-width:54px}
      .rl-lanes{background:var(--card);border:1px solid var(--line);border-radius:14px;margin-top:14px;overflow:hidden}
      .rl-ln{display:grid;grid-template-columns:150px minmax(0,1fr) 150px;align-items:center;border-top:1px solid var(--line)}
      .rl-ln:first-child{border-top:0}
      .rl-ln.on{background:color-mix(in srgb,var(--acc) 9%,var(--card))}
      .rl-nm{border:0;background:none;text-align:left;padding:10px 12px;font:600 14px var(--disp);display:flex;gap:8px;align-items:center;min-height:52px;height:100%}
      .rl-nm i{width:12px;height:12px;border-radius:50%;border:2px solid var(--line);flex:none}
      .rl-ln.on .rl-nm i{background:var(--acc);border-color:var(--acc)}
      .rl-ln svg{width:100%;height:52px;display:block}
      .rl-st{font:12.5px/1.3 var(--mono);padding:4px 12px;color:var(--mute)}
      .rl-st b{color:var(--ink);font-weight:600}
      .rl-ax{display:grid;grid-template-columns:150px minmax(0,1fr) 150px;font:11.5px var(--mono);color:var(--mute);padding:4px 0;border-top:1px solid var(--line)}
      .rl-ax span:nth-child(2){display:flex;justify-content:space-between}
      @media(max-width:700px){.rl-ln{grid-template-columns:minmax(0,1fr) auto}.rl-ln svg{grid-column:1/-1;order:3}.rl-nm{min-height:38px}.rl-ax{grid-template-columns:minmax(0,1fr)}.rl-ax span:first-child,.rl-ax span:last-child{display:none}}
      .rl-low{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px;margin-top:14px}
      @media(max-width:760px){.rl-low{grid-template-columns:minmax(0,1fr)}}
      .rl-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
      .rl-card h4{margin:0 0 8px;font:600 15px var(--disp)}
      .rl-big{font:600 34px var(--disp);letter-spacing:-.02em}
      .rl-bar{height:10px;border-radius:5px;background:var(--panel2);overflow:hidden;margin:8px 0 4px}
      .rl-bar i{display:block;height:100%;background:var(--acc)}
      .rl-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
      .rl-chips span{font:600 12px var(--mono);border-radius:7px;padding:5px 7px;background:var(--acc);color:var(--acc-ink)}
      .rl-chips span.e{background:none;border:1.5px dashed var(--line);color:var(--mute)}
      .rl-f{font:13px/1.7 var(--mono)}
      .rl-res{font:13px/1.55 var(--mono);border-radius:10px;padding:10px 12px;background:#0f1216;color:#dfe4ea;min-height:96px;white-space:pre-wrap}
      .rl-res .s2{color:#7ee0a0}.rl-res .s4{color:#ff8fa3}
      .rl-lg{display:flex;gap:12px;flex-wrap:wrap;font-size:13px;color:var(--mute);margin-top:8px;align-items:center}
      .rl-lg svg{vertical-align:middle}
    </style>
    <div class="rl-ctl">
      <div class="seg" role="group" aria-label="Client"><button data-cl="alice" aria-pressed="true">● alice</button><button data-cl="bob" aria-pressed="false">■ bob</button></div>
      <button class="btn acc" data-x="one">Send request</button>
      <button class="btn" data-x="burst">Burst ×8</button>
      <button class="btn" data-x="edge">Boundary burst</button>
      <div class="seg" role="group" aria-label="Steady stream"><button data-sm="0" aria-pressed="true">Stream off</button><button data-sm="1.5" aria-pressed="false">1.5 / s</button><button data-sm="4" aria-pressed="false">4 / s</button></div>
    </div>
    <div class="rl-rule">
      <span style="color:var(--mute)">Rule for /api:</span>
      <label>limit <input type="range" min="1" max="10" value="5" id="rl-lim" aria-label="Limit"><b id="rl-limv">5</b></label>
      <label>per <input type="range" min="1" max="10" value="4" id="rl-win" aria-label="Window seconds"><b id="rl-winv">4 s</b></label>
    </div>
    <div class="rl-lanes" id="rl-lanes">
      ${ALG.map(a => `<div class="rl-ln${a.id === sel ? ' on' : ''}" data-ln="${a.id}"><button class="rl-nm" data-alg="${a.id}" aria-pressed="${a.id === sel}"><i></i>${a.n}</button><svg viewBox="0 0 600 52" aria-label="${a.n} timeline"></svg><div class="rl-st"></div></div>`).join('')}
      <div class="rl-ax"><span></span><span id="rl-ax"></span><span></span></div>
    </div>
    <div class="rl-lg"><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--ok)"/></svg> allowed</span><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--bad)"/></svg> rejected (429)</span><span>● alice ■ bob</span><span>Click an algorithm to inspect it. The same requests go through all five.</span></div>
    <div class="rl-low">
      <div class="rl-card"><h4 id="rl-dt"></h4><div id="rl-dv"></div></div>
      <div class="rl-card"><h4>Last response</h4><div class="rl-res" id="rl-res">Send a request.</div></div>
    </div>`;
    const q = s => host.querySelector(s);

    function send(k = client) {
      const n = now(), res = {};
      ALG.forEach(a => res[a.id] = L[a.id].allow(k, n));
      reqs.push({ t: n, k, res });
      const d = res[sel], A = ALG.find(a => a.id === sel);
      last = { k, d, n, route: '/api' };
      T.call('RateLimiterService', `handle("/api", "${k}")`, ALG.map(a => `${a.s} ${res[a.id].ok ? '✓' : '✗'}`).join(' · '));
      T.call(A.cls, `allow("${k}")`, d.ok ? `200, remaining ${d.rem}` : `429, retry after ${d.ra} ms`, d.ok ? 'ok' : 'bad');
    }

    function laneSVG(a, n, W) {
      const span = SPAN(), X = t => W - (n - t) / span * (W - 8) - 4;
      let g = '';
      if (a.id === 'fixed' || a.id === 'ctr') {
        for (let b = Math.floor((n - span) / win) * win; b <= n; b += win) {
          if (b < 0) continue;
          const x1 = X(b), x2 = Math.min(W, X(b + win));
          if (b === Math.floor(n / win) * win) g += `<rect x="${x1}" y="0" width="${Math.max(0, x2 - x1)}" height="52" fill="var(--acc)" opacity=".1"/>`;
          g += `<line x1="${x1}" x2="${x1}" y1="0" y2="52" stroke="var(--mute)" stroke-dasharray="3 3" opacity=".6"/>`;
        }
        if (a.id === 'ctr') { const x0 = X(n - win); g += `<rect x="${x0}" y="44" width="${W - x0}" height="5" rx="2" fill="var(--acc)" opacity=".55"/>`; }
      }
      if (a.id === 'log') { const x0 = X(n - win); g += `<rect x="${x0}" y="0" width="${W - x0}" height="52" fill="var(--acc)" opacity=".1"/><line x1="${x0}" x2="${x0}" y1="0" y2="52" stroke="var(--acc)" stroke-width="2"/>`; }
      if (a.id === 'tok' || a.id === 'leak') {
        // current level as a bar at the right edge
        const lv = L[a.id].level(client, n) / limit;
        g += `<rect x="${W - 8}" y="${52 - lv * 48}" width="8" height="${lv * 48}" fill="var(--acc)" opacity=".7"/>`;
      }
      g += `<line x1="0" x2="${W}" y1="26" y2="26" stroke="var(--line)"/>`;
      reqs.forEach((r, i) => {
        const x = X(r.t); if (x < -6) return;
        const ok = r.res[a.id].ok, c = ok ? 'var(--ok)' : 'var(--bad)', y = 26 + ((i % 3) - 1) * 9;
        g += r.k === 'alice' ? `<circle cx="${x.toFixed(1)}" cy="${y}" r="5" fill="${c}"/>` : `<rect x="${(x - 5).toFixed(1)}" y="${y - 5}" width="10" height="10" rx="2" fill="${c}"/>`;
      });
      return g;
    }
    function laneStatus(a, n) {
      const k = client;
      if (a.id === 'fixed') { const v = L.fixed.view(k, n); return `<b>${v.count}/${limit}</b> this window<br>resets in ${((v.start + win - n) / 1000).toFixed(1)} s`; }
      if (a.id === 'log') return `<b>${L.log.view(k, n).length}/${limit}</b> in log`;
      if (a.id === 'ctr') { const v = L.ctr.view(k, n); return `est <b>${v.est.toFixed(2)}</b>/${limit}<br>${v.prev}×${v.w.toFixed(2)} + ${v.curr}`; }
      if (a.id === 'tok') return `<b>${L.tok.level(k, n).toFixed(2)}</b> tokens<br>+${rate().toFixed(2)}/s, max ${limit}`;
      return `level <b>${L.leak.level(k, n).toFixed(2)}</b>/${limit}<br>drains ${rate().toFixed(2)}/s`;
    }
    function detail(n) {
      const k = client, A = ALG.find(a => a.id === sel);
      q('#rl-dt').textContent = `${A.n} · ${k}`;
      let h = '';
      if (sel === 'fixed') {
        const v = L.fixed.view(k, n), el = (n - v.start) / win;
        h = `<div class="rl-big">${v.count} / ${limit}</div><div class="rl-f">window [${(v.start / 1000).toFixed(0)} s, ${((v.start + win) / 1000).toFixed(0)} s)</div><div class="rl-bar"><i style="width:${(el * 100).toFixed(1)}%"></i></div><div class="rl-f">counter resets in ${((v.start + win - n) / 1000).toFixed(1)} s, all at once. Burst just before and just after the line and both windows say yes.</div>`;
      } else if (sel === 'log') {
        const v = L.log.view(k, n);
        h = `<div class="rl-chips">${v.map(t => `<span style="opacity:${(0.35 + 0.65 * (1 - (n - t) / win)).toFixed(2)}">−${((n - t) / 1000).toFixed(1)}s</span>`).join('')}${Array.from({ length: Math.max(0, limit - v.length) }, () => '<span class="e">free</span>').join('')}</div><div class="rl-f">${v.length} of ${limit} slots used. Each timestamp leaves the log ${win / 1000} s after it arrived${v.length ? `; the next one leaves in ${((v[0] + win - n) / 1000).toFixed(1)} s` : ''}.</div>`;
      } else if (sel === 'ctr') {
        const v = L.ctr.view(k, n);
        h = `<div class="rl-f">previous window: <b>${v.prev}</b> requests<br>still overlapping: <b>${(v.w * 100).toFixed(0)}%</b><br>current window: <b>${v.curr}</b></div><div class="rl-big" style="font-size:24px;margin-top:6px">${v.prev} × ${v.w.toFixed(2)} + ${v.curr} = ${v.est.toFixed(2)}</div><div class="rl-bar"><i style="width:${Math.min(100, v.est / limit * 100).toFixed(1)}%"></i></div><div class="rl-f">allowed while estimate + 1 ≤ ${limit}</div>`;
      } else {
        const tk = sel === 'tok', lv = tk ? L.tok.level(k, n) : L.leak.level(k, n);
        const cells = Array.from({ length: limit }, (_, i) => { const f = Math.max(0, Math.min(1, lv - i)); return `<g transform="translate(${18 + (i % 5) * 26},${tk ? 100 - Math.floor(i / 5) * 26 : 0})">${tk ? `<circle cx="11" cy="0" r="10" fill="none" stroke="var(--line)" stroke-width="2"/><circle cx="11" cy="0" r="${(10 * Math.sqrt(f)).toFixed(1)}" fill="var(--acc)"/>` : ''}</g>`; }).join('');
        const H = 92, lvH = lv / limit * H;
        h = `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 160 120" width="160" height="120" aria-hidden="true"><path d="M8 8v104h144V8" fill="none" stroke="var(--mute)" stroke-width="3"/>${tk ? cells : `<rect x="10" y="${110 - lvH}" width="140" height="${lvH}" fill="var(--acc)" opacity=".75"/><circle cx="80" cy="${118}" r="3" fill="var(--acc)"/>`}</svg><div class="rl-f">${tk ? `<b>${lv.toFixed(2)}</b> of ${limit} tokens<br>+${rate().toFixed(2)} tokens a second<br>a request needs 1 token` : `level <b>${lv.toFixed(2)}</b> of ${limit}<br>drains ${rate().toFixed(2)} a second<br>a request adds 1 unless it overflows`}</div></div>`;
      }
      q('#rl-dv').innerHTML = h;
    }
    function frame() {
      const n = now(), span = SPAN();
      reqs = reqs.filter(r => r.t > n - span - 500);
      ALG.forEach(a => {
        const ln = q(`[data-ln="${a.id}"]`);
        const sv = ln.querySelector('svg'), W = Math.max(200, Math.round(sv.clientWidth || 600));
        if (sv._w !== W) { sv.setAttribute('viewBox', `0 0 ${W} 52`); sv._w = W; }
        sv.innerHTML = laneSVG(a, n, W);
        ln.querySelector('.rl-st').innerHTML = laneStatus(a, n);
      });
      q('#rl-ax').innerHTML = `<span>−${(span / 1000).toFixed(0)} s</span><span>now</span>`;
      detail(n);
      if (last) {
        const d = last.d;
        q('#rl-res').innerHTML = d.ok ? `<span class="s2">HTTP/1.1 200 OK</span>\nX-RateLimit-Limit: ${limit}\nX-RateLimit-Remaining: ${d.rem}\n<span style="color:#7c8a99">${last.k} → ${last.route} via ${ALG.find(a => a.id === sel).n.toLowerCase()}</span>` : `<span class="s4">HTTP/1.1 429 Too Many Requests</span>\nRetry-After: ${Math.ceil(d.ra / 1000)}\nX-RateLimit-Remaining: 0\n<span style="color:#7c8a99">retry in ${d.ra} ms</span>`;
      }
      if (stream) { streamAcc += stream * 0.08; while (streamAcc >= 1) { streamAcc -= 1; send(client); } }
    }

    host.addEventListener('click', e => {
      const al = e.target.closest('[data-alg]');
      if (al) {
        sel = al.dataset.alg;
        host.querySelectorAll('[data-ln]').forEach(l => { l.classList.toggle('on', l.dataset.ln === sel); l.querySelector('.rl-nm').setAttribute('aria-pressed', l.dataset.ln === sel); });
        if (last) last.d = reqs.length ? reqs[reqs.length - 1].res[sel] : last.d;
        T.call('RateLimiterService', 'addRule("/api", rule)', `inspecting ${ALG.find(a => a.id === sel).cls}`, 'st');
        return;
      }
      const cl = e.target.closest('[data-cl]');
      if (cl) { client = cl.dataset.cl; host.querySelectorAll('[data-cl]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cl === client)); T.call('RateLimiterService', `client = "${client}"`, 'each client key has its own counters', 'st'); return; }
      const sm = e.target.closest('[data-sm]');
      if (sm) { stream = +sm.dataset.sm; host.querySelectorAll('[data-sm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sm === sm.dataset.sm)); return; }
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.dataset.x === 'one') send();
      if (x.dataset.x === 'burst') for (let i = 0; i < 8; i++) T.later(i * 70, () => send());
      if (x.dataset.x === 'edge') {
        const n = now(), b = Math.ceil((n + 700) / win) * win, before = Math.max(n + 50, b - 300);
        const k = client, start = reqs.length;
        for (let i = 0; i < limit; i++) T.later(before - n + i * 40, () => send(k));
        for (let i = 0; i < limit; i++) T.later(b - n + 40 + i * 40, () => send(k));
        T.toast(`${limit} requests just before the window line, ${limit} just after`);
        T.later(b - n + 40 + limit * 40 + 150, () => {
          const got = reqs.slice(start).filter(r => r.k === k);
          const sum = id => got.filter(r => r.res[id].ok).length;
          T.toast(`${2 * limit} requests in ${((b + limit * 40 - before) / 1000).toFixed(2)} s · fixed window let ${sum('fixed')} through, sliding log ${sum('log')}`, sum('fixed') > limit);
        });
      }
    });
    host.addEventListener('input', e => {
      if (e.target.id === 'rl-lim' || e.target.id === 'rl-win') {
        limit = +q('#rl-lim').value; win = +q('#rl-win').value * 1000;
        q('#rl-limv').textContent = limit; q('#rl-winv').textContent = win / 1000 + ' s';
        build();
        T.call('LimiterFactory', `create({ALL, ${limit}, ${win}})`, `five limiters rebuilt: ${limit} per ${win / 1000} s, buckets refill ${rate().toFixed(2)}/s`, 'st');
      }
    });

    build();
    T.call('LimiterFactory', `create({ALL, ${limit}, ${win}})`, 'one limiter per algorithm, all on /api', 'st');
    T.every(80, frame);
    // open mid-use: a short burst so every lane has something to show
    for (let i = 0; i < 7; i++) T.later(200 + i * 90, () => send('alice'));
    T.later(1400, () => send('bob'));
  }
});
}
