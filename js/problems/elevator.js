{
LLD.register({
  id: 'elevator', code: 'elevator', name: 'Elevator System', accent: '#5d6b78', accentInk: '#ffffff',
  short: 'Several cars, one dispatcher, and the LOOK algorithm that keeps them moving.',
  tagline: 'Who answers a hall call, and in what order does a car serve its stops? A dispatcher strategy answers the first; the LOOK algorithm answers the second.',
  concepts: ['Strategy', 'LOOK / SCAN', 'Sorted sets', 'Cost function', 'Tick simulation'],
  art: `<svg viewBox="0 0 240 150"><rect x="20" y="6" width="200" height="140" rx="8" fill="#3c4650"/>${[0, 1, 2].map(i => `<rect x="${40 + i * 62}" y="14" width="44" height="124" rx="3" fill="#252d35"/><rect x="${44 + i * 62}" y="${[90, 30, 62][i]}" width="36" height="40" rx="3" fill="#c9d1d9"/><rect x="${44 + i * 62}" y="${[90, 30, 62][i]}" width="17" height="40" fill="#aab4be"/><rect x="${55 + i * 62}" y="${[82, 22, 54][i]}" width="14" height="6" rx="2" fill="#ffb000"/>`).join('')}
    ${[0, 1, 2, 3].map(f => `<circle cx="30" cy="${26 + f * 32}" r="4" fill="${f === 1 ? '#ffb000' : '#7b8794'}"/>`).join('')}</svg>`,
  req: {
    lead: 'A building with 10 floors and 3 elevator cars. People press up or down on a floor (hall call) or a floor number inside a car (car call).',
    fn: ['Assign every hall call to one car using a replaceable rule', 'Car calls go to that car only', 'A car keeps moving in one direction while it has stops ahead, then reverses (LOOK)', 'Stop and open doors at each requested floor', 'Show each car\'s floor and direction on every floor'],
    nfn: ['No request is starved: every stop is reached within two sweeps', 'Dispatch rule can change at runtime (rush hour vs night)', 'Stops in each direction come out in order without sorting each time'],
    ent: ['<b>ElevatorSystem</b>: the controller', '<b>Elevator</b>: one car with up and down stop sets', '<b>DispatchStrategy</b>: picks a car for a hall call', '<b>HallCall</b>, <b>Direction</b>'],
    flow: ['Hall button', 'Strategy.select', 'Elevator.addStop', 'tick → step()', 'LOOK: next stop ahead', 'doors open', 'reverse or idle']
  },
  classes: [
    { n: 'NearestCarStrategy', x: 20, y: 20, f: ['floors'], m: ['cost(e, call)', 'select(cars, call)'], step: 'strategy', r: 'Distance from car to floor, plus a large penalty if the car is moving away or in the other direction and must turn around first.' },
    { n: 'DispatchStrategy', k: 'interface', x: 20, y: 175, m: ['select(cars, call)'], step: 'strategy', r: 'Given all cars and a hall call, return the car that should answer it.' },
    { n: 'LeastLoadStrategy', x: 20, y: 290, m: ['select(cars, call)'], step: 'strategy', r: 'The car with the fewest pending stops wins; ties go to the closer car. Spreads work in heavy traffic.' },
    { n: 'ElevatorSystem', x: 380, y: 20, f: ['cars', 'strategy'], m: ['hallCall(floor, dir)', 'carCall(car, floor)', 'tick()'], step: 'controller', r: 'Receives every button press. Hall calls go through the strategy; car calls go straight to the car. tick() advances every car one step.' },
    { n: 'Elevator', x: 380, y: 240, f: ['id', 'floor', 'dir', 'upStops: set<int>', 'downStops: set<int,>>'], m: ['addStop(f)', 'step()', 'load()'], step: 'elevator', r: 'One car. Stops above it go into an ascending set, stops below into a descending set. step() moves one floor using LOOK.' },
    { n: 'HallCall', k: 'struct', x: 720, y: 20, f: ['floor', 'dir'], step: 'types', r: 'A press of the up or down button on a floor.' },
    { n: 'Direction', k: 'enum', x: 720, y: 250, f: ['UP', 'DOWN', 'IDLE'], step: 'types', r: 'Where a car is heading.' }
  ],
  edges: [
    ['NearestCarStrategy', 'DispatchStrategy', 'impl'], ['LeastLoadStrategy', 'DispatchStrategy', 'impl'], ['ElevatorSystem', 'DispatchStrategy', 'assoc', 'uses'],
    ['ElevatorSystem', 'Elevator', 'comp', '1..*'], ['ElevatorSystem', 'HallCall', 'dep', 'creates'], ['Elevator', 'Direction', 'assoc']
  ],
  patterns: [
    { name: 'Strategy', where: '<code>DispatchStrategy</code>', why: 'Morning rush wants cars spread out, nights want the nearest car, a hospital wants a priority lane. The controller stays the same; only the strategy object changes. Flip the toggle in the simulation.' },
    { name: 'LOOK algorithm', icon: 'State', where: '<code>Elevator::step()</code>', why: 'Serving the nearest stop first (SSTF) can starve far floors. LOOK keeps the current direction while stops lie ahead, so every stop is reached within at most two sweeps.' },
    { name: 'Ordered sets', icon: 'Index', where: '<code>upStops</code>, <code>downStops</code>', why: 'An ascending set for stops above and a descending set for stops below give the next stop in O(log n) and remove duplicates for free.' }
  ],
  steps: [
    { key: 'types', title: 'Directions and hall calls', body: `<p>A <code>Direction</code> is UP, DOWN or IDLE. A <code>HallCall</code> records the floor and which button (up or down) was pressed. Car calls need no type: they are just a floor number for a known car.</p>` },
    { key: 'elevator', title: 'One car and the LOOK algorithm', body: `<p>Each car keeps two ordered sets. <code>addStop(f)</code> puts f in <code>upStops</code> if above, <code>downStops</code> if below, or opens the doors if it is the current floor.</p><p><code>step()</code>, called once per tick:</p><ol><li>If idle, pick a direction that has stops.</li><li>Going up with no up stops left? Reverse (or go idle).</li><li>Otherwise move one floor; if it is in the set, stop and erase it.</li></ol><div class="tip">SCAN goes to the end of the building before reversing. LOOK reverses at the last request, which is what real elevators do.</div>` },
    { key: 'strategy', title: 'Choosing a car', body: `<p><b>Nearest car</b> computes a cost per car: the distance if the car is idle or already heading toward the caller in the same direction, otherwise distance plus <code>2 × floors</code> as a turn-around penalty.</p><p><b>Least load</b> picks the car with the fewest pending stops.</p><p>Press a hall button in the simulation and the trace prints every car's cost.</p>` },
    { key: 'controller', title: 'The controller', body: `<p><code>ElevatorSystem</code> owns the cars and the strategy. A hall call goes through <code>strategy-&gt;select()</code>; a car call goes straight to its car. <code>tick()</code> calls <code>step()</code> on each car, which keeps the simulation deterministic and easy to test.</p><div class="tip">In a real system each car runs on its own thread or event loop and the controller sends it commands. The tick model is the same logic without the timing noise.</div>` },
    { key: 'main', title: 'Run it', body: `<p>Two cars on 10 floors. A call at 5 going up goes to car 0. Two ticks later car 0 is moving up past 3, so a call at 3 going down gets a turn-around penalty and goes to car 1.</p>` }
  ],
  qa: [
    ['Why two sets and not one priority queue?', 'Stops above and below the car are served in opposite orders. Two sets give the next stop in each direction directly. One queue would need re-sorting each time the car reverses.'],
    ['Can a request starve?', 'Not with LOOK: a car keeps going while stops lie ahead and then sweeps back, so each stop is reached within two sweeps. Nearest-stop-first can starve a far floor while nearby calls keep arriving.'],
    ['How do you handle capacity?', 'Add a load sensor reading. If full, the car skips hall-call stops (but still serves car calls) and the controller re-dispatches those hall calls.'],
    ['What changes for 50 floors and 8 cars?', 'Zoning (cars 1 to 4 serve floors 0 to 25 by default), destination dispatch (people enter the floor in the lobby, the system groups them), and a smarter cost that includes the stops already queued.'],
    ['How would you test this?', 'Because time is a tick, tests can call hallCall, tick N times and assert positions. No sleeps, no flakiness.']
  ],

  sim(host, T) {
    const N = 10, CARS = 3;
    const cars = Array.from({ length: CARS }, (_, i) => ({ id: i, floor: [0, 4, 8][i], dir: 'IDLE', up: new Set(), down: new Set(), doors: 0 }));
    const calls = new Map();   // "5U" -> car id
    let strategy = 'nearest', auto = false, sel = 0;
    host.innerHTML = `<style>
      .elw{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px}
      @media(max-width:760px){.elw{grid-template-columns:minmax(0,1fr)}}
      .bld{background:#3a434c;border-radius:14px;padding:10px;display:grid;grid-template-columns:70px repeat(${CARS},minmax(0,1fr));gap:8px;position:relative}
      .fl{display:grid;grid-template-rows:repeat(${N},38px)}
      .fl div{display:flex;align-items:center;gap:4px;color:#dfe5ea;font:600 13px var(--mono);border-bottom:1px solid #ffffff14}
      .fl b{width:20px}
      .hb{width:22px;height:22px;border-radius:50%;border:2px solid #8995a1;background:#2a3138;color:#c9d1d9;font-size:10px;padding:0;display:grid;place-items:center}
      .hb.on{background:#ffb000;border-color:#ffb000;color:#222;box-shadow:0 0 10px #ffb000}
      .shaft{position:relative;background:#232a31;border-radius:6px;height:${N * 38}px;overflow:hidden}
      .shaft::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(#0000 0 37px,#ffffff10 37px 38px)}
      .car{position:absolute;left:6%;width:88%;height:34px;bottom:2px;border-radius:4px;background:#cfd6dd;transition:transform .55s linear;display:flex;overflow:hidden;cursor:pointer}
      .car .d{flex:1;background:linear-gradient(90deg,#aab4be,#c3cbd3);transition:flex .4s}
      .car .gap{flex:0;background:#ffe9a8;transition:flex .4s}
      .car.open .gap{flex:1.4}
      .car .lab{position:absolute;inset:0;display:grid;place-items:center;font:700 13px var(--mono);color:#1d242b}
      .car.sel{outline:3px solid #ffb000}
      .tgt{position:absolute;left:0;right:0;height:3px;background:#ffb000aa}
      .cc{display:grid;gap:10px;align-content:start}
      .ec{background:var(--card);border:2px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
      .ec.sel{border-color:var(--acc)}
      .ec h4{margin:0 0 4px;font:600 15px var(--disp);display:flex;justify-content:space-between}
      .ec .q{font:13px var(--mono);color:var(--mute)}
      .ec .q b{color:var(--ink)}
      .pad{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:8px}
      .pad button{min-height:34px;border-radius:50%;border:2px solid var(--line);background:var(--panel);font:600 13px var(--mono);aspect-ratio:1;max-width:44px}
      .pad button.on{background:#ffb000;border-color:#ffb000;color:#222}
    </style>
    <div class="ctl" style="margin-bottom:12px"><div class="seg" role="group" aria-label="Dispatch strategy"><button data-s="nearest" aria-pressed="true">Nearest car</button><button data-s="least">Least load</button></div>
      <button class="btn" data-x="auto" aria-pressed="false">Auto traffic: off</button><button class="btn" data-x="rush">Morning rush</button></div>
    <div class="elw">
      <div class="bld" id="el-b"></div>
      <div class="cc" id="el-c"></div>
    </div>
    <p class="hint">Press ▲ or ▼ on a floor for a hall call. Pick a car (click it or its card) and press floor numbers inside it for car calls.</p>`;
    const q = s => host.querySelector(s);
    const dirArrow = d => d === 'UP' ? '▲' : d === 'DOWN' ? '▼' : '•';
    q('#el-b').innerHTML = `<div class="fl">${Array.from({ length: N }, (_, k) => { const f = N - 1 - k; return `<div><b>${f}</b>${f < N - 1 ? `<button class="hb" data-h="${f}U" aria-label="Floor ${f} up">▲</button>` : '<span style="width:22px"></span>'}${f > 0 ? `<button class="hb" data-h="${f}D" aria-label="Floor ${f} down">▼</button>` : ''}</div>`; }).join('')}</div>` +
      cars.map(c => `<div class="shaft" data-shaft="${c.id}"><div class="car" data-car="${c.id}"><div class="d"></div><div class="gap"></div><div class="d"></div><div class="lab"></div></div></div>`).join('');

    function render() {
      cars.forEach(c => {
        const el = q(`.car[data-car="${c.id}"]`);
        el.style.transform = `translateY(${-c.floor * 38}px)`;
        el.classList.toggle('open', c.doors > 0);
        el.classList.toggle('sel', c.id === sel);
        el.querySelector('.lab').textContent = `E${c.id} ${dirArrow(c.dir)}`;
      });
      host.querySelectorAll('.hb').forEach(b => b.classList.toggle('on', calls.has(b.dataset.h)));
      q('#el-c').innerHTML = cars.map(c => `<div class="ec ${c.id === sel ? 'sel' : ''}" data-pick="${c.id}"><h4><span>Car E${c.id}</span><span>floor ${c.floor} ${dirArrow(c.dir)} ${c.dir}</span></h4>
        <div class="q">upStops = {<b>${[...c.up].sort((a, b) => a - b).join(', ')}</b>}<br>downStops = {<b>${[...c.down].sort((a, b) => b - a).join(', ')}</b>}${c.doors ? '<br>doors open' : ''}</div>
        ${c.id === sel ? `<div class="pad">${Array.from({ length: N }, (_, f) => `<button data-f="${f}" class="${c.up.has(f) || c.down.has(f) ? 'on' : ''}">${f}</button>`).join('')}</div>` : ''}</div>`).join('');
    }
    function addStop(c, f, why) {
      if (f > c.floor) c.up.add(f); else if (f < c.floor) c.down.add(f); else { c.doors = 2; clearCalls(c); }
      T.call('Elevator', `E${c.id}.addStop(${f})`, f > c.floor ? `${f} > ${c.floor} → upStops` : f < c.floor ? `${f} < ${c.floor} → downStops` : 'already here: doors open', '');
    }
    function clearCalls(c) { for (const [k, v] of calls) if (v === c.id && parseInt(k) === c.floor) calls.delete(k); }
    function cost(c, f, d) {
      const dist = Math.abs(c.floor - f);
      if (c.dir === 'IDLE') return [dist, 'idle'];
      const onWay = (c.dir === 'UP' && f >= c.floor && d === 'UP') || (c.dir === 'DOWN' && f <= c.floor && d === 'DOWN');
      return onWay ? [dist, 'on the way'] : [dist + 2 * N, 'must turn: +' + 2 * N];
    }
    function hallCall(key) {
      if (calls.has(key)) return;
      const f = parseInt(key), d = key.endsWith('U') ? 'UP' : 'DOWN';
      T.call('ElevatorSystem', `hallCall(${f}, ${d})`, 'asks the strategy which car answers');
      let best;
      if (strategy === 'nearest') {
        const cs = cars.map(c => [c, ...cost(c, f, d)]);
        best = cs.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
        T.call('NearestCarStrategy', 'select(cars, call)', cs.map(([c, v, why]) => `E${c.id}=${v} (${why})`).join(', ') + ` → E${best.id}`, 'ok');
      } else {
        const load = c => c.up.size + c.down.size;
        best = cars.reduce((a, b) => (load(b) < load(a) || (load(b) === load(a) && Math.abs(b.floor - f) < Math.abs(a.floor - f)) ? b : a));
        T.call('LeastLoadStrategy', 'select(cars, call)', cars.map(c => `E${c.id} has ${load(c)}`).join(', ') + ` → E${best.id}`, 'ok');
      }
      calls.set(key, best.id);
      addStop(best, f);
      render();
    }
    function step(c) {
      if (c.doors > 0) { c.doors--; return; }
      if (c.dir === 'IDLE') {
        if (c.up.size) c.dir = 'UP'; else if (c.down.size) c.dir = 'DOWN'; else return;
        T.call('Elevator', `E${c.id}.step()`, `idle → ${c.dir}`, 'st');
      }
      if (c.dir === 'UP') {
        if (!c.up.size) { const nd = c.down.size ? 'DOWN' : 'IDLE'; T.call('Elevator', `E${c.id}.step()`, `no stops above ${c.floor}: LOOK reverses → ${nd}`, 'st'); c.dir = nd; return; }
        c.floor++;
        if (c.up.has(c.floor)) { c.up.delete(c.floor); c.doors = 2; clearCalls(c); T.call('Elevator', `E${c.id}.step()`, `arrive ${c.floor} going up: erase from upStops, doors open`, 'ok'); }
      } else {
        if (!c.down.size) { const nd = c.up.size ? 'UP' : 'IDLE'; T.call('Elevator', `E${c.id}.step()`, `no stops below ${c.floor}: LOOK reverses → ${nd}`, 'st'); c.dir = nd; return; }
        c.floor--;
        if (c.down.has(c.floor)) { c.down.delete(c.floor); c.doors = 2; clearCalls(c); T.call('Elevator', `E${c.id}.step()`, `arrive ${c.floor} going down: erase from downStops, doors open`, 'ok'); }
      }
    }
    host.addEventListener('click', e => {
      const h = e.target.closest('[data-h]'); if (h) return hallCall(h.dataset.h);
      const f = e.target.closest('[data-f]');
      if (f) { const c = cars[sel], fl = +f.dataset.f; T.call('ElevatorSystem', `carCall(${c.id}, ${fl})`, 'inside a car: no strategy needed'); addStop(c, fl); render(); return; }
      const p = e.target.closest('[data-pick],[data-car]'); if (p) { sel = +(p.dataset.pick ?? p.dataset.car); render(); return; }
      const s = e.target.closest('[data-s]');
      if (s) { strategy = s.dataset.s; host.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', b === s)); T.call('ElevatorSystem', `setStrategy(new ${strategy === 'nearest' ? 'NearestCarStrategy' : 'LeastLoadStrategy'})`, 'swapped at runtime', 'st'); return; }
      const x = e.target.closest('[data-x]');
      if (x?.dataset.x === 'auto') { auto = !auto; x.setAttribute('aria-pressed', auto); x.textContent = 'Auto traffic: ' + (auto ? 'on' : 'off'); }
      if (x?.dataset.x === 'rush') { [2, 3, 5, 6, 8].forEach((fl, i) => T.later(i * 250, () => hallCall(fl + 'D'))); T.later(1300, () => hallCall('0U')); }
    });
    T.every(600, () => {
      cars.forEach(step);
      render();
      // passengers who boarded at a hall call press a destination
    });
    T.every(2600, () => {
      if (!auto) return;
      const f = Math.random() * N | 0, d = f === 0 ? 'U' : f === N - 1 ? 'D' : Math.random() < .5 ? 'U' : 'D';
      if (Math.random() < .6) hallCall(f + d);
      else { const c = cars[Math.random() * CARS | 0]; const fl = Math.random() * N | 0; T.call('ElevatorSystem', `carCall(${c.id}, ${fl})`, 'a passenger presses a floor'); addStop(c, fl); }
    });
    // open mid-use
    cars[0].up.add(6); cars[0].dir = 'UP';
    cars[2].down.add(3); cars[2].down.add(1); cars[2].dir = 'DOWN';
    render();
  }
});
}
