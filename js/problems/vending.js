{
const can = (c, c2) => `<svg viewBox="0 0 30 50" width="26" height="44"><rect x="3" y="4" width="24" height="44" rx="5" fill="${c}"/><rect x="5" y="2" width="20" height="4" rx="2" fill="#c9ced3"/><rect x="3" y="18" width="24" height="12" fill="${c2}"/><rect x="6" y="8" width="3" height="36" rx="1.5" fill="#ffffff40"/></svg>`;
const bottle = (c, c2) => `<svg viewBox="0 0 30 50" width="26" height="44"><rect x="11" y="1" width="8" height="6" rx="1" fill="${c2}"/><path d="M11 7h8l4 8v31a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V15z" fill="${c}"/><rect x="7" y="22" width="16" height="11" fill="${c2}"/></svg>`;
const bag = (c, c2) => `<svg viewBox="0 0 30 50" width="28" height="44"><path d="M3 4h24l-2 6 2 32-2 6H5l-2-6 2-32z" fill="${c}"/><circle cx="15" cy="25" r="7" fill="${c2}"/></svg>`;
const DRAW = { can, bottle, bag };

LLD.register({
  id: 'vending-machine', code: 'vending', name: 'Vending Machine', accent: '#e4002b', accentInk: '#ffffff',
  short: 'Coins in, snack out, correct change back. The textbook State pattern.',
  tagline: 'The same button does different things depending on what has happened so far. The State pattern turns that tangle of if/else into one small class per state.',
  concepts: ['State', 'Greedy change', 'Escrow', 'Inventory', 'Illegal transitions'],
  art: `<svg viewBox="0 0 240 150"><rect x="64" y="6" width="112" height="140" rx="10" fill="#b8001f"/><rect x="72" y="14" width="66" height="96" rx="5" fill="#13202a"/>
    ${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${78 + c * 20}" y="${20 + r * 30}" width="12" height="22" rx="3" fill="${['#ffc928', '#2bb3ff', '#f2f2f2'][(r + c) % 3]}"/><rect x="${76 + c * 20}" y="${43 + r * 30}" width="16" height="2" fill="#6b7a85"/>`).join('')).join('')}
    <rect x="144" y="16" width="26" height="14" rx="2" fill="#0d1f14"/><rect x="146" y="20" width="14" height="3" fill="#7dff9e"/>${[0, 1, 2].map(r => [0, 1].map(c => `<rect x="${146 + c * 12}" y="${36 + r * 11}" width="9" height="8" rx="2" fill="#f2f2f2"/>`).join('')).join('')}
    <circle cx="157" cy="84" r="6" fill="#ffc928"/><rect x="72" y="118" width="66" height="18" rx="3" fill="#0a0d10"/><rect x="144" y="118" width="26" height="18" rx="3" fill="#0a0d10"/></svg>`,
  req: {
    lead: 'A snack machine that takes coins and notes, lets the customer pick a slot, dispenses it and returns change using the coins it actually holds.',
    fn: ['Accept coins and notes of Rs 1, 2, 5, 10, 20 and 50; reject anything else', 'Select a product by slot code (A1...C3)', 'Dispense when paid enough, return change', 'Cancel at any time before dispensing for a full refund', 'Refuse actions that make no sense now (select before paying, pay while dispensing)', 'Go out of service when everything is sold out'],
    nfn: ['Never lose money: if change cannot be made, refund instead of dispensing', 'Adding a state (Maintenance) must not mean editing every method', 'Change uses only coins physically in the box'],
    ent: ['<b>VendingMachine</b>: the context', '<b>State</b> and one class per state', '<b>Inventory</b> of slots and <b>Product</b>s', '<b>CoinBox</b>: coins held, makes change'],
    flow: ['Idle', 'insertCoin', 'HasMoney', 'selectProduct', 'Dispensing', 'makeChange', 'Idle or SoldOut']
  },
  classes: [
    { n: 'State', k: 'abstract', x: 20, y: 20, m: ['name()', 'insertCoin(m, c)', 'selectProduct(m, code)', 'cancel(m)', 'dispense(m)'], step: 'state', r: 'Declares every action. The default body of each rejects the action, so a state only overrides what it allows.' },
    { n: 'VendingMachine', x: 440, y: 20, f: ['state: State*', 'inventory', 'box', 'escrow'], m: ['insertCoin(c)', 'selectProduct(code)', 'cancel()', 'setState(s)'], step: 'machine', r: 'The context. Its public methods contain no if/else on state: each one hands the call to the current state object.' },
    { n: 'Inventory', x: 700, y: 20, f: ['slots: map<code,Slot>'], m: ['has(code)', 'get(code)', 'take(code)'], step: 'inventory', r: 'Slot code to product and quantity.' },
    { n: 'Product', k: 'struct', x: 960, y: 20, f: ['name', 'price'], step: 'money', r: 'What sits in a slot.' },
    { n: 'CoinBox', x: 700, y: 200, f: ['coins: map<int,int>'], m: ['add(d, n)', 'makeChange(amount)'], step: 'inventory', r: 'Counts each denomination. makeChange() runs greedy on a copy of the counts and commits only if it reaches zero.' },
    { n: 'IdleState', x: 20, y: 300, m: ['insertCoin(m, c)'], step: 'states', r: 'Waiting for money. Only insertCoin is allowed.' },
    { n: 'HasMoneyState', x: 215, y: 300, m: ['insertCoin(m, c)', 'selectProduct(m, code)', 'cancel(m)'], step: 'states', r: 'Money in escrow. More coins, a selection or a cancel are all allowed.' },
    { n: 'DispensingState', x: 440, y: 300, m: ['dispense(m)'], step: 'states', r: 'Busy. Commits the coins, makes change, drops the product. Rejects everything else.' },
    { n: 'SoldOutState', x: 650, y: 360, step: 'states', r: 'Nothing left. Overrides nothing, so every action is rejected by the base class.' }
  ],
  edges: [
    ['IdleState', 'State', 'inh'], ['HasMoneyState', 'State', 'inh'], ['DispensingState', 'State', 'inh'], ['SoldOutState', 'State', 'inh'],
    ['VendingMachine', 'State', 'assoc', 'current'], ['VendingMachine', 'Inventory', 'comp'], ['VendingMachine', 'CoinBox', 'comp'], ['Inventory', 'Product', 'comp', '*']
  ],
  patterns: [
    { name: 'State', where: '<code>State</code> + 4 subclasses, <code>VendingMachine::state</code>', why: 'Without it, every method starts with <code>if (state == IDLE) ... else if ...</code>, and adding a state means editing all of them. With it, each state is one class and the machine just delegates.' },
    { name: 'Strategy', icon: 'Strategy', where: '<code>CoinBox::makeChange</code> (could be an interface)', why: 'Greedy works for Indian coins with enough stock. Make it an interface if you need an exact algorithm (dynamic programming) for odd denominations or low stock.' },
    { name: 'Escrow (transaction)', icon: 'Lock', where: '<code>escrow</code> vector', why: 'Coins stay separate until the sale succeeds. On failure or cancel you return the exact coins inserted, so money is never lost.' }
  ],
  steps: [
    { key: 'money', title: 'Money and products', body: `<p>List the accepted denominations largest first: the greedy change algorithm walks them in that order. A <code>Product</code> is just a name and a price.</p>` },
    { key: 'inventory', title: 'Inventory and the coin box', body: `<p><code>Inventory</code> maps a slot code to a product and quantity. <code>CoinBox</code> counts each coin.</p><p><b>Change-making:</b> walk from the largest coin, take as many as fit and as many as you have. Do it on a <b>copy</b>; if the remainder is not zero, fail and leave the real box untouched.</p><div class="tip">Greedy is optimal for canonical systems like 1, 2, 5, 10, 20, 50 with unlimited coins. With limited stock it can fail when a solution exists. Mention dynamic programming as the exact fix.</div>` },
    { key: 'state', title: 'The State interface', body: `<p>Every action the user can take becomes a virtual method. The trick: the <b>default</b> body rejects the action. A state only overrides what is legal in it.</p><p>That is why <code>SoldOutState</code> is empty and still correct.</p>` },
    { key: 'states', title: 'One class per state', body: `<ul><li><b>Idle</b>: accepts a coin and moves to HasMoney.</li><li><b>HasMoney</b>: more coins, select, or cancel.</li><li><b>Dispensing</b>: does the sale; everything else is refused.</li><li><b>SoldOut</b>: refuses everything.</li></ul><p>In C++ the bodies come later because they need the full <code>VendingMachine</code> type. In Python the methods sit right here.</p>` },
    { key: 'machine', title: 'The machine delegates', body: `<p>The context owns one object per state, the inventory, the coin box and the escrow. Its public API is four one-liners: <code>state-&gt;insertCoin(*this, c)</code> and so on.</p><p><code>refresh()</code> chooses Idle or SoldOut after each sale or refund.</p>` },
    { key: 'transitions', title: 'Transitions', body: `<p>Here are the rules, one method each:</p><ul><li>Valid coin in Idle: push to escrow, go to HasMoney.</li><li>Select with enough money: go to Dispensing and dispense.</li><li>Dispense: commit escrow to the box, try <code>makeChange</code>. On failure, undo and refund (never lose money). On success, take the product.</li></ul><div class="tip">Try it: press <b>Low change</b> in the simulation, then pay Rs 50 for a Rs 25 item. The machine refunds instead of short-changing you.</div>`, none: { py: 'In Python these transition methods live inside the state classes in step 4.' } },
    { key: 'main', title: 'Run it', body: `<p>The demo walks through an illegal select, a purchase with change, an exact payment, a cancel, and finally a sold-out machine refusing a coin.</p>` }
  ],
  qa: [
    ['Why not just use an enum and a switch?', 'It works for 2 states. With 4 states and 4 actions that is 16 branches spread over 4 methods, and each new state touches all of them. State classes keep each state\'s rules together and make illegal actions the default.'],
    ['Where do the state objects live?', 'Here the machine owns one of each and switches a pointer, so there is no allocation per transition. States hold no data of their own, so they could also be shared singletons.'],
    ['How do you add a Maintenance mode?', 'Add <code>MaintenanceState</code> that overrides only <code>restock()</code> and <code>exitMaintenance()</code>. No other state changes.'],
    ['What if two people press buttons at once?', 'A physical machine has one user. For a networked kiosk, put a mutex around each public method so a whole transition runs at once.'],
    ['How would you make change optimally with limited coins?', 'Bounded coin change by dynamic programming: dp[amount] = fewest coins, iterating each denomination up to its count. O(amount × total coins), fine for amounts under a few thousand.']
  ],

  sim(host, T) {
    const DEN = [50, 20, 10, 5, 2, 1];
    const prods = [
      ['A1', 'Cola', 40, 3, 'can', '#e4002b', '#f2f2f2'], ['A2', 'Lemon', 35, 2, 'can', '#ffd400', '#1a8f3a'], ['A3', 'Cold coffee', 60, 1, 'can', '#4b2e1f', '#e8c39e'],
      ['B1', 'Water', 20, 4, 'bottle', '#bfe6ff', '#0057ff'], ['B2', 'Juice', 45, 2, 'bottle', '#ff8a00', '#2b9a3e'], ['B3', 'Soda', 30, 0, 'bottle', '#7de0c8', '#0b6b58'],
      ['C1', 'Chips', 25, 3, 'bag', '#ffc928', '#e4002b'], ['C2', 'Nachos', 30, 2, 'bag', '#ff6b00', '#ffd84a'], ['C3', 'Cookies', 50, 1, 'bag', '#2b5bd6', '#f5e6c8']
    ].map(([code, name, price, qty, kind, c1, c2]) => ({ code, name, price, qty, kind, c1, c2 }));
    let box = { 50: 0, 20: 2, 10: 3, 5: 2, 2: 3, 1: 4 };
    let escrow = [], state = 'Idle', keyBuf = '', msg = 'INSERT COINS';
    host.innerHTML = `<style>
      .vmw{display:grid;grid-template-columns:minmax(280px,380px) minmax(0,1fr);gap:18px}
      @media(max-width:720px){.vmw{grid-template-columns:minmax(0,1fr)}}
      .vm{background:linear-gradient(170deg,#ef1238,#b0001d);border-radius:18px;padding:14px;display:grid;grid-template-columns:minmax(0,1fr) 104px;gap:12px;box-shadow:inset 0 -6px 0 #0003}
      .gl{background:linear-gradient(160deg,#21323d,#0d151b);border-radius:10px;padding:10px 8px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 6px;position:relative;overflow:hidden}
      .gl::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 40%,#ffffff14 48%,transparent 56%);pointer-events:none}
      .sl{display:flex;flex-direction:column;align-items:center;color:#e9eef2;border-bottom:3px solid #6b7a85;padding-bottom:3px;min-height:86px;justify-content:flex-end}
      .sl .ps{display:flex;gap:1px;height:46px;align-items:flex-end}
      .sl .ps svg{margin-left:-14px}.sl .ps svg:first-child{margin-left:0}
      .sl small{font:500 13px var(--mono);white-space:nowrap}
      .sl.out .ps{opacity:.25}
      .sl.sel{background:#ffffff1c;border-radius:6px}
      .pn2{display:flex;flex-direction:column;gap:8px}
      .lcd{background:#0b1a10;color:#7dff9e;font:600 13px/1.35 var(--mono);border-radius:6px;padding:7px;min-height:62px;box-shadow:inset 0 0 0 2px #000;text-transform:uppercase;overflow-wrap:anywhere}
      .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
      .kp button{border:0;border-radius:6px;background:#f1f1f1;color:#111;font:600 14px var(--mono);min-height:34px;box-shadow:0 2px 0 #0005}
      .kp button:active{transform:translateY(2px);box-shadow:none}
      .kp .x{grid-column:span 3;background:#ffd400}
      .slot{background:#0a0d10;border-radius:6px;height:16px;box-shadow:inset 0 2px 4px #000}
      .tray{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) 104px;gap:12px}
      .tr{background:#0a0d10;border-radius:8px;height:64px;box-shadow:inset 0 4px 8px #000;display:flex;align-items:flex-end;gap:4px;padding:6px 10px;overflow:hidden}
      .tr svg{animation:drop .6s cubic-bezier(.5,0,.8,1.3)}
      @keyframes drop{from{transform:translateY(-70px) rotate(-30deg);opacity:0}}
      .coinin{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;align-items:center}
      .coin{width:46px;height:46px;border-radius:50%;border:0;font:700 14px var(--disp);display:grid;place-items:center;box-shadow:inset 0 -3px 0 #0003,0 2px 4px #0003}
      .coin.g{background:radial-gradient(circle at 35% 30%,#ffe58a,#d9a400);color:#4a3600}
      .coin.s{background:radial-gradient(circle at 35% 30%,#f4f6f8,#a9b1b9);color:#333}
      .coin.n{width:64px;border-radius:8px;background:linear-gradient(135deg,#bfe3c4,#6fae7a);color:#173d1f}
      .coin.bad{background:repeating-linear-gradient(45deg,#ddd,#ddd 4px,#bbb 4px,#bbb 8px);color:#600}
      .ch{display:flex;flex-wrap:wrap;gap:3px;align-content:flex-end}
      .ch i{width:20px;height:20px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe58a,#d9a400);font:700 9px var(--mono);display:grid;place-items:center;color:#4a3600;font-style:normal;animation:drop .5s}
      .side{display:grid;gap:12px;align-content:start}
      .side h3{font-size:16px;margin-bottom:4px}
      .cb{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;text-align:center;font-size:14px}
      .cb div{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:4px 0}
      .cb b{display:block;font:600 17px var(--disp)}
      .cb small{color:var(--mute);font-size:13px}
      .esc{font:14px var(--mono);color:var(--mute)}
    </style>
    <div class="vmw">
      <div>
        <div class="vm">
          <div class="gl" id="vm-g"></div>
          <div class="pn2"><div class="lcd" id="vm-l"></div><div class="kp">${['A', 'B', 'C', '1', '2', '3'].map(k => `<button data-k="${k}">${k}</button>`).join('')}<button class="x" data-k="X">Cancel</button></div><div class="slot" title="Coin slot"></div></div>
          <div class="tray"><div class="tr" id="vm-t" aria-label="Product tray"></div><div class="tr ch" id="vm-c" aria-label="Change tray"></div></div>
        </div>
        <div class="coinin"><b style="margin-right:4px">Insert:</b>${DEN.slice().reverse().map(d => `<button class="coin ${d >= 20 ? 'n' : d >= 5 ? 'g' : 's'}" data-c="${d}">₹${d}</button>`).join('')}<button class="coin bad" data-c="3" title="A fake coin">₹3?</button></div>
      </div>
      <div class="side">
        <div><h3>Current state</h3><div id="vm-f"></div></div>
        <div><h3>Coin box <small style="color:var(--mute);font-weight:400">(greedy change uses only these)</small></h3><div class="cb" id="vm-b"></div></div>
        <div class="esc" id="vm-e"></div>
        <div class="ctl"><button class="btn sm" data-a="low">Low change</button><button class="btn sm" data-a="fill">Refill coins</button><button class="btn sm" data-a="stock">Restock</button><button class="btn sm" data-a="empty">Sell out all</button></div>
        <p class="hint" style="margin:0">Type a slot on the keypad (letter, then number). Try selecting before paying, inserting the fake ₹3, or paying ₹50 for chips after pressing Low change.</p>
      </div>
    </div>`;
    const q = s => host.querySelector(s);
    const fsm = T.fsm(q('#vm-f'), {
      w: 460, h: 250, bw: 118,
      nodes: [{ id: 'Idle', label: 'Idle', x: 80, y: 50 }, { id: 'HasMoney', label: 'HasMoney', x: 380, y: 50 }, { id: 'Dispensing', label: 'Dispensing', x: 380, y: 200 }, { id: 'SoldOut', label: 'SoldOut', x: 80, y: 200 }],
      edges: [{ from: 'Idle', to: 'HasMoney', label: 'insertCoin', bend: -22 }, { from: 'HasMoney', to: 'Idle', label: 'cancel', bend: -22, dy: 6 }, { from: 'HasMoney', to: 'Dispensing', label: 'selectProduct' },
        { from: 'Dispensing', to: 'Idle', label: 'done' }, { from: 'Dispensing', to: 'SoldOut', label: 'last item sold' }, { from: 'SoldOut', to: 'Idle', label: 'restock' }]
    });
    const sum = () => escrow.reduce((a, b) => a + b, 0);
    function render() {
      q('#vm-g').innerHTML = prods.map(p => `<div class="sl ${p.qty ? '' : 'out'} ${keyBuf && p.code.startsWith(keyBuf) ? 'sel' : ''}"><div class="ps">${p.qty ? Array.from({ length: Math.min(p.qty, 3) }, () => DRAW[p.kind](p.c1, p.c2)).join('') : DRAW[p.kind](p.c1, p.c2)}</div><small>${p.code} ₹${p.price}</small></div>`).join('');
      q('#vm-l').innerHTML = `${LLD.esc(msg)}<br>BAL ₹${sum()}${keyBuf ? ' · ' + keyBuf + '_' : ''}`;
      q('#vm-b').innerHTML = DEN.map(d => `<div><small>₹${d}</small><b>${box[d]}</b></div>`).join('');
      q('#vm-e').textContent = `escrow: [${escrow.join(', ')}]  ·  state object: ${state}State`;
      fsm.set(state);
    }
    function setState(s) {
      if (s === state) return;
      T.call('VendingMachine', `setState(${s})`, `${state} → ${s}`, 'st');
      state = s; render();
    }
    const reject = (action) => { T.call(state + 'State', action, `not allowed in ${state}: base State rejects it`, 'bad'); T.toast(`${action.split('(')[0]}() not allowed while ${state}`, true); };
    const refresh = () => setState(prods.every(p => !p.qty) ? 'SoldOut' : 'Idle');
    const giveChange = coins => { const c = q('#vm-c'); c.innerHTML = coins.map(d => `<i>${d}</i>`).join(''); };

    function insertCoin(c) {
      T.call('VendingMachine', `insertCoin(${c})`, 'delegates to current state');
      if (state !== 'Idle' && state !== 'HasMoney') return reject(`insertCoin(m, ${c})`);
      if (!DEN.includes(c)) { T.call(state + 'State', `insertCoin(m, ${c})`, 'not a valid denomination: coin falls to the change tray', 'bad'); giveChange([c]); msg = 'COIN REJECTED'; render(); return; }
      escrow.push(c);
      T.call(state + 'State', `insertCoin(m, ${c})`, `held in escrow, balance = ${sum()}`);
      msg = 'SELECT ITEM';
      if (state === 'Idle') setState('HasMoney'); else render();
    }
    function select(code) {
      T.call('VendingMachine', `selectProduct("${code}")`, 'delegates to current state');
      if (state !== 'HasMoney') { msg = state === 'Idle' ? 'INSERT COINS FIRST' : msg; render(); return reject(`selectProduct(m, "${code}")`); }
      const p = prods.find(x => x.code === code);
      T.call('Inventory', `has("${code}")`, p && p.qty ? `qty ${p.qty} → true` : 'false', p && p.qty ? '' : 'bad');
      if (!p || !p.qty) { msg = `${code} SOLD OUT`; render(); return; }
      if (sum() < p.price) { T.call('HasMoneyState', `selectProduct(m, "${code}")`, `price ${p.price} > balance ${sum()}: stay in HasMoney`, 'bad'); msg = `ADD ₹${p.price - sum()}`; render(); return; }
      T.call('HasMoneyState', `selectProduct(m, "${code}")`, `paid ${sum()} ≥ ${p.price}`);
      setState('Dispensing');
      dispense(p);
    }
    function dispense(p) {
      T.call('DispensingState', 'dispense(m)', `commit escrow [${escrow.join(', ')}] into the coin box`);
      escrow.forEach(c => box[c]++);
      let due = sum() - p.price;
      const stock = { ...box }, out = [];
      for (const d of DEN) { const use = Math.min(stock[d], Math.floor(due / d)); for (let i = 0; i < use; i++) out.push(d); stock[d] -= use; due -= use * d; }
      if (due !== 0) {
        escrow.forEach(c => box[c]--);
        T.call('CoinBox', `makeChange(${sum() - p.price})`, `greedy stuck with ${due} left: fail, box untouched`, 'bad');
        T.call('DispensingState', 'dispense(m)', `undo commit, refund ${sum()}: never short-change`, 'bad');
        msg = 'EXACT CHANGE ONLY';
        giveChange(escrow.slice());
        T.toast('Cannot make change: full refund', true);
      } else {
        box = stock;
        const parts = DEN.map(d => [d, out.filter(x => x === d).length]).filter(x => x[1]).map(([d, n]) => `${n}×${d}`).join(' + ');
        T.call('CoinBox', `makeChange(${sum() - p.price})`, out.length ? `greedy: ${parts}` : 'exact money, no change', 'ok');
        T.call('Inventory', `take("${p.code}")`, `${p.name} qty ${p.qty} → ${p.qty - 1}`);
        p.qty--;
        msg = `ENJOY ${p.name}`;
        q('#vm-t').innerHTML = DRAW[p.kind](p.c1, p.c2);
        giveChange(out);
      }
      escrow = [];
      render();
      T.later(1100, () => { refresh(); if (state === 'Idle') { msg = 'INSERT COINS'; render(); } else if (state === 'SoldOut') { msg = 'SOLD OUT'; render(); } });
    }
    function cancel() {
      T.call('VendingMachine', 'cancel()', 'delegates to current state');
      if (state !== 'HasMoney') return reject('cancel(m)');
      T.call('HasMoneyState', 'cancel(m)', `refund the exact escrow coins [${escrow.join(', ')}]`, 'ok');
      giveChange(escrow); escrow = []; msg = 'REFUNDED';
      refresh();
      render();
    }

    host.addEventListener('click', e => {
      const c = e.target.closest('[data-c]'); if (c) return insertCoin(+c.dataset.c);
      const k = e.target.closest('[data-k]');
      if (k) {
        const v = k.dataset.k;
        if (v === 'X') { keyBuf = ''; return cancel(); }
        if (/[ABC]/.test(v)) keyBuf = v;
        else if (keyBuf) { const code = keyBuf + v; keyBuf = ''; render(); return select(code); }
        render(); return;
      }
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'low') { box = { 50: 0, 20: 0, 10: 0, 5: 0, 2: 1, 1: 1 }; T.call('CoinBox', 'state reset', 'only ₹2 ×1 and ₹1 ×1 left', 'st'); }
      if (a.dataset.a === 'fill') { box = { 50: 2, 20: 5, 10: 8, 5: 8, 2: 10, 1: 10 }; T.call('CoinBox', 'add(...)', 'refilled for change', 'st'); }
      if (a.dataset.a === 'stock') { prods.forEach(p => (p.qty = 3)); T.call('Inventory', 'add(...)', 'every slot refilled to 3'); if (state === 'SoldOut') { T.call('SoldOutState', 'restock', 'operator action'); setState('Idle'); msg = 'INSERT COINS'; } }
      if (a.dataset.a === 'empty') { if (state === 'Dispensing') return; prods.forEach(p => (p.qty = 0)); if (escrow.length) { giveChange(escrow); escrow = []; } refresh(); msg = 'SOLD OUT'; }
      render();
    });
    render();
    T.call('VendingMachine', 'constructed', 'starts in IdleState; 9 slots loaded', 'st');
  }
});
}
