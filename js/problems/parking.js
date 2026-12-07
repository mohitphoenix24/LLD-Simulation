{
const VCOL = ['#e4002b', '#0057ff', '#f2f2f2', '#1db954', '#ff7a00', '#8e44ff', '#00b3b3', '#f5c400'];
const veh = (type, c) => type === 'Bike'
  ? `<svg viewBox="0 0 20 60" style="width:16px"><rect x="8" y="2" width="4" height="13" rx="2" fill="#111"/><rect x="5.5" y="13" width="9" height="32" rx="4.5" fill="${c}"/><rect x="1" y="16" width="18" height="3" rx="1.5" fill="#444"/><rect x="8" y="44" width="4" height="13" rx="2" fill="#111"/></svg>`
  : type === 'Car'
  ? `<svg viewBox="0 0 40 72" style="width:36px"><rect x="3" y="3" width="34" height="66" rx="11" fill="#0005"/><rect x="2" y="1" width="34" height="66" rx="11" fill="${c}"/><rect x="6" y="14" width="26" height="12" rx="4" fill="#0b0d10cc"/><rect x="7" y="28" width="24" height="18" rx="3" fill="#ffffff2a"/><rect x="7" y="48" width="24" height="9" rx="3" fill="#0b0d10b0"/></svg>`
  : `<svg viewBox="0 0 48 100" style="width:52px"><rect x="4" y="2" width="40" height="22" rx="7" fill="${c}"/><rect x="8" y="7" width="32" height="8" rx="2" fill="#0b0d10cc"/><rect x="2" y="27" width="44" height="71" rx="4" fill="#d9d6cf"/><path d="M8 34h32M8 46h32M8 58h32M8 70h32M8 82h32" stroke="#b5b1a8" stroke-width="2"/></svg>`;

LLD.register({
  id: 'parking-lot', code: 'parking', name: 'Parking Lot', accent: '#ffc928', accentInk: '#17150f',
  short: 'A multi-floor lot that picks a spot, issues a ticket and bills by the hour.',
  tagline: 'Vehicles arrive at the gate, a pluggable strategy chooses a spot, a ticket is issued, and the exit gate bills by the started hour. Usually the first LLD question you get.',
  concepts: ['Singleton', 'Strategy', 'Factory', 'Observer', 'Thread safety', 'Enums'],
  art: `<svg viewBox="0 0 240 150"><rect x="6" y="8" width="228" height="134" rx="14" fill="#2b2e33"/><path d="M30 20v52M70 20v52M110 20v52M150 20v52M190 20v52M30 78v52M70 78v52M110 78v52M150 78v52M190 78v52" stroke="#ffd84a" stroke-width="3"/>
    ${[[36, 22, '#e4002b'], [116, 22, '#f2f2f2'], [36, 80, '#0057ff'], [156, 80, '#1db954']].map(([x, y, c]) => `<g transform="translate(${x} ${y}) scale(.7)"><rect x="2" y="1" width="34" height="66" rx="11" fill="${c}"/><rect x="6" y="14" width="26" height="12" rx="4" fill="#0b0d10cc"/><rect x="7" y="48" width="24" height="9" rx="3" fill="#0b0d10b0"/></g>`).join('')}
    <g transform="translate(86 28) scale(.7)"><rect x="5.5" y="13" width="9" height="32" rx="4.5" fill="#ff7a00"/><rect x="1" y="16" width="18" height="3" rx="1.5" fill="#888"/></g></svg>`,
  req: {
    lead: 'A lot with several floors. Each floor has small, medium and large spots. The system must park any vehicle in a spot it fits, issue a ticket, and charge on exit.',
    fn: ['Park bikes, cars and trucks; each needs a minimum spot size', 'Choose a spot using a rule that can change (nearest, best fit...)', 'Issue a ticket on entry, charge per started hour on exit', 'Show free spots per floor and size on a display board', 'Refuse a vehicle when no spot fits'],
    nfn: ['Two entry gates must never get the same spot (thread safety)', 'Exactly one lot object in the whole program', 'Add a new vehicle type or pricing rule without editing old classes (open/closed)'],
    ent: ['<b>ParkingLot</b>: the facade every gate talks to', '<b>ParkingFloor</b> holds <b>ParkingSpot</b>s', '<b>Vehicle</b> and its kinds', '<b>Ticket</b>: proof of entry', '<b>ParkingStrategy</b>, <b>PricingStrategy</b>, <b>DisplayBoard</b>'],
    flow: ['Vehicle at gate', 'VehicleFactory.create', 'ParkingLot.park', 'Strategy.findSpot', 'Spot.assign', 'Ticket issued', 'Board updated', 'Exit: unpark + fee']
  },
  classes: [
    { n: 'NearestFirstStrategy', x: 20, y: 20, m: ['findSpot(floors, v)'], step: 'strategy', r: 'Walks floors from the bottom and returns the first spot that fits. Fast and simple, but may waste large spots on bikes.' },
    { n: 'ParkingStrategy', k: 'interface', x: 20, y: 125, m: ['findSpot(floors, v)'], step: 'strategy', r: 'The rule for choosing a spot. ParkingLot only knows this interface, so the rule can be swapped at runtime.' },
    { n: 'BestFitStrategy', x: 20, y: 235, m: ['findSpot(floors, v)'], step: 'strategy', r: 'Returns the smallest spot that still fits, keeping large spots for trucks.' },
    { n: 'PricingStrategy', k: 'interface', x: 20, y: 400, m: ['fee(type, minutes)'], step: 'pricing', r: 'How much to charge. Weekend rates, flat rates or EV charging plug in here without touching ParkingLot.' },
    { n: 'HourlyPricing', x: 20, y: 520, f: ['rate: map<type,int>'], m: ['fee(type, minutes)'], step: 'pricing', r: 'Charges per started hour, minimum one hour, at a rate per vehicle type.' },
    { n: 'ParkingLot', x: 370, y: 20, f: ['floors', 'strategy', 'pricing', 'active: map<id,Ticket>'], m: ['instance()', 'park(v, now)', 'unpark(id, now)'], step: 'lot', r: 'Singleton facade. Gates call park() and unpark(). It holds the lock, asks the strategy for a spot, issues tickets and asks pricing for the fee.' },
    { n: 'ParkingFloor', x: 370, y: 270, f: ['number', 'spots', 'observers'], m: ['freeCount(size)', 'notify(size)'], step: 'floor', r: 'Owns its spots and tells every subscribed observer when a count changes.' },
    { n: 'ParkingSpot', x: 370, y: 470, f: ['id', 'size', 'vehicle'], m: ['canFit(v)', 'assign(v)', 'release()'], step: 'spot', r: 'One stall. Knows its size and whether it is free. canFit() is the only place that encodes the size rule.' },
    { n: 'Ticket', k: 'struct', x: 700, y: 20, f: ['id', 'vehicle', 'spot', 'entryMinute'], step: 'ticket', r: 'Plain data handed to the driver. The exit gate uses its id to find the spot and the entry time.' },
    { n: 'VehicleFactory', x: 700, y: 250, m: ['create(type, plate)'], step: 'vehicle', r: 'The one place that turns a type into a concrete object. Adding an EV means one new class and one line here.' },
    { n: 'Vehicle', k: 'abstract', x: 790, y: 410, f: ['plate', 'type'], step: 'vehicle', r: 'Base class for everything that can park.' },
    { n: 'Bike', x: 610, y: 580, step: 'vehicle', r: 'Needs at least a small spot.' },
    { n: 'Car', x: 800, y: 580, step: 'vehicle', r: 'Needs at least a medium spot.' },
    { n: 'Truck', x: 990, y: 580, step: 'vehicle', r: 'Needs a large spot.' },
    { n: 'FloorObserver', k: 'interface', x: 1000, y: 20, m: ['onChange(floor, size, free)'], step: 'floor', r: 'Anything that wants to hear about free-spot changes.' },
    { n: 'DisplayBoard', x: 1000, y: 160, m: ['onChange(floor, size, free)'], step: 'floor', r: 'The LED board at the entrance. Implements FloorObserver, so floors never need to know it exists.' }
  ],
  edges: [
    ['NearestFirstStrategy', 'ParkingStrategy', 'impl'], ['BestFitStrategy', 'ParkingStrategy', 'impl'], ['HourlyPricing', 'PricingStrategy', 'impl'],
    ['ParkingLot', 'ParkingStrategy', 'assoc', 'uses'], ['ParkingLot', 'PricingStrategy', 'assoc', 'uses'],
    ['ParkingLot', 'ParkingFloor', 'comp', '1..*'], ['ParkingFloor', 'ParkingSpot', 'comp', '1..*'], ['ParkingLot', 'Ticket', 'comp', 'issues'],
    ['ParkingSpot', 'Vehicle', 'assoc', '0..1'], ['Bike', 'Vehicle', 'inh'], ['Car', 'Vehicle', 'inh'], ['Truck', 'Vehicle', 'inh'],
    ['VehicleFactory', 'Vehicle', 'dep', 'creates'], ['DisplayBoard', 'FloorObserver', 'impl'], ['ParkingFloor', 'FloorObserver', 'agg', 'notifies']
  ],
  patterns: [
    { name: 'Singleton', where: '<code>ParkingLot::instance()</code>', why: 'Every gate must see the same spots and tickets. One shared object makes that true, and a function-local static is thread-safe to create in C++11.' },
    { name: 'Strategy', where: '<code>ParkingStrategy</code>, <code>PricingStrategy</code>', why: 'The spot rule and the price rule change for business reasons. Putting each behind an interface lets you swap them at runtime (try the toggle in the simulation) without editing ParkingLot.' },
    { name: 'Factory', where: '<code>VehicleFactory::create</code>', why: 'Gates read a type off a camera or a button. The factory maps that type to a class in one place, so callers never depend on concrete vehicle classes.' },
    { name: 'Observer', where: '<code>FloorObserver</code>, <code>DisplayBoard</code>', why: 'Boards, mobile apps and analytics all want to know when counts change. The floor just notifies its list; it never knows who is listening.' }
  ],
  steps: [
    { key: 'enums', title: 'Name the fixed vocabulary', body: `<p>Start with the words that never change: vehicle types and spot sizes. Make <code>SpotSize</code> <b>ordered</b> (SMALL &lt; MEDIUM &lt; LARGE) so "does it fit?" becomes one comparison.</p><p><code>minSpotFor()</code> maps each vehicle to the smallest size it can use. A bike may use any spot, a truck only a large one.</p><div class="tip">Interview habit: say the enums out loud first. It shows the interviewer you are pinning down the domain before writing classes.</div>` },
    { key: 'vehicle', title: 'Vehicles and a factory', body: `<p><code>Vehicle</code> is abstract; <code>Bike</code>, <code>Car</code> and <code>Truck</code> only set their type. Behaviour that differs by type lives elsewhere (pricing, fitting), so subclasses stay tiny.</p><p><code>VehicleFactory</code> turns a type into an object. The gate code says <code>create(CAR, plate)</code> and never names a concrete class.</p>` },
    { key: 'spot', title: 'The parking spot', body: `<p>A spot knows its id, floor, size and the vehicle in it (or none). <code>canFit()</code> is the <b>single place</b> that encodes the fit rule: free, and at least as big as the vehicle needs.</p><ul><li><code>assign()</code> and <code>release()</code> are the only ways to change occupancy.</li><li>Keeping the floor number on the spot lets the lot find which floor to notify.</li></ul>` },
    { key: 'floor', title: 'Floors that announce changes', body: `<p>A floor builds its spots and keeps a list of observers. After any park or exit it calls <code>notify(size)</code>, and each observer receives the new free count.</p><p>The <code>DisplayBoard</code> is one observer. A mobile app or a metrics exporter would be more, and the floor code would not change.</p><div class="tip">In the simulation, watch the level headers: they are the display board updating after every <code>notify()</code>.</div>` },
    { key: 'strategy', title: 'Pluggable spot selection', body: `<p><code>ParkingStrategy</code> has one method: given the floors and a vehicle, return a spot or nothing.</p><ul><li><b>Nearest first</b> stops at the first fit: O(first fit), but a bike may grab a large spot.</li><li><b>Best fit</b> scans everything and keeps the smallest fit: O(all spots), but trucks find room more often.</li></ul><p>Run both in the simulation and watch the yellow scan path: nearest first stops early, best fit sweeps every stall.</p><div class="tip">At scale you would keep a min-heap or a free list per size per floor, making findSpot O(log n).</div>` },
    { key: 'pricing', title: 'Pricing as a strategy', body: `<p>Fee rules change more often than anything else in a real lot. <code>HourlyPricing</code> bills every started hour with a minimum of one: 135 minutes is 3 hours.</p><p>The formula <code>(minutes + 59) / 60</code> is integer ceiling division.</p>` },
    { key: 'ticket', title: 'The ticket', body: `<p>A ticket is plain data: id, vehicle, spot and entry time. The lot keeps active tickets in a hash map so exit is an O(1) lookup by id.</p>` },
    { key: 'lot', title: 'The lot: singleton facade with a lock', body: `<p><code>ParkingLot</code> ties everything together. Gates call only <code>park()</code> and <code>unpark()</code>.</p><ul><li><b>Singleton:</b> private constructor, deleted copy, static <code>instance()</code>.</li><li><b>Lock:</b> finding a spot and assigning it must be one atomic step. Without the mutex, two gates could both see the same free spot and both assign it.</li><li>After every change it notifies the right floor, and on exit it asks the pricing strategy for the fee.</li></ul><div class="tip">One global lock is fine for an interview. To scale, lock per floor or use compare-and-set on each spot.</div>` },
    { key: 'main', title: 'Run it', body: `<p>Build two floors, subscribe the board, park a car and a truck, switch to best fit at runtime and park a bike, then let the car leave after 135 minutes.</p><p>Expected output ends with <code>fee = Rs 60</code>: three started hours at Rs 20.</p>` }
  ],
  qa: [
    ['How do you stop two gates from assigning the same spot?', 'Make find-and-assign atomic. In one process, a mutex around both (as here). Across servers, a database row update with a condition: <code>UPDATE spot SET vehicle=? WHERE id=? AND vehicle IS NULL</code>, and retry if 0 rows changed.'],
    ['How would you add electric-vehicle charging spots?', 'Add an <code>EV</code> spot type and an <code>ElectricCar</code> vehicle. Fit rules stay in <code>canFit()</code>; pricing gets an <code>EVPricing</code> decorator that adds the energy cost. No existing class needs editing beyond one line in the factory.'],
    ['findSpot is O(n). How do you make it faster?', 'Keep a free list (or min-heap by distance) per spot size per floor. Parking pops from the list, leaving pushes back. Both are O(log n) or O(1).'],
    ['Why is Ticket a struct and not a class with behaviour?', 'It carries data between entry and exit and has no rules of its own. Behaviour lives where the data it needs lives: fees in pricing, occupancy in the spot.'],
    ['What if the lot is full?', '<code>park()</code> returns an empty optional, the gate keeps the barrier down and the display shows FULL for that size. You could also queue the vehicle or suggest a nearby lot.'],
    ['Is a Singleton a good idea here?', 'It is the expected answer, but say the trade-off: singletons are hard to test. Passing the lot in through constructors (dependency injection) keeps one instance without the global.']
  ],

  sim(host, T) {
    const SZ = { S: 0, M: 1, L: 2 }, NEED = { Bike: 0, Car: 1, Truck: 2 }, RATE = { Bike: 10, Car: 20, Truck: 40 };
    const SNAME = { S: 'Small', M: 'Medium', L: 'Large' };
    const floors = [0, 1, 2].map(f => ({ n: f, spots: [...'SSSSMMMMMMLL'].map((s, i, a) => ({ id: `F${f}${s}${a.slice(0, i + 1).filter(x => x === s).length}`, floor: f, size: s, v: null })) }));
    const all = () => floors.flatMap(f => f.spots);
    let strategy = 'nearest', clock = 8 * 60, nextT = 1, revenue = 0, auto = false, busy = false;
    const tickets = new Map(), feed = [];
    const st = { nearest: 'NearestFirstStrategy', best: 'BestFitStrategy' };
    host.innerHTML = `<style>
      .pk-ctl{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin:14px 0}
      .deck{display:grid;gap:10px}
      .lvl{background:#2a2d32;border-radius:12px;padding:10px 12px 12px;color:#e9e6de}
      .lvlh{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;font:600 14px var(--disp);margin-bottom:8px}
      .lvlh span{font:500 13px var(--mono);color:#c9c4b8}
      .lvlh b{color:#ffd84a}
      .row{display:flex;flex-wrap:wrap;row-gap:8px}
      .sp{position:relative;height:96px;border:0;border-left:2px solid #ffd84a;background:none;padding:0 0 18px;display:grid;place-items:center;transition:background .15s}
      .sp:last-child{border-right:2px solid #ffd84a}
      .sp.s-S{width:42px}.sp.s-M{width:56px}.sp.s-L{width:74px}
      .sp .lb{position:absolute;bottom:2px;left:0;right:0;font:500 12px var(--mono);color:#a9a397;text-align:center}
      .sp.s-L .lb{color:#ffd84a}
      .sp.scan{background:#ffd84a2e}
      .sp.pick{background:#ffd84a70}
      .sp.out{background:#ff3b5c44}
      .sp svg{animation:pkin .45s ease-out}
      .sp:not(:empty):hover{background:#ffffff14}
      @keyframes pkin{from{transform:translateY(-30px);opacity:0}}
      .feed{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-top:12px}
      .tk{background:var(--card);border:1px dashed var(--mute);border-radius:10px;padding:8px 12px;font-size:14px}
      .tk b{font-family:var(--mono)}
      .tk.paid{border-style:solid;border-color:var(--ok)}
      .tk.full{border-color:var(--bad)}
    </style>
    <div class="kpis" id="pk-k"></div>
    <div class="pk-ctl">
      <div class="ctl"><span style="font-weight:600">Arrive:</span>
        <button class="btn acc" data-a="Bike">+ Bike</button><button class="btn acc" data-a="Car">+ Car</button><button class="btn acc" data-a="Truck">+ Truck</button></div>
      <div class="seg" role="group" aria-label="Parking strategy"><button data-s="nearest" aria-pressed="true">Nearest first</button><button data-s="best">Best fit</button></div>
      <div class="ctl"><button class="btn" data-x="hour">+1 hour</button><button class="btn" data-x="auto" aria-pressed="false">Auto traffic: off</button><button class="btn" data-x="reset">Reset</button></div>
    </div>
    <div class="deck" id="pk-d"></div>
    <p class="hint">Click any parked vehicle to drive it to the exit gate and pay. The clock runs 5 minutes per second.</p>
    <div class="feed" id="pk-f"></div>`;
    const K = host.querySelector('#pk-k'), D = host.querySelector('#pk-d'), F = host.querySelector('#pk-f');
    const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const free = (size, f) => (f ? f.spots : all()).filter(s => !s.v && s.size === size).length;

    function kpis() {
      K.innerHTML = `<div class="kpi"><small>Clock</small><b>${hhmm(clock)}</b></div>
        ${['S', 'M', 'L'].map(s => `<div class="kpi"><small>${SNAME[s]} free</small><b>${free(s)} / ${all().filter(x => x.size === s).length}</b></div>`).join('')}
        <div class="kpi"><small>Revenue</small><b>Rs ${revenue}</b></div>`;
    }
    function deck() {
      D.innerHTML = floors.map(f => `<div class="lvl"><div class="lvlh">Level ${f.n}<span>board: S <b>${free('S', f)}</b> · M <b>${free('M', f)}</b> · L <b>${free('L', f)}</b> free</span></div>
        <div class="row">${f.spots.map(s => `<button class="sp s-${s.size}" data-id="${s.id}" aria-label="${s.id} ${s.v ? s.v.type + ' ' + s.v.plate : 'free'}" ${s.v ? `title="${s.v.type} ${s.v.plate}, ticket ${s.v.ticket}"` : ''}>${s.v ? veh(s.v.type, s.v.color) : ''}<span class="lb">${s.id.slice(2)}</span></button>`).join('')}</div></div>`).join('');
    }
    function feedAdd(html, cls) {
      feed.unshift(`<div class="tk ${cls}">${html}</div>`);
      feed.length = Math.min(feed.length, 6);
      F.innerHTML = feed.join('');
    }
    const plate = () => ['KA', 'MH', 'DL', 'TN', 'GJ'][Math.random() * 5 | 0] + String(10 + (Math.random() * 89 | 0)) + ' ' + String(1000 + (Math.random() * 8999 | 0));

    function arrive(type) {
      if (busy) return;
      const v = { type, plate: plate(), color: VCOL[Math.random() * VCOL.length | 0] };
      T.call('VehicleFactory', `create(${type.toUpperCase()}, "${v.plate}")`, `returns a new ${type}`);
      T.call('ParkingLot', 'park(vehicle, now)', 'lock acquired: find + assign happen as one step');
      const checked = [];
      let pick = null;
      if (strategy === 'nearest') {
        for (const s of all()) { checked.push(s); if (!s.v && SZ[s.size] >= NEED[type]) { pick = s; break; } }
      } else {
        for (const s of all()) { checked.push(s); if (!s.v && SZ[s.size] >= NEED[type] && (!pick || SZ[s.size] < SZ[pick.size])) pick = s; }
      }
      T.call(st[strategy], 'findSpot(floors, v)', `checked ${checked.length} spots` + (pick ? `, chose ${pick.id} (${SNAME[pick.size]})` : ', nothing fits'), pick ? '' : 'bad');
      busy = true;
      const step = Math.max(8, Math.min(30, 420 / checked.length));
      checked.forEach((s, i) => T.later(i * step, () => {
        const el = D.querySelector(`[data-id="${s.id}"]`);
        if (el) { el.classList.add('scan'); T.later(260, () => el.classList.remove('scan')); }
      }));
      T.later(checked.length * step + 80, () => {
        busy = false;
        if (!pick) {
          T.call('ParkingLot', 'park → empty', `no spot fits a ${type}: barrier stays down`, 'bad');
          T.toast(`Lot full for ${type.toLowerCase()}s`, true);
          feedAdd(`<b>FULL</b> · ${type} ${v.plate} turned away`, 'full');
          return;
        }
        v.ticket = 'T' + nextT++;
        v.entry = clock;
        pick.v = v;
        tickets.set(v.ticket, pick);
        T.call('ParkingSpot', `assign(${type})`, `${pick.id} is now occupied`);
        T.call('Ticket', `{${v.ticket}, ${pick.id}, in ${hhmm(clock)}}`, 'stored in active map for O(1) exit lookup', 'ok');
        T.call('ParkingFloor', `notify(${SNAME[pick.size].toUpperCase()})`, `floor ${pick.floor} tells its observers`);
        T.call('DisplayBoard', 'onChange(...)', `level ${pick.floor} ${SNAME[pick.size]} free = ${free(pick.size, floors[pick.floor])}`);
        deck(); kpis();
        D.querySelector(`[data-id="${pick.id}"]`)?.classList.add('pick');
        T.later(700, () => D.querySelector(`[data-id="${pick.id}"]`)?.classList.remove('pick'));
        feedAdd(`<b>${v.ticket}</b> · ${type} ${v.plate} → ${pick.id} · in ${hhmm(clock)}`, '');
      });
    }

    function leave(spot) {
      const v = spot.v;
      const mins = clock - v.entry, hours = Math.max(1, Math.ceil(mins / 60)), fee = hours * RATE[v.type];
      T.call('ParkingLot', `unpark("${v.ticket}", now)`, 'ticket found in the active map');
      T.call('ParkingSpot', 'release()', `${spot.id} is free again`);
      T.call('HourlyPricing', `fee(${v.type.toUpperCase()}, ${mins})`, `${mins} min → ${hours} started hour${hours > 1 ? 's' : ''} × Rs ${RATE[v.type]} = Rs ${fee}`, 'ok');
      spot.v = null;
      tickets.delete(v.ticket);
      revenue += fee;
      T.call('ParkingFloor', `notify(${SNAME[spot.size].toUpperCase()})`, `floor ${spot.floor} tells its observers`);
      T.call('DisplayBoard', 'onChange(...)', `level ${spot.floor} ${SNAME[spot.size]} free = ${free(spot.size, floors[spot.floor])}`);
      T.toast(`${v.ticket} paid Rs ${fee} for ${Math.floor(mins / 60)}h ${mins % 60}m`);
      feedAdd(`<b>${v.ticket}</b> · ${v.type} ${v.plate} paid <b>Rs ${fee}</b> · ${Math.floor(mins / 60)}h ${mins % 60}m`, 'paid');
      deck(); kpis();
    }

    host.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (a) return arrive(a.dataset.a);
      const s = e.target.closest('[data-s]');
      if (s) {
        strategy = s.dataset.s;
        host.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', b === s));
        T.call('ParkingLot', `setStrategy(new ${st[strategy]})`, 'swapped at runtime; ParkingLot code unchanged', 'st');
        return;
      }
      const x = e.target.closest('[data-x]');
      if (x?.dataset.x === 'hour') { clock += 60; kpis(); T.toast('Clock +1 hour: parked vehicles now owe more'); return; }
      if (x?.dataset.x === 'auto') { auto = !auto; x.setAttribute('aria-pressed', auto); x.textContent = 'Auto traffic: ' + (auto ? 'on' : 'off'); return; }
      if (x?.dataset.x === 'reset') { all().forEach(s => (s.v = null)); tickets.clear(); revenue = 0; nextT = 1; feed.length = 0; F.innerHTML = ''; deck(); kpis(); T.clear(); return; }
      const sp = e.target.closest('.sp');
      if (sp) { const spot = all().find(s => s.id === sp.dataset.id); if (spot?.v) leave(spot); else T.toast('That spot is empty. Use the Arrive buttons.'); }
    });

    T.every(1000, () => { clock += 5; kpis(); });
    T.every(1500, () => {
      if (!auto || busy) return;
      const occ = all().filter(s => s.v);
      if (occ.length && (Math.random() < occ.length / 36 * 0.9)) leave(occ[Math.random() * occ.length | 0]);
      else { const r = Math.random(); arrive(r < 0.25 ? 'Bike' : r < 0.85 ? 'Car' : 'Truck'); }
    });

    // open mid-use: a few vehicles already parked
    [['F0M1', 'Car', 7 * 60 + 5], ['F0L1', 'Truck', 6 * 60 + 40], ['F0S2', 'Bike', 7 * 60 + 50], ['F1M2', 'Car', 7 * 60 + 15], ['F0M3', 'Car', 7 * 60 + 30]].forEach(([id, type, t]) => {
      const s = all().find(x => x.id === id);
      s.v = { type, plate: plate(), color: VCOL[Math.random() * VCOL.length | 0], ticket: 'T' + nextT++, entry: t };
      tickets.set(s.v.ticket, s);
    });
    deck(); kpis();
  }
});
}
