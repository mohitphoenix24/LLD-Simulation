{
LLD.register({
  id: 'notification-system', code: 'notification', name: 'Notification System', accent: '#7b3fe4', accentInk: '#ffffff',
  short: 'Email, SMS and push with preferences, rate limits, priorities and retries.',
  tagline: 'A message passes three gates (does the user want it, is it quiet hours, are we sending too much), waits in a priority queue so OTPs jump ahead of promotions, then goes out through pluggable channels that retry with backoff when a provider fails.',
  concepts: ['Factory', 'Strategy', 'Priority queue', 'Token bucket', 'Retry + backoff', 'Dead letters'],
  art: `<svg viewBox="0 0 240 150"><rect width="240" height="150" rx="14" fill="#1d0d3d"/>
    <rect x="150" y="14" width="70" height="124" rx="12" fill="#0b0618" stroke="#b79cff" stroke-width="2"/><rect x="176" y="20" width="18" height="4" rx="2" fill="#b79cff"/>
    <rect x="156" y="34" width="58" height="22" rx="6" fill="#7b3fe4"/><rect x="156" y="62" width="58" height="22" rx="6" fill="#3a2470"/><rect x="156" y="90" width="58" height="22" rx="6" fill="#3a2470"/>
    <rect x="161" y="40" width="30" height="4" rx="2" fill="#fff"/><rect x="161" y="47" width="44" height="3" rx="1.5" fill="#d9caff"/>
    ${[0, 1, 2].map(i => `<rect x="${20 + i * 36}" y="${50 + i * 0}" width="28" height="40" rx="5" fill="${['#ff5a7a', '#ffc928', '#7fe0cf'][i]}"/>`).join('')}
    <path d="M128 70h16" stroke="#b79cff" stroke-width="4" stroke-linecap="round"/><path d="M138 62l8 8-8 8" fill="none" stroke="#b79cff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="200" cy="34" r="8" fill="#ff5a7a"/><text x="200" y="38" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="sans-serif">3</text></svg>`,
  req: {
    lead: 'Other services (auth, orders, marketing) ask this one to tell a user something. It picks the channels the user wants, respects quiet hours and rate limits, sends the urgent things first, and retries when a provider fails.',
    fn: ['Send through email, SMS and push; more channels later', 'Render messages from templates with parameters', 'Per user and category, send only on the channels the user opted into', 'Hold back non-critical messages during quiet hours', 'Limit how many non-critical messages a user gets in a burst', 'Send CRITICAL (OTP, security) before NORMAL before LOW', 'Retry failed sends with backoff; park permanent failures'],
    nfn: ['An OTP must never wait behind a marketing blast', 'A flaky SMS provider must not lose messages or block other channels', 'Adding WhatsApp must not change the service'],
    ent: ['<b>Notification</b> and its per-channel <b>Delivery</b>', '<b>TemplateEngine</b>', '<b>UserPreferences</b>', '<b>TokenBucket</b> per user', '<b>ChannelSender</b>: Email, SMS, Push, made by <b>SenderFactory</b>', '<b>RetryPolicy</b>', '<b>NotificationService</b>'],
    flow: ['notify', 'preferences', 'quiet hours', 'rate limit', 'priority queue', 'render + send', 'fail → retry later', '3 fails → dead letter']
  },
  classes: [
    { n: 'Notification', k: 'struct', x: 20, y: 20, f: ['id', 'userId', 'category', 'templateId', 'params', 'priority'], step: 'model', r: 'What a producer asks for: who, which kind, which template with which values, and how urgent.' },
    { n: 'Delivery', k: 'struct', x: 20, y: 290, f: ['n: Notification', 'channel', 'attempt', 'seq', 'dueMin'], step: 'model', r: 'One notification on one channel. Each retries on its own, so a failing SMS does not resend the email.' },
    { n: 'NotificationService', x: 320, y: 20, f: ['ready: priority_queue', 'delayed', 'deadLetters', 'senders', 'buckets'], m: ['notify(n, now, hour)', 'tick(now)'], step: 'service', r: 'notify() runs the three gates and queues one Delivery per channel. tick() promotes due retries and drains the queue in priority order.' },
    { n: 'TemplateEngine', x: 680, y: 20, f: ['templates'], m: ['add(id, text)', 'render(id, params)'], step: 'template', r: 'Fills {key} placeholders. Copy changes are data changes, not deployments.' },
    { n: 'Priority', k: 'enum', x: 960, y: 20, f: ['LOW', 'NORMAL', 'CRITICAL'], step: 'model', r: 'CRITICAL also bypasses quiet hours and the rate limit.' },
    { n: 'UserPreferences', x: 400, y: 330, f: ['optIn: category → channels', 'quietFrom, quietTo'], m: ['allow(category, channels)', 'channelsFor(category)', 'isQuiet(hour)'], step: 'preferences', r: 'Which channels a user wants per category, and when not to disturb them.' },
    { n: 'TokenBucket', x: 20, y: 520, f: ['capacity', 'perMin', 'tokens'], m: ['tryTake(now)'], step: 'ratelimit', r: 'Allows a burst up to capacity, then a steady rate. One bucket per user.' },
    { n: 'RetryPolicy', x: 230, y: 560, f: ['maxAttempts'], m: ['delayAfter(attempt)', 'canRetry(attempt)'], step: 'retry', r: 'Exponential backoff: 1, 2, 4 minutes. After the last attempt the delivery is a dead letter.' },
    { n: 'ChannelSender', k: 'interface', x: 680, y: 280, m: ['send(user, text) → bool'], step: 'channels', r: 'One method per channel. false means the provider failed and the service should retry.' },
    { n: 'SenderFactory', x: 960, y: 230, m: ['create(channel)'], step: 'channels', r: 'Maps a Channel value to a sender object, so the service never names a concrete class.' },
    { n: 'EmailSender', x: 620, y: 470, m: ['send(...)'], step: 'channels', r: 'Sends email (printed here).' },
    { n: 'SmsSender', x: 820, y: 470, f: ['failuresLeft'], m: ['send(...)'], step: 'channels', r: 'Simulates a flaky SMS gateway that times out a set number of times.' },
    { n: 'PushSender', x: 1020, y: 470, m: ['send(...)'], step: 'channels', r: 'Sends a push notification (printed here).' }
  ],
  edges: [
    ['NotificationService', 'Delivery', 'comp', 'queues'], ['Delivery', 'Notification', 'assoc'],
    ['NotificationService', 'TemplateEngine', 'assoc'], ['NotificationService', 'UserPreferences', 'assoc', 'per user'], ['NotificationService', 'TokenBucket', 'comp', 'per user'],
    ['NotificationService', 'RetryPolicy', 'comp'], ['NotificationService', 'ChannelSender', 'comp', 'per channel'], ['NotificationService', 'SenderFactory', 'dep', 'builds via'],
    ['SenderFactory', 'ChannelSender', 'dep', 'creates'],
    ['EmailSender', 'ChannelSender', 'impl'], ['SmsSender', 'ChannelSender', 'impl'], ['PushSender', 'ChannelSender', 'impl']
  ],
  patterns: [
    { name: 'Strategy', where: '<code>ChannelSender</code>: Email, SMS, Push', why: 'The service calls <code>send()</code> and checks true or false. WhatsApp or Slack is one new class.' },
    { name: 'Factory', where: '<code>SenderFactory::create(channel)</code>', why: 'Turning a Channel value into an object happens in one place. The service is wired with senders and never says <code>new SmsSender</code>.' },
    { name: 'Filter pipeline', icon: 'Chain of Responsibility', where: '<code>notify()</code>: preferences → quiet hours → rate limit', why: 'Each gate can stop the message, cheapest first. A new rule (do-not-disturb, duplicate suppression) is one more gate.' },
    { name: 'Priority queue', icon: 'Queue', where: '<code>ready</code> ordered by priority, then arrival', why: 'An OTP that arrives after 10,000 promos still goes out next. Ties keep arrival order, so equal messages stay fair.' },
    { name: 'Token bucket', icon: 'Bucket', where: '<code>TokenBucket</code> per user', why: 'Lets a short burst through, then caps the steady rate. Two numbers (capacity, refill rate) and no timers.' },
    { name: 'Retry with backoff', icon: 'Retry', where: '<code>RetryPolicy</code>, <code>delayed</code>, <code>deadLetters</code>', why: 'Waiting 1, 2, 4 minutes gives a failing provider room to recover. After the last try the delivery is parked, not lost, for a person or a job to inspect.' }
  ],
  steps: [
    { key: 'model', title: 'Notification and Delivery', body: `<p>A producer sends a <code>Notification</code>: user, category (security, orders, marketing), template id with parameters, and a priority.</p><p>The service turns it into one <code>Delivery</code> per channel. Each delivery has its own attempt counter, so if SMS fails, only SMS is retried. <code>seq</code> records arrival order to break ties in the queue.</p>` },
    { key: 'template', title: 'Templates', body: `<p>Messages are stored as text with placeholders: <code>"Your OTP is {code}"</code>. <code>render</code> replaces each <code>{key}</code> with its value.</p><div class="tip">Real systems key templates by (id, channel, locale): an SMS must be short, an email can have HTML, and both need translations.</div>` },
    { key: 'channels', title: 'Channels behind one interface', body: `<p><code>ChannelSender::send(user, text)</code> returns <b>true</b> on success and <b>false</b> when the provider fails. Email, SMS and push implement it.</p><p><code>SmsSender</code> here fails a set number of times to imitate a gateway outage. <code>SenderFactory</code> builds the right sender from a <code>Channel</code> value.</p><p>Switch the SMS gateway to <b>down</b> in the simulation and watch the retries.</p>` },
    { key: 'preferences', title: 'Gate 1 and 2: preferences and quiet hours', body: `<p>Each user opts into channels per category. Asha wants security alerts by SMS and push, order updates by email and push, and marketing by email only.</p><p><code>isQuiet(hour)</code> covers 22:00 to 07:00. The window wraps past midnight, so the test is <code>hour ≥ 22 <b>or</b> hour &lt; 7</code>, not <i>and</i>.</p><p>CRITICAL messages skip quiet hours: an OTP at midnight is something the user asked for.</p>` },
    { key: 'ratelimit', title: 'Gate 3: the token bucket', body: `<p>The bucket holds up to 3 tokens and gains 0.5 a minute. Each non-critical notification spends one.</p><ul><li>A burst of 3 goes straight through.</li><li>The 4th is refused until a token grows back.</li></ul><p>Refill is computed on demand from the time since the last call, so no background timer is needed.</p>` },
    { key: 'retry', title: 'Retry with exponential backoff', body: `<p>After attempt <i>k</i> fails, wait <code>2^(k−1)</code> minutes: 1, then 2. After the 3rd failure <code>canRetry</code> is false and the delivery goes to the dead-letter list.</p><div class="tip">Add random jitter in production so thousands of retries do not all hit the recovering provider in the same second.</div>` },
    { key: 'service', title: 'The service: gates, queue, dispatch', body: `<p><b>notify()</b> runs the gates in order of cost and pushes one Delivery per channel onto <code>ready</code>, a priority queue ordered by priority, then <code>seq</code>.</p><p><b>tick(now)</b> moves due retries from <code>delayed</code> back to <code>ready</code>, then pops and sends until the queue is empty. A failure goes to <code>delayed</code> or <code>deadLetters</code>.</p>` },
    { key: 'main', title: 'Run it', body: `<p>A promo, an order update and an OTP arrive in that order; the OTP goes out first. The SMS gateway fails twice, so the OTP's SMS arrives on the third try at t = 3. At 23:00 a promo is held back but an OTP is not. Finally a burst of four promos: the bucket lets three through.</p>` }
  ],
  qa: [
    ['How does this scale to millions of messages?', 'Producers write to a durable queue (Kafka, SQS) instead of calling the service. Separate topics per priority, or per channel, with their own worker pools. Workers are stateless; preferences and buckets live in a fast store such as Redis.'],
    ['Can you guarantee exactly-once delivery?', 'No: a provider can accept a message and time out before answering. Aim for at-least-once and pass the notification id as an idempotency key to the provider, and dedupe on the device for push.'],
    ['Should quiet hours drop or delay?', 'Usually delay: put the delivery in <code>delayed</code> with <code>dueMin</code> at the end of the window, in the user\'s own time zone. Drop only time-limited content such as a flash sale that ends overnight.'],
    ['How do you rate limit across many servers?', 'Keep the bucket in Redis and update it atomically with a Lua script (read tokens and last time, refill, take, write back). Or use a fixed window counter with INCR and EXPIRE if precision matters less.'],
    ['How do you know a message was actually delivered?', 'Store a status per Delivery: QUEUED, SENT, DELIVERED, OPENED, FAILED. Providers report the later states through webhooks, which update the row by provider message id.'],
    ['The SMS provider is down for an hour. What then?', 'Fall back to a second SMS provider after N failures (a circuit breaker per provider), or to push. The retry policy and the dead-letter list keep anything that still fails for a replay job.']
  ],

  sim(host, T) {
    const CH = ['EMAIL', 'SMS', 'PUSH'], PRI = ['LOW', 'NORMAL', 'CRITICAL'], CATS = ['security', 'orders', 'marketing'];
    const SENDER = { EMAIL: 'EmailSender', SMS: 'SmsSender', PUSH: 'PushSender' };
    const TPL = { otp: 'Your OTP is {code}', ship: 'Order {order} has shipped', promo: '{pct}% off today only' };
    const prefs = { security: new Set(['SMS', 'PUSH']), orders: new Set(['EMAIL', 'PUSH']), marketing: new Set(['EMAIL']) };
    const bucket = { cap: 3, rate: 0.5, tokens: 3, last: 0 };
    let now = 0, hour = 14, seq = 0, nid = 0, smsMode = 'flaky', smsFails = 2;
    let ready = [], delayed = [], dead = [], dropped = [], inbox = [];
    const lane = { EMAIL: null, SMS: null, PUSH: null };
    const hh = h => String(h).padStart(2, '0') + ':00';
    const quiet = () => hour >= 22 || hour < 7;
    const tokensNow = () => Math.min(bucket.cap, bucket.tokens + (now - bucket.last) * bucket.rate);
    const render1 = n => Object.entries(n.params).reduce((s, [k, v]) => s.split('{' + k + '}').join(v), TPL[n.tpl]);

    host.innerHTML = `<style>
      .nt-w{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:18px}
      @media(max-width:900px){.nt-w{grid-template-columns:minmax(0,1fr)}}
      .nt-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
      .nt-pr{font:700 10.5px var(--mono);padding:2px 6px;border-radius:5px;letter-spacing:.03em}
      .nt-p2{background:#e5304e;color:#fff}.nt-p1{background:#f0b400;color:#1b1400}.nt-p0{background:var(--panel2);color:var(--mute);border:1px solid var(--line)}
      .nt-set{display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-top:12px;font-size:14px}
      .nt-set input[type=range]{width:150px;accent-color:var(--acc)}
      .nt-clk{font:600 14px var(--mono);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:5px 10px}
      .nt-qb{font:600 12px var(--mono);padding:3px 8px;border-radius:99px;background:#1d1640;color:#cbbcff}
      .nt-qb[hidden]{display:none}
      .nt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px}
      @media(max-width:560px){.nt-grid{grid-template-columns:minmax(0,1fr)}}
      .nt-c{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;transition:box-shadow .3s,border-color .3s}
      .nt-c.wide{grid-column:1/-1}
      .nt-c.fl{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 25%,transparent)}
      .nt-c.flb{border-color:var(--bad);box-shadow:0 0 0 3px color-mix(in srgb,var(--bad) 22%,transparent)}
      .nt-c h4{margin:0 0 8px;font:600 14.5px var(--disp);display:flex;align-items:center;gap:7px}
      .nt-c h4 i{font-style:normal;width:20px;height:20px;border-radius:50%;background:var(--acc);color:var(--acc-ink);display:grid;place-items:center;font-size:11.5px}
      .nt-c h4 span{margin-left:auto;font:500 12px var(--mono);color:var(--mute)}
      .nt-mx{display:grid;grid-template-columns:auto repeat(3,1fr);gap:4px;font-size:12.5px;align-items:center}
      .nt-mx b{font:600 11px var(--mono);color:var(--mute);text-align:center}
      .nt-mx button{border:1px solid var(--line);background:var(--bg);border-radius:6px;min-height:30px;font:600 13px var(--mono);color:var(--mute)}
      .nt-mx button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--acc-ink)}
      .nt-tk{display:flex;gap:8px;align-items:center;margin:4px 0 6px}
      .nt-tk i{width:30px;height:30px;border-radius:50%;border:2px dashed var(--line);position:relative;overflow:hidden;display:block}
      .nt-tk i b{position:absolute;left:0;right:0;bottom:0;background:var(--acc);transition:height .5s}
      .nt-tk i.full{border-style:solid;border-color:var(--acc)}
      .nt-small{font-size:12.5px;color:var(--mute);line-height:1.45}
      .nt-q{display:flex;gap:6px;min-height:58px;overflow-x:auto;padding-bottom:4px;align-items:flex-start}
      .nt-card{flex:0 0 auto;border-radius:8px;padding:5px 8px;font:12px/1.35 var(--mono);border:1px solid var(--line);background:var(--bg);display:grid;gap:2px;animation:ntin .35s ease-out}
      .nt-card.c2{border-left:4px solid #e5304e}.nt-card.c1{border-left:4px solid #f0b400}.nt-card.c0{border-left:4px solid var(--mute)}
      @keyframes ntin{from{opacity:0;transform:translateY(-6px)}}
      .nt-ln{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .nt-l{border:1px solid var(--line);border-radius:10px;padding:7px 9px;background:var(--bg);font-size:12.5px;display:grid;gap:4px;align-content:start}
      .nt-l header{display:flex;align-items:center;gap:6px;font:700 12.5px var(--mono)}
      .nt-l header s{width:9px;height:9px;border-radius:50%;background:var(--ok);text-decoration:none}
      .nt-l header s.dn{background:var(--bad)}.nt-l header s.fk{background:var(--warn)}
      .nt-l .res{font:12px var(--mono);min-height:1.4em}
      .nt-l .res.ok{color:var(--ok)}.nt-l .res.bad{color:var(--bad)}
      .nt-l.go{animation:ntgo .6s}
      @keyframes ntgo{30%{background:color-mix(in srgb,var(--acc) 22%,var(--bg))}}
      .nt-l select{font:12.5px var(--txt);border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink);padding:3px}
      .nt-rt{display:grid;gap:5px}
      .nt-rt div{font:12px var(--mono);display:flex;justify-content:space-between;gap:6px;border:1px dashed var(--warn);border-radius:7px;padding:4px 7px}
      .nt-dl div{font:12px var(--mono);padding:3px 0;border-bottom:1px solid var(--line)}
      .nt-ph{background:#0c0a14;border-radius:34px;padding:12px 10px 16px;box-shadow:0 10px 30px #0004,inset 0 0 0 2px #2c2640;align-self:start;position:sticky;top:110px}
      .nt-ph .nh{width:80px;height:20px;border-radius:12px;background:#000;margin:0 auto 6px}
      .nt-ph .sb{display:flex;justify-content:space-between;color:#cfc8e8;font:600 12px var(--mono);padding:0 10px 8px}
      .nt-ph .scr2{background:linear-gradient(170deg,#2c1a5e,#120c26);border-radius:22px;min-height:420px;padding:10px 8px;display:grid;gap:7px;align-content:start;overflow:hidden}
      .nt-ph .who{color:#fff;font:600 13px var(--disp);text-align:center;opacity:.8;margin:2px 0 4px}
      .nt-b{background:#ffffffe6;color:#151022;border-radius:14px;padding:7px 10px;font-size:12.5px;line-height:1.35;animation:ntdrop .45s cubic-bezier(.2,.9,.3,1.2)}
      .nt-b header{display:flex;align-items:center;gap:6px;font:700 10.5px var(--mono);color:#5c5470;margin-bottom:2px}
      .nt-b header em{font-style:normal;margin-left:auto;font-weight:500}
      .nt-b.crit{box-shadow:inset 3px 0 0 #e5304e}
      @keyframes ntdrop{from{opacity:0;transform:translateY(-18px) scale(.95)}}
      @media(max-width:900px){.nt-ph{position:static;max-width:320px;width:100%;margin:0 auto}.nt-ph .scr2{min-height:260px}}
      .nt-ph .none{color:#a99fc8;font-size:13px;text-align:center;margin-top:40px}
    </style>
    <div class="nt-w">
      <div>
        <div class="nt-bar">
          <button class="btn sm" data-p="otp"><span class="nt-pr nt-p2">CRITICAL</span>OTP</button>
          <button class="btn sm" data-p="ship"><span class="nt-pr nt-p1">NORMAL</span>Order shipped</button>
          <button class="btn sm" data-p="promo"><span class="nt-pr nt-p0">LOW</span>Promo</button>
          <button class="btn sm acc" data-p="burst">Burst: 5 promos</button>
        </div>
        <div class="nt-set">
          <span class="nt-clk" id="nt-clk">t = 0 min</span>
          <label style="display:flex;align-items:center;gap:8px">Time of day <input type="range" min="0" max="23" value="14" id="nt-hr" aria-label="Hour of day"> <b id="nt-hl" style="font-family:var(--mono)">14:00</b></label>
          <span class="nt-qb" id="nt-qb" hidden>quiet hours 22–07</span>
        </div>
        <div class="nt-grid">
          <section class="nt-c" id="nt-s1"><h4><i>1</i>Preferences<span>gate 1 + 2</span></h4><div class="nt-mx" id="nt-mx"></div><div class="nt-small" style="margin-top:6px">Tap a cell to opt in or out. Quiet hours hold back everything except CRITICAL.</div></section>
          <section class="nt-c" id="nt-s2"><h4><i>2</i>Token bucket<span>gate 3</span></h4><div class="nt-tk" id="nt-tk"></div><div class="nt-small" id="nt-tks"></div></section>
          <section class="nt-c wide" id="nt-s3"><h4><i>3</i>Priority queue<span id="nt-qn">empty</span></h4><div class="nt-q" id="nt-q"></div><div class="nt-small">Sent left to right: highest priority first, then arrival order.</div></section>
          <section class="nt-c wide" id="nt-s4"><h4><i>4</i>Channel senders</h4><div class="nt-ln" id="nt-ln"></div></section>
          <section class="nt-c" id="nt-s5"><h4><i>5</i>Retry queue</h4><div class="nt-rt" id="nt-rt"></div><div class="nt-small" style="margin-top:6px">Backoff: wait 1 min, then 2. A third failure is a dead letter.</div></section>
          <section class="nt-c" id="nt-s6"><h4>Dead letters and dropped</h4><div class="nt-dl" id="nt-dl"></div></section>
        </div>
      </div>
      <div class="nt-ph" aria-label="Asha's phone"><div class="nh"></div><div class="sb"><span id="nt-pt">14:00</span><span>asha</span></div><div class="scr2" id="nt-in"></div></div>
    </div>`;
    const q = s => host.querySelector(s);
    const flash = (id, bad) => { const el = q('#' + id); el.classList.remove('fl', 'flb'); void el.offsetWidth; el.classList.add(bad ? 'flb' : 'fl'); T.later(700, () => el.classList.remove('fl', 'flb')); };

    function renderPrefs() {
      q('#nt-mx').innerHTML = '<span></span>' + CH.map(c => `<b>${c}</b>`).join('') + CATS.map(cat => `<span>${cat}</span>` + CH.map(c => `<button data-pf="${cat}:${c}" aria-pressed="${prefs[cat].has(c)}" aria-label="${cat} by ${c}">${prefs[cat].has(c) ? '✓' : '·'}</button>`).join('')).join('');
    }
    function renderBucket() {
      const tk = tokensNow();
      q('#nt-tk').innerHTML = [0, 1, 2].map(i => { const f = Math.max(0, Math.min(1, tk - i)); return `<i class="${f >= 1 ? 'full' : ''}"><b style="height:${(f * 100).toFixed(0)}%"></b></i>`; }).join('') + `<span style="font:600 14px var(--mono)">${tk.toFixed(1)} / 3</span>`;
      q('#nt-tks').textContent = 'Each LOW or NORMAL message spends a token. Refills 0.5 per minute. CRITICAL skips the bucket.';
    }
    function renderQueue() {
      const sorted = [...ready].sort((a, b) => b.n.pri - a.n.pri || a.seq - b.seq);
      q('#nt-qn').textContent = sorted.length ? `${sorted.length} waiting` : 'empty';
      q('#nt-q').innerHTML = sorted.length ? sorted.map(d => `<div class="nt-card c${d.n.pri}"><b>${d.n.id} · ${d.ch}</b><span>${PRI[d.n.pri]}${d.attempt > 1 ? ' · try ' + d.attempt : ''}</span></div>`).join('') : '<span class="nt-small">Nothing waiting. Press a button above.</span>';
    }
    function renderLanes() {
      if (!q('#nt-sms')) q('#nt-ln').innerHTML = CH.map(c => `<div class="nt-l" data-ln="${c}"><header><s></s>${c}</header>${c === 'SMS' ? '<select id="nt-sms" aria-label="SMS gateway health"><option value="ok">healthy</option><option value="flaky" selected>flaky (fails 2×)</option><option value="down">down</option></select>' : `<span class="nt-small">${SENDER[c]}</span>`}<div class="res">idle</div></div>`).join('');
      CH.forEach(c => {
        const el = q(`[data-ln="${c}"]`), L = lane[c], r = el.querySelector('.res');
        el.querySelector('s').className = c === 'SMS' ? (smsMode === 'down' ? 'dn' : smsMode === 'flaky' && smsFails > 0 ? 'fk' : '') : '';
        r.className = 'res ' + (L ? (L.ok ? 'ok' : 'bad') : '');
        r.textContent = L ? (L.ok ? '✓ ' : '✗ ') + L.id + (L.ok ? ' sent' : ' timeout') : 'idle';
      });
    }
    function renderRetry() {
      q('#nt-rt').innerHTML = delayed.length ? delayed.map(d => `<div><span>${d.n.id}/${d.ch} try ${d.attempt}</span><span>in ${Math.max(0, d.due - now)} min</span></div>`).join('') : '<span class="nt-small">No retries pending.</span>';
      q('#nt-dl').innerHTML = (dead.map(d => `<div style="color:var(--bad)">☠ ${d.n.id}/${d.ch} after 3 tries</div>`).join('') + dropped.slice(0, 6).map(x => `<div style="color:var(--mute)">${x.id} ${x.cat}: ${x.why}</div>`).join('')) || '<span class="nt-small">Nothing yet.</span>';
    }
    function renderPhone() {
      q('#nt-pt').textContent = `${String(hour).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`;
      q('#nt-in').innerHTML = '<div class="who">Asha\'s phone</div>' + (inbox.length ? inbox.map(m => { const h = m.fresh ? '' : ' style="animation:none"'; m.fresh = false; return `<div class="nt-b${m.pri === 2 ? ' crit' : ''}"${h}><header>${{ EMAIL: '✉ EMAIL', SMS: '💬 SMS', PUSH: '🔔 PUSH' }[m.ch]}<em>${m.id} · t=${m.t}</em></header>${LLD.esc(m.text)}</div>`; }).join('') : '<div class="none">No notifications yet</div>');
    }
    function renderClock() {
      q('#nt-clk').textContent = `t = ${now} min`;
      q('#nt-hl').textContent = hh(hour);
      q('#nt-qb').hidden = !quiet();
    }
    const renderAll = () => { renderBucket(); renderQueue(); renderLanes(); renderRetry(); renderPhone(); renderClock(); };

    function drop(n, why) { dropped.unshift({ id: n.id, cat: n.cat, why }); T.toast(`${n.id} dropped: ${why}`, true); renderAll(); }
    function notify(kind) {
      const k = nid + 1;
      const spec = kind === 'otp' ? { cat: 'security', tpl: 'otp', params: { code: String(1000 + (k * 7919) % 9000) }, pri: 2 }
        : kind === 'ship' ? { cat: 'orders', tpl: 'ship', params: { order: '#' + (4410 + k) }, pri: 1 }
          : { cat: 'marketing', tpl: 'promo', params: { pct: String(10 + 5 * (k % 9)) }, pri: 0 };
      const n = { ...spec, id: 'N' + (++nid) };
      T.call('NotificationService', `notify(${n.id}, "${n.cat}", ${PRI[n.pri]})`, `t=${now}, ${hh(hour)}`);
      const chs = CH.filter(c => prefs[n.cat].has(c));
      T.call('UserPreferences', `channelsFor("${n.cat}")`, chs.length ? '{' + chs.join(', ') + '}' : 'empty: opted out', chs.length ? '' : 'bad');
      if (!chs.length) { flash('nt-s1', true); return drop(n, 'opted out'); }
      const crit = n.pri === 2;
      T.call('UserPreferences', `isQuiet(${hour})`, quiet() ? (crit ? 'true, but CRITICAL bypasses' : 'true: hold back') : 'false', quiet() && !crit ? 'bad' : '');
      if (quiet() && !crit) { flash('nt-s1', true); return drop(n, 'quiet hours'); }
      flash('nt-s1');
      if (!crit) {
        bucket.tokens = tokensNow(); bucket.last = now;
        const ok = bucket.tokens >= 1;
        if (ok) bucket.tokens -= 1;
        T.call('TokenBucket', `tryTake(${now})`, ok ? `ok, ${bucket.tokens.toFixed(1)} tokens left` : `only ${bucket.tokens.toFixed(1)} tokens: refused`, ok ? '' : 'bad');
        flash('nt-s2', !ok);
        if (!ok) return drop(n, 'rate limited');
      } else T.call('TokenBucket', '(skipped)', 'CRITICAL is never rate limited');
      chs.forEach(c => ready.push({ n, ch: c, attempt: 1, seq: seq++ }));
      T.call('Delivery', `× ${chs.length} → ready`, chs.map(c => `${n.id}/${c}`).join(', ') + ` at ${PRI[n.pri]}`, 'st');
      flash('nt-s3');
      renderAll();
    }
    function dispatch() {
      if (!ready.length) return;
      ready.sort((a, b) => b.n.pri - a.n.pri || a.seq - b.seq);
      const d = ready.shift();
      const text = render1(d.n);
      T.call('TemplateEngine', `render("${d.n.tpl}", ${JSON.stringify(d.n.params)})`, text);
      let ok = true;
      if (d.ch === 'SMS') { if (smsMode === 'down') ok = false; else if (smsMode === 'flaky' && smsFails > 0) { smsFails--; ok = false; } }
      T.call(SENDER[d.ch], `send("asha", …)`, ok ? 'delivered' : 'gateway timeout', ok ? 'ok' : 'bad');
      lane[d.ch] = { id: d.n.id, ok };
      if (ok) { inbox.unshift({ ch: d.ch, text, pri: d.n.pri, id: d.n.id, t: now, fresh: true }); inbox = inbox.slice(0, 8); }
      else if (d.attempt < 3) {
        const wait = 1 << (d.attempt - 1);
        d.due = now + wait;
        T.call('RetryPolicy', `delayAfter(${d.attempt})`, `${wait} min: try ${d.attempt + 1} at t=${d.due}`, 'st');
        d.attempt++; delayed.push(d); flash('nt-s5', true);
      } else {
        T.call('RetryPolicy', `canRetry(${d.attempt})`, 'false: dead letter', 'bad');
        dead.unshift(d); flash('nt-s6', true); T.toast(`${d.n.id}/${d.ch} moved to dead letters`, true);
      }
      renderAll();
      const ln = q(`[data-ln="${d.ch}"]`); ln.classList.remove('go'); void ln.offsetWidth; ln.classList.add('go');
    }
    function tick() {
      now++;
      const due = delayed.filter(d => d.due <= now);
      if (due.length) {
        delayed = delayed.filter(d => d.due > now);
        ready.push(...due);
        T.call('NotificationService', `tick(${now})`, due.map(d => `${d.n.id}/${d.ch}`).join(', ') + ' due again → ready', 'st');
        flash('nt-s3');
      }
      renderAll();
    }

    host.addEventListener('click', e => {
      const p = e.target.closest('[data-p]');
      if (p) { if (p.dataset.p === 'burst') { for (let i = 0; i < 5; i++) notify('promo'); } else notify(p.dataset.p); return; }
      const f = e.target.closest('[data-pf]');
      if (f) {
        const [cat, c] = f.dataset.pf.split(':');
        prefs[cat].has(c) ? prefs[cat].delete(c) : prefs[cat].add(c);
        T.call('UserPreferences', `allow("${cat}", {${CH.filter(x => prefs[cat].has(x)).join(', ')}})`, 'preferences updated', 'st');
        renderPrefs();
      }
    });
    host.addEventListener('change', e => {
      if (e.target.id === 'nt-sms') {
        smsMode = e.target.value; smsFails = smsMode === 'flaky' ? 2 : 0;
        T.call('SmsSender', 'gateway', smsMode === 'ok' ? 'healthy' : smsMode === 'flaky' ? 'will fail the next 2 sends' : 'every send fails', smsMode === 'ok' ? 'ok' : 'bad');
        renderLanes();
      }
    });
    host.addEventListener('input', e => {
      if (e.target.id === 'nt-hr') { const was = quiet(); hour = +e.target.value; renderClock(); renderPhone(); if (was !== quiet()) T.call('UserPreferences', `isQuiet(${hour})`, quiet() ? 'quiet hours begin' : 'quiet hours over', 'st'); }
    });

    renderPrefs(); renderAll();
    T.call('SenderFactory', 'create(EMAIL | SMS | PUSH)', 'three senders wired into the service', 'st');
    notify('promo'); notify('ship'); notify('otp');
    T.every(750, dispatch);
    T.every(1500, tick);
  }
});
}
