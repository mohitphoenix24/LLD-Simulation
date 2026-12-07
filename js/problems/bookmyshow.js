{
LLD.register({
  id: 'bookmyshow', code: 'bookmyshow', name: 'BookMyShow', accent: '#c8102e', accentInk: '#ffffff',
  short: 'Movie seat booking where two people never get the same seat.',
  tagline: 'Thousands of people open the same show at once. Temporary seat locks with a timeout let one person pay while everyone else sees the seat as taken, and release it if they walk away.',
  concepts: ['Concurrency', 'Seat locks + TTL', 'All-or-nothing', 'Strategy', 'Two-phase booking'],
  art: `<svg viewBox="0 0 240 150"><rect x="0" y="0" width="240" height="150" rx="14" fill="#2a0710"/><path d="M40 22q80-16 160 0" stroke="#ffe7c2" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${[0, 1, 2, 3, 4].map(r => Array.from({ length: 10 }, (_, c) => { const x = 36 + c * 17 + (c > 4 ? 8 : 0), y = 44 + r * 19; const col = (r === 2 && (c === 4 || c === 5)) ? '#ffc928' : ((r * 7 + c * 3) % 5 === 0) ? '#5a2030' : r > 3 ? '#e85a71' : '#f4f1ea'; return `<rect x="${x}" y="${y}" width="13" height="12" rx="3" fill="${col}"/>`; }).join('')).join('')}</svg>`,
  req: {
    lead: 'Users pick a city, a movie and a show, choose seats on a live seat map and pay. The same seat must never be sold twice, even when many users click it at the same instant.',
    fn: ['Browse movies and shows by city and theatre', 'See a live seat map with prices by category', 'Hold the chosen seats for a few minutes while paying', 'Holds are all or nothing: if one seat is taken, none are held', 'Confirm on successful payment; release on failure or timeout', 'Show held seats as unavailable to everyone else'],
    nfn: ['No double booking under concurrent requests', 'A user who walks away must not block seats forever', 'Swap the lock store (memory → Redis) and the payment gateway without touching BookingService'],
    ent: ['<b>Movie</b>, <b>Theatre</b>, <b>Screen</b>, <b>Seat</b>', '<b>Show</b>: movie + screen + time + sold seats', '<b>SeatLockProvider</b> with TTL', '<b>Booking</b> with a status', '<b>PaymentGateway</b>, <b>BookingService</b>'],
    flow: ['pick seats', 'createBooking', 'lockSeats (TTL)', 'Booking PENDING', 'pay', 'validate locks', 'mark sold', 'CONFIRMED']
  },
  classes: [
    { n: 'SeatLockProvider', k: 'interface', x: 20, y: 20, m: ['lockSeats(show, seats, user)', 'validate(show, seat, user)', 'unlock(show, seats, user)'], step: 'lock', r: 'Temporary holds on seats. An interface, so a single-server map today can become Redis SET NX PX tomorrow.' },
    { n: 'InMemorySeatLockProvider', x: 20, y: 185, f: ['locks: (show,seat)→lock', 'ttl', 'mtx'], step: 'lock', r: 'A map from (show, seat) to (user, expiresAt), guarded by one mutex. A lock past its expiry counts as free.' },
    { n: 'PaymentGateway', k: 'interface', x: 20, y: 350, m: ['pay(user, amount)'], step: 'payment', r: 'Charges the user. UPI, card or wallet are implementations.' },
    { n: 'UpiGateway', x: 20, y: 460, m: ['pay(user, amount)'], step: 'payment', r: 'A UPI implementation (simulated).' },
    { n: 'BookingService', x: 390, y: 20, f: ['shows', 'locks', 'payments', 'bookings'], m: ['createBooking(show, user, seats)', 'confirm(bookingId, now)'], step: 'service', r: 'The two-phase flow. Phase 1 holds the seats and creates a PENDING booking. Phase 2 re-checks the holds, charges, and marks the seats sold.' },
    { n: 'Booking', x: 740, y: 20, f: ['id', 'showId', 'user', 'seats', 'amount', 'status'], step: 'booking', r: 'One attempt to buy seats. Moves from PENDING to CONFIRMED, EXPIRED or FAILED.' },
    { n: 'BookingStatus', k: 'enum', x: 1000, y: 20, f: ['PENDING', 'CONFIRMED', 'EXPIRED', 'FAILED'], step: 'booking', r: 'Where a booking stands.' },
    { n: 'Show', x: 390, y: 270, f: ['movie', 'screen', 'startTime', 'booked: set'], m: ['priceOf(seat)'], step: 'show', r: 'One screening. Holds the set of seats sold for good; held seats live in the lock provider, not here.' },
    { n: 'Movie', k: 'struct', x: 390, y: 470, f: ['id', 'title', 'minutes'], step: 'entities', r: 'Title and runtime.' },
    { n: 'Screen', x: 740, y: 260, f: ['id', 'seats'], step: 'entities', r: 'An auditorium and its seat layout.' },
    { n: 'Seat', k: 'struct', x: 740, y: 410, f: ['id', 'category', 'price'], step: 'entities', r: 'A seat with its category and price.' },
    { n: 'Theatre', x: 1000, y: 260, f: ['name', 'city', 'screens'], step: 'entities', r: 'A cinema in a city with several screens.' }
  ],
  edges: [
    ['InMemorySeatLockProvider', 'SeatLockProvider', 'impl'], ['UpiGateway', 'PaymentGateway', 'impl'], ['BookingService', 'SeatLockProvider', 'assoc'], ['BookingService', 'PaymentGateway', 'assoc'],
    ['BookingService', 'Booking', 'comp', '*'], ['Booking', 'BookingStatus', 'assoc'], ['BookingService', 'Show', 'assoc'], ['Show', 'Movie', 'assoc'], ['Show', 'Screen', 'assoc'], ['Screen', 'Seat', 'comp', '*'], ['Theatre', 'Screen', 'comp', '*']
  ],
  patterns: [
    { name: 'Lock with timeout', icon: 'Lock', where: '<code>SeatLockProvider</code>', why: 'A plain lock would block a seat forever if the user closes the tab. Each hold carries an expiry; once passed, the seat is free again without any cleanup job.' },
    { name: 'Strategy', where: '<code>SeatLockProvider</code>, <code>PaymentGateway</code>', why: 'The service depends on interfaces. Move locks to Redis or add a card gateway without editing the booking flow.' },
    { name: 'Facade', where: '<code>BookingService</code>', why: 'Clients call two methods. Locks, prices, payments and statuses stay behind them.' }
  ],
  steps: [
    { key: 'entities', title: 'The static world', body: `<p>Movies, theatres, screens and seats change rarely. Model them as plain data. Each seat has a category (Silver, Gold, Recliner) and a price.</p>` },
    { key: 'show', title: 'A show and its sold seats', body: `<p>A <code>Show</code> is one movie on one screen at one time. It keeps only the <b>permanently sold</b> seats. Temporary holds are kept elsewhere because they expire.</p>` },
    { key: 'lock', title: 'Seat locks with a timeout', body: `<p>The lock table maps <code>(show, seat)</code> to <code>(user, expiresAt)</code>.</p><ul><li><b>lockSeats</b> takes the mutex, checks <i>every</i> seat first, and only then writes them all: <b>all or nothing</b>. Holding half a group is useless and blocks others.</li><li>A lock whose time has passed counts as free: expiry needs no background job.</li><li><b>validate</b> checks the lock still belongs to this user and has not expired.</li></ul><p>Press <b>Race!</b> in the simulation: both users ask for overlapping seats at the same moment and the mutex lets exactly one win.</p>` },
    { key: 'booking', title: 'The booking record', body: `<p>A booking starts PENDING when the seats are held, and ends CONFIRMED, EXPIRED (paid too late) or FAILED (payment declined).</p>` },
    { key: 'payment', title: 'Payment as a strategy', body: `<p>The service only needs <code>pay(user, amount)</code>. Real gateways are asynchronous with callbacks; the interface hides that too.</p>` },
    { key: 'service', title: 'Two-phase booking', body: `<p><b>Phase 1, createBooking:</b> reject seats already sold, then ask the lock provider for all seats at once. On success, create a PENDING booking with the total price.</p><p><b>Phase 2, confirm:</b> re-validate every lock (the user may have taken too long), charge, add the seats to <code>show.booked</code>, release the locks and mark CONFIRMED.</p><div class="tip">Try it: hold seats as Alice, press <b>Skip 2 min</b> twice, then pay. Her hold has expired, so the booking becomes EXPIRED and the seats are free.</div>` },
    { key: 'main', title: 'Run it', body: `<p>Alice holds B1 and B2. Bob's request for B2 and B3 fails as a whole. After Alice's hold expires Bob gets them and pays; Alice's late payment is refused. Finally 8 threads race for one recliner and exactly one wins.</p>` }
  ],
  qa: [
    ['How does this work across many servers?', 'Move the lock table to Redis: <code>SET lock:show:seat user NX PX 300000</code> per seat (or a Lua script for the whole group, to keep all-or-nothing). The database keeps a unique constraint on (show_id, seat_id) in the tickets table as the final guard.'],
    ['Optimistic or pessimistic locking?', 'Seat holds are pessimistic: they reserve before payment, which suits a slow user step. At confirm time the database insert is optimistic: if the unique constraint fails, refund and tell the user.'],
    ['What if payment succeeds just after the lock expires?', 'confirm() re-validates the locks before charging. If the gateway is asynchronous and the success callback arrives late, check again; if the seats are gone, refund automatically.'],
    ['How do you show live seat maps to thousands of viewers?', 'Push seat changes over WebSockets or server-sent events per show, and serve the initial map from a cache. Clients never poll the lock table directly.'],
    ['How long should a hold last?', 'Long enough to pay (5 to 10 minutes), short enough that abandoned carts do not hide inventory. Show a visible countdown so users hurry.']
  ],

  sim(host, T) {
    const TTL = 90;   // seconds a hold lasts in this simulation
    const ROWS = 'ABCDEFGH'.split(''), PER = 12;
    const cat = r => r >= 'G' ? ['Recliner', 450] : r >= 'D' ? ['Gold', 250] : ['Silver', 150];
    const shows = [['s1', 'Interstellar', '18:30', 'PVR Forum, Audi 1'], ['s2', 'Interstellar', '21:45', 'PVR Forum, Audi 1'], ['s3', 'The Lunchbox', '19:15', 'INOX Mantri, Audi 3']]
      .map(([id, movie, time, where]) => ({ id, movie, time, where, booked: new Set(), locks: new Map() }));
    const users = { alice: { name: 'Alice', c: '#e4407b', pick: new Set(), booking: null }, bob: { name: 'Bob', c: '#2b7de9', pick: new Set(), booking: null } };
    let show = shows[0], me = 'alice', now = 0, nextB = 1;
    // pre-sold seats
    ['A5', 'A6', 'B6', 'B7', 'C1', 'C2', 'D6', 'D7', 'E3', 'H5', 'H6'].forEach(s => shows[0].booked.add(s));
    host.innerHTML = `<style>
      .bm-top{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
      .sh{border:2px solid var(--line);background:var(--card);border-radius:12px;padding:8px 12px;text-align:left;min-height:44px}
      .sh[aria-pressed=true]{border-color:var(--acc)}
      .sh b{display:block;font:600 15px var(--disp)}
      .sh small{color:var(--mute);font-size:13px}
      .bmw{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:16px}
      @media(max-width:820px){.bmw{grid-template-columns:minmax(0,1fr)}}
      .hall{background:#1d0a10;border-radius:16px;padding:16px 10px 12px;overflow-x:auto}
      .scrn{height:26px;margin:0 8% 18px;border-top:5px solid #ffe7c2;border-radius:50% 50% 0 0/100% 100% 0 0;text-align:center;color:#ffe7c2;font:13px var(--txt);padding-top:6px;opacity:.9}
      .rw{display:flex;align-items:center;justify-content:center;gap:5px;margin-bottom:5px;min-width:470px}
      .rw .rl{width:18px;color:#d9b9a0;font:600 12px var(--mono)}
      .rw .gap{width:16px}
      .st{width:28px;height:26px;border-radius:7px 7px 4px 4px;border:0;background:#f4f1ea;color:#3a1a22;font:600 11px var(--mono);padding:0;position:relative}
      .st.Gold{background:#ffe7c2}.st.Recliner{background:#ffc2cf;width:32px}
      .st.sold{background:#4a2530;color:#7d5560;cursor:not-allowed}
      .st.mine{background:var(--uc);color:#fff}
      .st.held{background:repeating-linear-gradient(45deg,#ffc928,#ffc928 4px,#e0a800 4px,#e0a800 8px);color:#3a2a00}
      .st.held.own{outline:3px solid var(--uc);outline-offset:-3px}
      .st.flash{animation:shake .4s}
      @keyframes shake{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
      .cats{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;color:#ead7c6;font-size:13px;margin-top:10px}
      .cats span::before{content:"";display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:var(--k)}
      .us{display:grid;gap:10px;align-content:start}
      .uc{border:2px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--card);cursor:pointer}
      .uc.on{border-color:var(--uc)}
      .uc h4{margin:0 0 4px;font:600 15px var(--disp);display:flex;align-items:center;gap:8px}
      .uc h4::before{content:"";width:12px;height:12px;border-radius:50%;background:var(--uc)}
      .uc .s{font:13px var(--mono);color:var(--mute);min-height:1.4em;overflow-wrap:anywhere}
      .uc .ttl{height:6px;background:var(--panel2);border-radius:3px;margin:6px 0;overflow:hidden}
      .uc .ttl i{display:block;height:100%;background:var(--uc);transition:width 1s linear}
      .uc .b2{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
      .lt{font:12.5px var(--mono);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px;max-height:150px;overflow:auto}
      .lt div{display:flex;justify-content:space-between;gap:6px}
    </style>
    <div class="bm-top" id="bm-s"></div>
    <div class="bmw">
      <div><div class="hall"><div class="scrn">screen this way</div><div id="bm-m"></div>
        <div class="cats"><span style="--k:#f4f1ea">Silver ₹150</span><span style="--k:#ffe7c2">Gold ₹250</span><span style="--k:#ffc2cf">Recliner ₹450</span><span style="--k:#ffc928">Held</span><span style="--k:#4a2530">Sold</span></div></div>
        <div class="ctl" style="margin-top:12px"><button class="btn acc" data-x="race">Race! both hold F5–F7 at once</button><button class="btn" data-x="skip">Skip 1 min</button><span class="kpi" style="padding:6px 12px"><small>Clock</small><b id="bm-c">0:00</b></span></div>
      </div>
      <div class="us"><div id="bm-u" class="us"></div><div><b style="font-size:14px">Lock table (in memory)</b><div class="lt" id="bm-l"></div></div></div>
    </div>
    <p class="hint">Choose who is clicking (Alice or Bob), tap seats, then Hold. Switch user and try the same seats. Holds last ${TTL} seconds.</p>`;
    const q = s => host.querySelector(s);
    const mm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const lockOf = (sh, seat) => { const l = sh.locks.get(seat); return l && l.exp > now ? l : null; };
    const price = seat => cat(seat[0])[1];

    function render() {
      q('#bm-s').innerHTML = shows.map(s => `<button class="sh" data-show="${s.id}" aria-pressed="${s === show}"><b>${s.movie} · ${s.time}</b><small>${s.where}</small></button>`).join('');
      q('#bm-m').innerHTML = ROWS.slice().reverse().map(r => `<div class="rw"><span class="rl">${r}</span>${Array.from({ length: PER }, (_, i) => {
        const id = r + (i + 1), l = lockOf(show, id), sold = show.booked.has(id);
        const pickedBy = Object.entries(users).find(([, u]) => u.pick.has(id) && u.showId === show.id);
        let cls = cat(r)[0], style = '';
        if (sold) cls += ' sold'; else if (l) { cls += ' held' + (l.user === me ? ' own' : ''); style = `--uc:${users[l.user].c}`; } else if (pickedBy) { cls += ' mine'; style = `--uc:${pickedBy[1].c}`; }
        return `${i === 4 || i === 8 ? '<span class="gap"></span>' : ''}<button class="st ${cls}" data-seat="${id}" style="${style}" aria-label="${id} ${sold ? 'sold' : l ? 'held by ' + users[l.user].name : 'available'}" title="${id} · ${cat(r)[0]} ₹${cat(r)[1]}${l ? ' · held by ' + users[l.user].name + ' for ' + (l.exp - now) + 's' : ''}">${i + 1}</button>`;
      }).join('')}</div>`).join('');
      q('#bm-u').innerHTML = Object.entries(users).map(([k, u]) => {
        const b = u.booking, left = b && b.status === 'PENDING' ? Math.max(0, b.exp - now) : 0;
        const picks = u.showId === show.id ? [...u.pick] : [];
        return `<div class="uc ${k === me ? 'on' : ''}" data-u="${k}" style="--uc:${u.c}"><h4>${u.name}${k === me ? ' <small style="font-weight:400;color:var(--mute)">(clicking)</small>' : ''}</h4>
          <div class="s">${b ? `${b.id} ${b.status}: ${b.seats.join(', ')} · ₹${b.amount}` : picks.length ? `selected ${picks.join(', ')} · ₹${picks.reduce((a, s) => a + price(s), 0)}` : 'no seats selected'}</div>
          ${b && b.status === 'PENDING' ? `<div class="ttl"><i style="width:${left / TTL * 100}%"></i></div><div class="s">hold expires in ${left}s</div>` : ''}
          <div class="b2">${b && b.status === 'PENDING' ? `<button class="btn sm acc" data-pay="${k}">Pay ₹${b.amount}</button><button class="btn sm" data-drop="${k}">Cancel</button>` : `<button class="btn sm acc" data-hold="${k}" ${picks.length ? '' : 'disabled'}>Hold ${picks.length || ''} seat${picks.length === 1 ? '' : 's'}</button>${b ? `<button class="btn sm" data-clr="${k}">New booking</button>` : ''}`}</div></div>`;
      }).join('');
      const rowsL = [...show.locks.entries()].map(([s, l]) => `<div><span>(${show.id}, ${s})</span><span style="color:${l.exp > now ? users[l.user].c : 'var(--mute)'}">${users[l.user].name} ${l.exp > now ? (l.exp - now) + 's' : 'expired'}</span></div>`);
      q('#bm-l').innerHTML = rowsL.length ? rowsL.join('') : '<span style="color:var(--mute)">empty</span>';
      q('#bm-c').textContent = mm(now);
    }

    function hold(k) {
      const u = users[k], seats = [...u.pick].sort();
      T.call('BookingService', `createBooking("${show.id}", "${k}", [${seats.join(', ')}])`, 'phase 1: hold seats');
      const sold = seats.filter(s => show.booked.has(s));
      if (sold.length) { T.call('Show', 'booked.count(...)', `${sold.join(', ')} already sold`, 'bad'); return false; }
      T.call('InMemorySeatLockProvider', `lockSeats(${seats.length} seats, "${k}")`, 'mutex acquired; check every seat before writing any');
      const clash = seats.filter(s => { const l = lockOf(show, s); return l && l.user !== k; });
      if (clash.length) {
        T.call('InMemorySeatLockProvider', 'lockSeats → false', `${clash.join(', ')} held by ${users[lockOf(show, clash[0]).user].name}: nothing locked (all or nothing)`, 'bad');
        T.toast(`${u.name}: ${clash.join(', ')} just got taken. No seats held.`, true);
        clash.forEach(s => { const el = q(`[data-seat="${s}"]`); el?.classList.add('flash'); });
        u.pick = new Set(seats.filter(s => !clash.includes(s)));
        T.later(450, render);
        return false;
      }
      seats.forEach(s => show.locks.set(s, { user: k, exp: now + TTL }));
      const amount = seats.reduce((a, s) => a + price(s), 0);
      u.booking = { id: 'B' + nextB++, show: show.id, seats, amount, status: 'PENDING', exp: now + TTL };
      T.call('InMemorySeatLockProvider', 'lockSeats → true', `${seats.join(', ')} → ${u.name}, expires t=${mm(now + TTL)}`, 'ok');
      T.call('Booking', `${u.booking.id} PENDING`, `₹${amount} = ` + seats.map(price).join(' + '), 'st');
      render();
      return true;
    }
    function pay(k) {
      const u = users[k], b = u.booking, sh = shows.find(s => s.id === b.show);
      T.call('BookingService', `confirm("${b.id}", now)`, 'phase 2: re-check holds, then charge');
      const bad = b.seats.filter(s => { const l = lockOf(sh, s); return !l || l.user !== k; });
      if (bad.length) { b.status = 'EXPIRED'; T.call('InMemorySeatLockProvider', `validate(...)`, `${bad.join(', ')} no longer held by ${u.name}`, 'bad'); T.call('Booking', `${b.id} EXPIRED`, 'paid too late: no charge', 'bad'); T.toast(`${u.name}'s hold expired`, true); render(); return; }
      T.call('InMemorySeatLockProvider', 'validate(...) × ' + b.seats.length, 'all holds still valid', 'ok');
      T.call('UpiGateway', `pay("${k}", ${b.amount})`, 'approved');
      b.seats.forEach(s => { sh.booked.add(s); sh.locks.delete(s); });
      T.call('Show', 'booked.insert(...)', `${b.seats.join(', ')} sold for good`);
      T.call('InMemorySeatLockProvider', 'unlock(...)', 'temporary holds removed');
      b.status = 'CONFIRMED'; u.pick.clear();
      T.call('Booking', `${b.id} CONFIRMED`, `${u.name} · ${b.seats.join(', ')}`, 'ok');
      T.toast(`${u.name} booked ${b.seats.join(', ')}`);
      render();
    }
    function drop(k) {
      const u = users[k], b = u.booking, sh = shows.find(s => s.id === b.show);
      b.seats.forEach(s => { if (sh.locks.get(s)?.user === k) sh.locks.delete(s); });
      T.call('InMemorySeatLockProvider', `unlock([${b.seats.join(', ')}], "${k}")`, 'user cancelled: seats free at once', 'st');
      b.status = 'FAILED'; u.booking = null; render();
    }

    host.addEventListener('click', e => {
      const sh = e.target.closest('[data-show]'); if (sh) { show = shows.find(s => s.id === sh.dataset.show); render(); return; }
      const uc = e.target.closest('[data-u]');
      const st = e.target.closest('[data-seat]');
      if (st) {
        const id = st.dataset.seat, u = users[me];
        if (show.booked.has(id)) { T.toast(`${id} is sold`); return; }
        const l = lockOf(show, id); if (l && l.user !== me) { T.toast(`${id} is held by ${users[l.user].name} for ${l.exp - now}s`, true); return; }
        if (u.booking?.status === 'PENDING') { T.toast(`${u.name} has a hold pending. Pay or cancel first.`); return; }
        if (u.showId !== show.id) { u.pick.clear(); u.showId = show.id; }
        if (u.pick.has(id)) u.pick.delete(id); else if (u.pick.size < 6) u.pick.add(id); else T.toast('Max 6 seats');
        if (u.booking && u.booking.status !== 'PENDING') u.booking = null;
        render(); return;
      }
      const b = e.target.closest('[data-hold],[data-pay],[data-drop],[data-clr]');
      if (b) {
        if (b.dataset.hold) { me = b.dataset.hold; hold(me); }
        else if (b.dataset.pay) pay(b.dataset.pay);
        else if (b.dataset.drop) drop(b.dataset.drop);
        else { users[b.dataset.clr].booking = null; users[b.dataset.clr].pick.clear(); render(); }
        return;
      }
      if (uc) { me = uc.dataset.u; render(); return; }
      const x = e.target.closest('[data-x]');
      if (x?.dataset.x === 'skip') { now += 60; T.call('Clock', '+60s', `t = ${mm(now)}`, 'st'); tick(true); }
      if (x?.dataset.x === 'race') {
        show = shows[0];
        ['alice', 'bob'].forEach(k => { const u = users[k]; if (u.booking?.status === 'PENDING') drop(k); u.booking = null; u.showId = show.id; });
        ['F5', 'F6', 'F7'].forEach(s => { if (show.locks.get(s)) show.locks.delete(s); show.booked.delete(s); });
        users.alice.pick = new Set(['F5', 'F6']); users.bob.pick = new Set(['F6', 'F7']);
        render();
        T.call('BookingService', 'two threads, same instant', 'Alice wants F5,F6 · Bob wants F6,F7 · F6 overlaps', 'st');
        const first = Math.random() < .5 ? 'alice' : 'bob', second = first === 'alice' ? 'bob' : 'alice';
        T.later(500, () => { T.call('InMemorySeatLockProvider', 'mutex', `${users[first].name}'s thread got the mutex first`, 'st'); hold(first); });
        T.later(1300, () => { T.call('InMemorySeatLockProvider', 'mutex', `${users[second].name}'s thread waited, now runs`, 'st'); hold(second); });
      }
    });
    function tick(force) {
      let changed = force;
      Object.entries(users).forEach(([k, u]) => {
        const b = u.booking;
        if (b?.status === 'PENDING' && b.exp <= now) { b.status = 'EXPIRED'; changed = true; T.call('InMemorySeatLockProvider', 'lock expired', `${u.name}'s hold on ${b.seats.join(', ')} lapsed: seats free, no cleanup job needed`, 'bad'); }
      });
      if (changed || Object.values(users).some(u => u.booking?.status === 'PENDING')) render();
    }
    T.every(1000, () => { now++; tick(false); if (now % 5 === 0) q('#bm-c').textContent = mm(now); });

    // open mid-use: Bob already holds two seats, Alice has picked two
    users.bob.showId = show.id; users.bob.pick = new Set(['E8', 'E9']); hold('bob');
    users.alice.showId = show.id; users.alice.pick = new Set(['F5', 'F6']);
    render();
  }
});
}
