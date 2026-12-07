{
LLD.register({
  id: 'atm', code: 'atm', name: 'ATM', accent: '#0057ff', accentInk: '#ffffff',
  short: 'Card, PIN, cash. State machine plus a chain of note dispensers.',
  tagline: 'Two patterns carry the whole design: a State machine decides what the buttons mean right now, and a Chain of Responsibility hands out notes from the largest cassette down.',
  concepts: ['State', 'Chain of Responsibility', 'PIN lockout', 'Dry run before commit'],
  art: `<svg viewBox="0 0 240 150"><rect x="50" y="6" width="140" height="140" rx="12" fill="#0a3fc0"/><rect x="62" y="18" width="116" height="62" rx="6" fill="#0b1220"/><rect x="70" y="28" width="60" height="6" rx="2" fill="#7aa8ff"/><rect x="70" y="42" width="40" height="5" rx="2" fill="#3b5aa6"/><rect x="70" y="52" width="48" height="5" rx="2" fill="#3b5aa6"/><rect x="70" y="62" width="34" height="5" rx="2" fill="#3b5aa6"/>
    ${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<rect x="${66 + c * 17}" y="${88 + r * 12}" width="13" height="9" rx="2" fill="#e8edf7"/>`).join('')).join('')}
    <rect x="128" y="90" width="44" height="6" rx="3" fill="#0b1220"/><rect x="134" y="80" width="30" height="16" rx="2" fill="#ffc928" transform="rotate(-8 149 88)"/>
    <rect x="124" y="118" width="52" height="8" rx="3" fill="#0b1220"/>${[0, 1, 2].map(i => `<rect x="${130 + i * 4}" y="${110 - i * 6}" width="40" height="18" rx="2" fill="#9fd3a8" stroke="#3f7a4b" transform="rotate(${-6 + i * 5} 150 120)"/>`).join('')}</svg>`,
  req: {
    lead: 'A cash machine that reads a card, checks the PIN with the bank, and lets the customer check balance, deposit and withdraw notes.',
    fn: ['Insert card; reject unknown or blocked cards', 'Verify PIN with the bank; block the card after 3 wrong tries', 'Show balance, deposit, withdraw in multiples of 100', 'Pay out with the largest notes first from the notes physically loaded', 'Refuse an amount the cassettes cannot pay exactly', 'Eject the card and return to idle'],
    nfn: ['Never debit the account unless the notes can be paid', 'Buttons mean different things in different states', 'Adding a Rs 200 cassette or removing Rs 2000 must not change dispensing code'],
    ent: ['<b>ATM</b> (context)', '<b>ATMState</b>: Idle, HasCard, Authenticated', '<b>Bank</b> with accounts', '<b>NoteDispenser</b>: one per note value, linked as a chain'],
    flow: ['Idle', 'insertCard', 'HasCard', 'enterPin (3 tries)', 'Authenticated', 'withdraw → chain', 'eject → Idle']
  },
  classes: [
    { n: 'ATMState', k: 'abstract', x: 20, y: 20, m: ['insertCard(atm, card)', 'enterPin(atm, pin)', 'checkBalance(atm)', 'withdraw(atm, amt)', 'deposit(atm, amt)', 'eject(atm)'], step: 'state', r: 'All six user actions, each rejecting by default. Concrete states override only what they allow.' },
    { n: 'ATM', x: 420, y: 20, f: ['state: ATMState*', 'bank: Bank&', 'card', 'n2000..n100'], m: ['insertCard(card)', 'enterPin(pin)', 'withdraw(amt)', 'setState(s)'], step: 'atm', r: 'The context. Owns the state objects and the dispenser chain, and delegates every button press to the current state.' },
    { n: 'Bank', x: 700, y: 20, f: ['accounts'], m: ['verifyPin(card, pin)', 'balance(card)', 'debit(card, amt)', 'credit(card, amt)'], step: 'bank', r: 'Source of truth for PINs, balances and blocks. The ATM never stores any of them.' },
    { n: 'Account', k: 'struct', x: 990, y: 20, f: ['pin', 'balance', 'failedPins', 'blocked'], step: 'bank', r: 'One account per card in this simplified model.' },
    { n: 'IdleState', x: 20, y: 300, m: ['insertCard(atm, card)'], step: 'state', r: 'No card. Only insertCard is allowed.' },
    { n: 'HasCardState', x: 225, y: 300, m: ['enterPin(atm, pin)', 'eject(atm)'], step: 'state', r: 'Card inside, PIN not verified. Three wrong PINs block the card and keep it.' },
    { n: 'AuthenticatedState', x: 430, y: 330, m: ['checkBalance(atm)', 'withdraw(atm, amt)', 'deposit(atm, amt)', 'eject(atm)'], step: 'state', r: 'PIN verified. The money operations live here and nowhere else.' },
    { n: 'NoteDispenser', x: 720, y: 280, f: ['note', 'count', 'next: NoteDispenser*'], m: ['setNext(n)', 'canDispense(amt)', 'dispense(amt, out)'], step: 'chain', r: 'One cassette. Pays as many of its notes as fit and passes the remainder to next. canDispense() is a dry run of the same walk.' }
  ],
  edges: [
    ['IdleState', 'ATMState', 'inh'], ['HasCardState', 'ATMState', 'inh'], ['AuthenticatedState', 'ATMState', 'inh'],
    ['ATM', 'ATMState', 'assoc', 'current'], ['ATM', 'Bank', 'assoc'], ['Bank', 'Account', 'comp', '*'], ['ATM', 'NoteDispenser', 'comp', 'chain head']
  ],
  patterns: [
    { name: 'State', where: '<code>ATMState</code>, <code>IdleState</code>, <code>HasCardState</code>, <code>AuthenticatedState</code>', why: 'The keypad means "PIN digit" in one state and "amount" in another, and withdraw is illegal until the PIN is right. One class per state keeps each rule in one place.' },
    { name: 'Chain of Responsibility', where: '<code>NoteDispenser::next</code>', why: 'Each cassette handles what it can and passes the rest on. Adding a Rs 200 cassette is one more link, with no change to dispensing logic.' },
    { name: 'Dry run, then commit', icon: 'Lock', where: '<code>canDispense()</code> before <code>debit()</code>', why: 'If you debit first and then find the cassettes cannot pay 300 with only 2000s left, the customer loses money. Check the whole chain without touching it, then debit, then dispense.' }
  ],
  steps: [
    { key: 'bank', title: 'The bank holds the truth', body: `<p>The ATM is a terminal. PINs, balances, failed attempts and blocks all live at the bank. <code>verifyPin</code> resets the counter on success and blocks the card on the third failure.</p><div class="tip">Real ATMs never send the PIN in clear: it is encrypted in the PIN pad and checked by the bank's hardware security module.</div>` },
    { key: 'chain', title: 'A chain of note dispensers', body: `<p>Each <code>NoteDispenser</code> owns one note value and a count. To pay 4700 with 2000 → 500 → 200 → 100:</p><ul><li>2000: take min(count, 4700/2000) = 2, pass 700</li><li>500: take 1, pass 200</li><li>200: take 1, done</li></ul><p><code>canDispense</code> walks the same chain <b>without changing counts</b>. Watch the cassettes light up in the simulation.</p><div class="tip">Greedy over limited notes can say no when a mix exists (600 with notes 500 ×1 and 200 ×3). Mention this edge case and the DP fix.</div>` },
    { key: 'state', title: 'States and their actions', body: `<p>The base class rejects all six actions. <b>Idle</b> accepts a card, <b>HasCard</b> accepts a PIN or eject, <b>Authenticated</b> accepts the money operations and eject.</p><p>Try pressing a menu button before inserting a card: the trace shows the base class refusing it.</p>` },
    { key: 'atm', title: 'The ATM context', body: `<p>The ATM owns one object of each state, a reference to the bank, the inserted card and the four cassettes linked head to tail in the constructor: <code>n2000.setNext(&amp;n500)-&gt;setNext(&amp;n200)-&gt;setNext(&amp;n100)</code>.</p><p>Each public method is one line that forwards to the state.</p>`, none: { py: 'In Python the ATM class comes last, after the states, because nothing needs to be declared ahead.' } },
    { key: 'transitions', title: 'Transitions and the withdraw rule', body: `<p>The withdraw order is the heart of the design:</p><ol><li>Validate amount: positive, multiple of 100.</li><li>Check balance at the bank.</li><li><b>Dry run</b> the chain.</li><li>Debit the account.</li><li>Dispense the notes.</li></ol><p>Any failure before step 4 leaves both the account and the cassettes untouched.</p>`, none: { py: 'In Python these methods sit inside the state classes in step 3.' } },
    { key: 'main', title: 'Run it', body: `<p>The demo tries to withdraw with no card, logs in after one wrong PIN, withdraws 4700, tries 150, then shows a card being retained after three wrong PINs.</p>` }
  ],
  qa: [
    ['What if the cash jams after the account is debited?', 'Record the transaction as PENDING before dispensing. The dispenser reports how many notes actually left; if short, the ATM sends a reversal for the difference. Reconciliation at end of day catches the rest.'],
    ['How do you add a daily withdrawal limit?', 'It is a bank rule, so the bank checks it in <code>debit</code> (sum of today\'s withdrawals + amount ≤ limit). The ATM just shows the refusal.'],
    ['Why not let the ATM cache the balance?', 'The same account can be used at another ATM, online or by a card payment at the same time. Only the bank can serialise those.'],
    ['How do you support a session timeout?', 'A timer in HasCard and Authenticated that calls <code>eject()</code> after 30 seconds of no input. With the State pattern it is one more transition in two classes.'],
    ['Where would you add receipts or SMS alerts?', 'Make the ATM publish TransactionCompleted events to observers: a ReceiptPrinter and an SmsNotifier. Neither the states nor the bank need to know.']
  ],

  sim(host, T) {
    const bank = { '4111': { name: 'Asha', pin: '1234', bal: 10000, fails: 0, blocked: false, c: '#ffc928' }, '5222': { name: 'Ravi', pin: '0000', bal: 1200, fails: 0, blocked: false, c: '#d9dde5' } };
    const cas = [[2000, 3], [500, 6], [200, 5], [100, 10]].map(([note, count]) => ({ note, count }));
    let state = 'Idle', card = null, screen = 'idle', input = '', msg = '';
    host.innerHTML = `<style>
      .atw{display:grid;grid-template-columns:minmax(290px,380px) minmax(0,1fr);gap:18px}
      @media(max-width:760px){.atw{grid-template-columns:minmax(0,1fr)}}
      .atm{background:linear-gradient(170deg,#1a63ff,#003bb8);border-radius:18px;padding:14px;box-shadow:inset 0 -6px 0 #0003}
      .scr{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:6px;align-items:stretch}
      .sk{display:grid;gap:6px;align-content:space-around}
      .sk button{height:38px;border:0;border-radius:6px;background:#d6deeb;box-shadow:0 2px 0 #0005;font-size:18px;color:#0b1220}
      .disp{background:#0b1220;color:#dfe8ff;border-radius:8px;min-height:200px;padding:12px;font:14px/1.4 var(--mono);display:flex;flex-direction:column;box-shadow:inset 0 0 0 3px #000}
      .disp h4{margin:0 0 8px;font:600 15px var(--disp);color:#7aa8ff}
      .disp .row2{display:flex;justify-content:space-between;margin:7px 0;gap:6px}
      .disp .big{font:600 24px var(--mono);letter-spacing:.12em;margin:10px 0;color:#fff}
      .disp .m{margin-top:auto;color:#ffc928;min-height:1.4em}
      .lower{display:grid;grid-template-columns:minmax(0,1fr) 120px;gap:12px;margin-top:12px}
      .kp2{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
      .kp2 button{min-height:38px;border:0;border-radius:6px;background:#eef1f6;font:600 15px var(--mono);box-shadow:0 2px 0 #0005;color:#0b1220}
      .kp2 .c{background:#ff5a5a;color:#fff}.kp2 .e{background:#29b45c;color:#fff}.kp2 .k{background:#ffc928}
      .slots{display:grid;gap:10px;align-content:start}
      .cslot{background:#0b1220;border-radius:5px;height:12px;position:relative}
      .cash{background:#0b1220;border-radius:6px;height:58px;position:relative;overflow:hidden;display:flex;justify-content:center;align-items:flex-end}
      .note{width:76px;height:34px;border-radius:3px;position:absolute;bottom:6px;font:700 12px var(--mono);display:grid;place-items:center;animation:out .6s ease-out both;border:1px solid #0004}
      @keyframes out{from{transform:translateY(40px)}}
      .cards{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
      .card{width:136px;height:84px;border-radius:10px;border:0;text-align:left;padding:10px;font:600 13px var(--mono);color:#1b1b1b;position:relative;box-shadow:0 3px 8px #0003;transition:transform .3s}
      .card:hover{transform:translateY(-3px)}
      .card i{position:absolute;left:10px;top:30px;width:24px;height:18px;border-radius:4px;background:linear-gradient(135deg,#e7c36a,#b08a2e)}
      .card span{position:absolute;bottom:8px;left:10px}
      .card.in{opacity:.3;transform:translateY(-10px) scale(.95)}
      .card.blk::after{content:"BLOCKED";position:absolute;inset:0;display:grid;place-items:center;background:#c8243bcc;color:#fff;border-radius:10px}
      .side2{display:grid;gap:14px;align-content:start}
      .side2 h3{font-size:16px;margin-bottom:6px}
      .chain{display:flex;align-items:stretch;gap:0}
      .cs{flex:1 1 0;background:var(--card);border:2px solid var(--line);border-radius:10px;padding:8px;text-align:center;transition:border-color .3s,background .3s}
      .cs b{display:block;font:600 18px var(--disp)}
      .cs small{color:var(--mute);font-size:13px;display:block}
      .cs .tk2{font:600 13px var(--mono);color:var(--acc);min-height:1.4em}
      .cs.on{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 12%,var(--card))}
      .arrow{display:grid;place-items:center;padding:0 2px;color:var(--mute);font-size:18px}
      .acct{font-size:14px;color:var(--mute)}
    </style>
    <div class="atw">
      <div>
        <div class="atm">
          <div class="scr"><div class="sk">${[0, 1, 2].map(i => `<button data-sk="L${i}" aria-label="Left key ${i + 1}">▸</button>`).join('')}</div><div class="disp" id="at-d"></div><div class="sk">${[0, 1, 2].map(i => `<button data-sk="R${i}" aria-label="Right key ${i + 1}">◂</button>`).join('')}</div></div>
          <div class="lower">
            <div class="kp2">${'123456789'.split('').map(k => `<button data-n="${k}">${k}</button>`).join('')}<button class="c" data-n="C">Cancel</button><button data-n="0">0</button><button class="e" data-n="E">Enter</button></div>
            <div class="slots"><div class="cslot" title="Card slot"></div><div class="cash" id="at-c" title="Cash slot"></div></div>
          </div>
        </div>
        <div class="cards" id="at-k"></div>
      </div>
      <div class="side2">
        <div><h3>State machine</h3><div id="at-f"></div></div>
        <div><h3>Cash chain: each cassette pays what it can, passes the rest</h3><div class="chain" id="at-ch"></div></div>
        <div class="acct" id="at-a"></div>
        <p class="hint" style="margin:0">Tap a card to insert it. Asha's PIN is 1234, Ravi's is 0000. Try a wrong PIN three times, or withdraw 300 after the Rs 100 and 200 cassettes run low.</p>
      </div>
    </div>`;
    const q = s => host.querySelector(s);
    const fsm = T.fsm(q('#at-f'), {
      w: 460, h: 230, bw: 140,
      nodes: [{ id: 'Idle', label: 'Idle', x: 90, y: 50 }, { id: 'HasCard', label: 'HasCard', x: 370, y: 50 }, { id: 'Authenticated', label: 'Authenticated', x: 230, y: 185 }],
      edges: [{ from: 'Idle', to: 'HasCard', label: 'insertCard', bend: -18 }, { from: 'HasCard', to: 'Idle', label: 'eject / 3 bad PINs', bend: -18, dy: 8 }, { from: 'HasCard', to: 'Authenticated', label: 'PIN ok', bend: 0 }, { from: 'Authenticated', to: 'Idle', label: 'eject', bend: 0 }]
    });
    const NC = { 2000: '#e7a3c4', 500: '#b9c0b0', 200: '#f3c26b', 100: '#c4b0e8' };
    const menus = {
      menu: [['L0', 'Balance'], ['L1', 'Withdraw'], ['L2', 'Deposit 1000'], ['R2', 'Eject card']],
      wd: [['L0', '500'], ['L1', '2000'], ['L2', '4700'], ['R0', '300'], ['R1', 'Other amount'], ['R2', 'Back']]
    };
    function render() {
      const acc = card && bank[card];
      let body = '';
      if (screen === 'idle') body = `<h4>Welcome</h4><div>Insert your card</div><div style="margin-top:14px;color:#7a8aa8">Tap a card below</div>`;
      else if (screen === 'pin') body = `<h4>Hello ${acc.name}</h4><div>Enter PIN, then Enter</div><div class="big">${'•'.repeat(input.length).padEnd(4, '_')}</div><div>${3 - acc.fails} tries left</div>`;
      else if (screen === 'menu' || screen === 'wd') { const m = menus[screen]; body = `<h4>${screen === 'menu' ? 'Choose a service' : 'Withdraw amount'}</h4>` + [0, 1, 2].map(i => `<div class="row2"><span>${m.find(x => x[0] === 'L' + i)?.[1] ? '◂ ' + m.find(x => x[0] === 'L' + i)[1] : ''}</span><span>${m.find(x => x[0] === 'R' + i)?.[1] ? m.find(x => x[0] === 'R' + i)[1] + ' ▸' : ''}</span></div>`).join(''); }
      else if (screen === 'amt') body = `<h4>Other amount</h4><div>Multiples of 100, then Enter</div><div class="big">₹${input || '0'}</div>`;
      q('#at-d').innerHTML = body + `<div class="m">${LLD.esc(msg)}</div>`;
      q('#at-k').innerHTML = Object.entries(bank).map(([no, a]) => `<button class="card ${card === no ? 'in' : ''} ${a.blocked ? 'blk' : ''}" data-card="${no}" style="background:linear-gradient(135deg,${a.c},#fff)"><span>${a.name}<br>•••• ${no}</span><i></i></button>`).join('');
      q('#at-ch').innerHTML = cas.map((c, i) => `${i ? '<div class="arrow">→</div>' : ''}<div class="cs" data-i="${i}"><small>₹${c.note}</small><b>${c.count}</b><small>notes</small><div class="tk2"></div></div>`).join('');
      q('#at-a').textContent = 'Bank: ' + Object.entries(bank).map(([no, a]) => `${a.name} ₹${a.bal.toLocaleString('en-IN')}${a.blocked ? ' (blocked)' : ''}`).join(' · ');
      fsm.set(state);
    }
    const setState = s => { T.call('ATM', `setState(${s})`, `${state} → ${s}`, 'st'); state = s; };
    const reject = a => { T.call(state + 'State', a, `not allowed in ${state}: base ATMState rejects it`, 'bad'); msg = 'Not available now'; render(); };

    function insertCard(no) {
      T.call('ATM', `insertCard("${no}")`, 'delegates to current state');
      if (state !== 'Idle') return reject(`insertCard(atm, "${no}")`);
      const a = bank[no];
      T.call('Bank', `isBlocked("${no}")`, String(a.blocked), a.blocked ? 'bad' : '');
      if (a.blocked) { msg = 'Card rejected'; T.toast('This card is blocked', true); render(); return; }
      card = no; T.call('IdleState', 'insertCard(atm, card)', `card ${no} accepted`); setState('HasCard'); screen = 'pin'; input = ''; msg = ''; render();
    }
    function enterPin() {
      const a = bank[card];
      T.call('ATM', 'enterPin("••••")', 'delegates to HasCardState');
      const ok = a.pin === input;
      if (ok) { a.fails = 0; T.call('Bank', 'verifyPin(card, pin)', 'match: failedPins reset to 0', 'ok'); setState('Authenticated'); screen = 'menu'; msg = ''; }
      else {
        a.fails++;
        T.call('Bank', 'verifyPin(card, pin)', `wrong: failedPins = ${a.fails}`, 'bad');
        if (a.fails >= 3) { a.blocked = true; T.call('HasCardState', 'enterPin', 'third failure: bank blocks card, ATM retains it', 'bad'); T.toast('Card retained: 3 wrong PINs', true); card = null; setState('Idle'); screen = 'idle'; msg = 'Card retained'; }
        else msg = 'Wrong PIN';
      }
      input = ''; render();
    }
    function eject() {
      T.call('ATM', 'eject()', 'delegates to current state');
      if (state === 'Idle') return reject('eject(atm)');
      T.call(state + 'State', 'eject(atm)', 'card returned'); card = null; setState('Idle'); screen = 'idle'; msg = 'Take your card'; render();
    }
    function withdraw(amt) {
      const a = bank[card];
      T.call('ATM', `withdraw(${amt})`, 'delegates to AuthenticatedState');
      if (amt <= 0 || amt % 100) { T.call('AuthenticatedState', `withdraw(atm, ${amt})`, 'not a multiple of 100', 'bad'); msg = 'Multiples of 100 only'; render(); return; }
      T.call('Bank', 'balance(card)', `₹${a.bal}`);
      if (a.bal < amt) { T.call('AuthenticatedState', `withdraw(atm, ${amt})`, 'insufficient funds', 'bad'); msg = 'Insufficient funds'; render(); return; }
      // dry run
      let rest = amt; const plan = [];
      cas.forEach(c => { const use = Math.min(c.count, Math.floor(rest / c.note)); plan.push(use); rest -= use * c.note; });
      T.call('NoteDispenser', `canDispense(${amt})`, `dry run down the chain → ${rest === 0 ? 'yes' : 'stuck with ₹' + rest + ' left'}`, rest === 0 ? '' : 'bad');
      if (rest) { msg = 'Cannot pay this amount'; T.toast('Cassettes cannot make this amount. Nothing debited.', true); render(); return; }
      a.bal -= amt;
      T.call('Bank', `debit(card, ${amt})`, `balance now ₹${a.bal}`, 'ok');
      screen = 'menu'; msg = `Take your cash: ₹${amt}`; render();
      let left = amt;
      const cashEl = q('#at-c'); cashEl.innerHTML = '';
      cas.forEach((c, i) => T.later(i * 420, () => {
        const el = q(`.cs[data-i="${i}"]`);
        const use = plan[i];
        el.classList.add('on');
        el.querySelector('.tk2').textContent = use ? `−${use}` : 'skip';
        const before = left; left -= use * c.note;
        T.call('NoteDispenser', `[₹${c.note}].dispense(${before})`, use ? `pays ${use} × ${c.note}, passes ₹${left}` : `can't use, passes ₹${left}`, use ? 'ok' : '');
        c.count -= use;
        el.querySelector('b').textContent = c.count;
        for (let k = 0; k < Math.min(use, 3); k++) cashEl.insertAdjacentHTML('beforeend', `<div class="note" style="background:${NC[c.note]};transform:rotate(${(Math.random() * 10 - 5).toFixed(1)}deg);margin-left:${k * 8}px;animation-delay:${k * .08}s">₹${c.note}</div>`);
        T.later(700, () => el.classList.remove('on'));
      }));
    }

    host.addEventListener('click', e => {
      const c = e.target.closest('[data-card]'); if (c) { if (card === c.dataset.card) return eject(); return insertCard(c.dataset.card); }
      const n = e.target.closest('[data-n]');
      if (n) {
        const v = n.dataset.n;
        if (v === 'C') { if (screen === 'amt') { screen = 'wd'; input = ''; render(); return; } return eject(); }
        if (screen === 'pin') { if (v === 'E') return enterPin(); if (input.length < 4) input += v; render(); return; }
        if (screen === 'amt') { if (v === 'E') { const a = +input; input = ''; screen = 'menu'; return withdraw(a); } if (input.length < 5) input += v; render(); return; }
        if (state === 'Idle') { T.call('ATM', 'keypad', 'no card: input ignored', 'bad'); msg = 'Insert card first'; render(); }
        return;
      }
      const k = e.target.closest('[data-sk]');
      if (!k) return;
      const key = k.dataset.sk;
      if (state === 'Idle') return reject('checkBalance(atm)');
      if (state === 'HasCard') return reject('withdraw(atm, ...)');
      if (screen === 'menu') {
        if (key === 'L0') { T.call('ATM', 'checkBalance()', 'delegates to AuthenticatedState'); T.call('Bank', 'balance(card)', `₹${bank[card].bal}`, 'ok'); msg = `Balance ₹${bank[card].bal.toLocaleString('en-IN')}`; }
        if (key === 'L1') { screen = 'wd'; msg = ''; }
        if (key === 'L2') { T.call('ATM', 'deposit(1000)', 'delegates to AuthenticatedState'); bank[card].bal += 1000; T.call('Bank', 'credit(card, 1000)', `balance ₹${bank[card].bal}`, 'ok'); msg = 'Deposited ₹1000'; }
        if (key === 'R2') return eject();
      } else if (screen === 'wd') {
        const amt = { L0: 500, L1: 2000, L2: 4700, R0: 300 }[key];
        if (amt) { screen = 'menu'; return withdraw(amt); }
        if (key === 'R1') { screen = 'amt'; input = ''; }
        if (key === 'R2') screen = 'menu';
      }
      render();
    });
    render();
    T.call('ATM', 'constructed', 'chain linked: 2000 → 500 → 200 → 100', 'st');
  }
});
}
