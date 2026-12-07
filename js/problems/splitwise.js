{
LLD.register({
  id: 'splitwise', code: 'splitwise', name: 'Splitwise', accent: '#ff6a3d', accentInk: '#1a0d08',
  short: 'Shared expenses: who owes whom, and the fewest payments to settle it.',
  tagline: 'Every expense becomes a few small debts in a ledger. Split rules are swappable strategies, money is kept in whole paise, and a greedy pass over everyone\'s net balance turns a tangle of debts into a handful of payments.',
  concepts: ['Strategy', 'Facade', 'Ledger with mirrored entries', 'Greedy + heaps', 'Integer money'],
  art: `<svg viewBox="0 0 240 150"><rect width="240" height="150" rx="14" fill="#2b120a"/>
    <path d="M60 40Q120 20 180 40M180 46Q200 80 180 110M60 110Q120 130 180 110M60 46Q40 80 60 110M66 50L174 104" stroke="#ff6a3d" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>
    ${[[60, 40, '#ffb59c'], [180, 40, '#7fe0cf'], [180, 110, '#a9b8ff'], [60, 110, '#f4a3d8']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="17" fill="${c}"/><circle cx="${x}" cy="${y - 4}" r="5" fill="#2b120a"/><path d="M${x - 9} ${y + 10}q9-11 18 0" fill="#2b120a"/>`).join('')}
    <rect x="88" y="64" width="64" height="24" rx="12" fill="#ff6a3d"/><text x="120" y="81" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#1a0d08">₹1,650</text></svg>`,
  req: {
    lead: 'Friends add shared expenses. The app records who paid and how the cost is split, shows who owes whom, and suggests the fewest payments that settle the group.',
    fn: ['Add users', 'Add an expense: description, amount, payer, participants', 'Split equally, by exact amounts, or by percentages', 'Reject a split whose parts do not add up to the total', 'Show pairwise balances and each person\'s net balance', 'Settle up with a payment', 'Suggest a simplified set of payments'],
    nfn: ['No rounding drift: every paisa is accounted for', 'A new split type (by shares, by adjustment) must not change the service', 'Balances must be derivable from the expense history'],
    ent: ['<b>User</b>', '<b>Expense</b> with a list of <b>Split</b>s', '<b>SplitStrategy</b>: Equal, Exact, Percent', '<b>BalanceSheet</b>: the pairwise ledger', '<b>DebtSimplifier</b> producing <b>Transfer</b>s', '<b>Splitwise</b>: the facade'],
    flow: ['addExpense', 'strategy.split → Splits', 'validate sum', 'record each Split', 'balances', 'simplify(net)', 'settleUp']
  },
  classes: [
    { n: 'User', k: 'struct', x: 20, y: 20, f: ['id', 'name'], step: 'models', r: 'A person in the group.' },
    { n: 'Splitwise', x: 300, y: 20, f: ['users', 'expenses', 'sheet: BalanceSheet'], m: ['addUser(id, name)', 'addExpense(desc, payer, amt, who, how, values)', 'settleUp(from, to, amt)', 'showBalances()', 'simplified()'], step: 'service', r: 'The facade. Clients call these five methods; strategies, ledger and simplifier stay behind it.' },
    { n: 'Expense', k: 'struct', x: 690, y: 20, f: ['id', 'description', 'paidBy', 'amount', 'splits'], step: 'expense', r: 'An immutable record of one payment and how it was divided. The history of expenses is the source of truth.' },
    { n: 'Split', k: 'struct', x: 960, y: 20, f: ['userId', 'amount (paise)'], step: 'models', r: 'One person\'s share of one expense, in whole paise.' },
    { n: 'SplitStrategy', k: 'interface', x: 20, y: 250, m: ['split(total, users, values)'], step: 'strategy', r: 'Turns a total into Splits and validates the input. Each split type is one class.' },
    { n: 'BalanceSheet', x: 380, y: 290, f: ['bal[a][b]: b owes a'], m: ['record(payer, split)', 'settle(from, to, amt)', 'net()', 'debts()'], step: 'balances', r: 'The pairwise ledger. Every write goes in twice, once from each side, so the two views never disagree.' },
    { n: 'DebtSimplifier', x: 690, y: 290, m: ['simplify(net) → Transfers'], step: 'simplify', r: 'Greedy: largest debtor pays largest creditor, repeat. At most n − 1 payments.' },
    { n: 'Transfer', k: 'struct', x: 960, y: 290, f: ['from', 'to', 'amount'], step: 'simplify', r: 'One suggested payment.' },
    { n: 'EqualSplit', x: 20, y: 470, m: ['split(...)'], step: 'strategy', r: 'Divides evenly and hands the leftover paise to the first few people.' },
    { n: 'ExactSplit', x: 210, y: 470, m: ['split(...)'], step: 'strategy', r: 'Takes the amounts as given and checks they add up to the total.' },
    { n: 'PercentSplit', x: 400, y: 470, m: ['split(...)'], step: 'strategy', r: 'Checks the percents add to 100; the last person absorbs any rounding.' }
  ],
  edges: [
    ['Splitwise', 'User', 'comp', '*'], ['Splitwise', 'Expense', 'comp', '*'], ['Expense', 'Split', 'comp', '*'], ['Splitwise', 'BalanceSheet', 'comp'],
    ['Splitwise', 'SplitStrategy', 'dep', 'uses'], ['Splitwise', 'DebtSimplifier', 'dep'], ['DebtSimplifier', 'Transfer', 'dep', 'creates'],
    ['EqualSplit', 'SplitStrategy', 'impl'], ['ExactSplit', 'SplitStrategy', 'impl'], ['PercentSplit', 'SplitStrategy', 'impl']
  ],
  patterns: [
    { name: 'Strategy', where: '<code>SplitStrategy</code>: <code>EqualSplit</code>, <code>ExactSplit</code>, <code>PercentSplit</code>', why: 'Each split rule, with its own validation, is a class. Adding "split by shares" is one new class; <code>addExpense</code> does not change.' },
    { name: 'Facade', where: '<code>Splitwise</code>', why: 'The UI or an API calls five methods. It never touches the ledger or the simplifier directly, so both can change freely.' },
    { name: 'Greedy with heaps', icon: 'Queue', where: '<code>DebtSimplifier::simplify</code>', why: 'Only net balances matter for settling. Two max-heaps give the biggest debtor and creditor in O(log n); each round zeroes at least one person, so there are at most n − 1 payments.' },
    { name: 'Integer money', icon: 'Money', where: '<code>Split::amount</code> in paise', why: '0.1 + 0.2 ≠ 0.3 in floating point. Keeping whole paise makes every sum exact; the remainder of an uneven split is handed out explicitly.' }
  ],
  steps: [
    { key: 'models', title: 'Users, splits and money in paise', body: `<p>A <code>User</code> is an id and a name. A <code>Split</code> is one person's share of one expense.</p><p>Every amount is a whole number of <b>paise</b>: ₹1,200 is <code>120000</code>. Integers add exactly, so the books always balance to the last paisa. <code>rupees()</code> formats only for display.</p><div class="tip">Say this out loud in an interview: "money is never a float". It is one of the first things a reviewer checks.</div>` },
    { key: 'strategy', title: 'Three ways to split', body: `<p><code>SplitStrategy::split(total, users, values)</code> returns one <code>Split</code> per person. What <code>values</code> means depends on the strategy:</p><ul><li><b>Equal</b>: ignored. ₹100 over 3 people is 3334 + 3333 + 3333 paise: the leftover paise go to the first people, so nothing is lost.</li><li><b>Exact</b>: amounts in paise that must add up to the total.</li><li><b>Percent</b>: must add up to 100. The last person gets <code>total − given</code>, which absorbs rounding.</li></ul><p>Invalid input <b>throws before anything is recorded</b>. Try a wrong exact split in the simulation.</p>` },
    { key: 'expense', title: 'The expense record', body: `<p>An <code>Expense</code> keeps the payer, total and the computed splits. It is kept for good: balances can be rebuilt from the list of expenses at any time, and deleting an expense is just recording its splits with the sign flipped.</p>` },
    { key: 'balances', title: 'A ledger with two sides', body: `<p><code>bal[a][b] &gt; 0</code> means <b>b owes a</b>. Recording "Bilal's share of Asha's dinner is ₹300" writes two entries:</p><ul><li><code>bal[Asha][Bilal] += 300</code></li><li><code>bal[Bilal][Asha] −= 300</code></li></ul><p>The payer's own share is skipped: you cannot owe yourself. A settle-up is the same write in reverse.</p><p><code>net(person)</code> is the sum of their row: positive means the group owes them.</p><div class="tip">Debts in opposite directions cancel automatically. If Chen later owes Asha ₹500 back, the one number <code>bal[Asha][Chen]</code> just moves.</div>` },
    { key: 'simplify', title: 'Fewer payments', body: `<p>The pairwise view can need up to n(n − 1)/2 payments. But only each person's <b>net</b> balance matters:</p><ol><li>Put creditors in one max-heap and debtors in another.</li><li>Pop the largest of each. The debtor pays <code>min(both)</code>.</li><li>Push back whoever still has a remainder.</li></ol><p>Each round zeroes at least one person, so there are at most <b>n − 1</b> payments. The Goa trip drops from 6 debts to 3.</p><div class="tip">Finding the true minimum is NP-hard: it means finding as many zero-sum subgroups as possible. Greedy is the standard answer; mention the difference.</div>` },
    { key: 'service', title: 'The Splitwise facade', body: `<p><code>addExpense</code> asks the strategy for splits <b>first</b>. If that throws, nothing is stored. Otherwise each split is recorded in the sheet and the expense is appended to the history.</p><p>The service holds no split arithmetic and no balance logic. It wires the pieces together.</p>` },
    { key: 'main', title: 'Run it: a trip to Goa', body: `<p>Asha pays dinner (equal), Bilal pays a cab (exact), Chen pays the hotel (40/20/20/20). A snacks expense with wrong amounts is rejected. Six pairwise debts collapse into three payments to Chen. Dev then pays Chen ₹1,200.</p>` }
  ],
  qa: [
    ['Why not store amounts as double?', 'Binary floats cannot represent 0.1 exactly, so sums drift and balances end up as ₹0.0000001. Use integer minor units (paise, cents) or a decimal type, and decide explicitly who gets the leftover paisa.'],
    ['Is the greedy simplification optimal?', 'Not always. It guarantees at most n − 1 payments. The true minimum is n minus the largest number of disjoint zero-sum subgroups, which is NP-hard in general. For small groups (under about 20 people) a bitmask DP over subsets finds it exactly.'],
    ['How do you support groups?', 'Add a <code>Group</code> with members, its own expenses and its own BalanceSheet. A user\'s overall balance with a friend is the sum across all shared groups plus non-group expenses.'],
    ['How do you edit or delete an expense?', 'Record the old splits with the sign flipped, then record the new ones, inside one database transaction. Because expenses are kept, balances can also be rebuilt from scratch to check the cache.'],
    ['What about multiple currencies?', 'Store the currency on each expense and keep a balance per currency pair. Convert only at settle-up time, at that day\'s rate, and record the rate used.'],
    ['Two people add expenses at the same time. What can go wrong?', 'Lost updates on the same balance row. Wrap "insert expense + update balances" in a transaction, or append expenses only and compute balances from them, so concurrent inserts never overwrite each other.']
  ],

  sim(host, T) {
    const U = [
      { id: 'a', n: 'Asha', c: '#ff6a3d', x: 86, y: 66 }, { id: 'b', n: 'Bilal', c: '#17a58f', x: 334, y: 66 },
      { id: 'c', n: 'Chen', c: '#4f6bed', x: 334, y: 250 }, { id: 'd', n: 'Dev', c: '#c2409a', x: 86, y: 250 }
    ];
    const by = id => U.find(u => u.id === id);
    const R = p => (p < 0 ? '−' : '') + '₹' + (Math.abs(p) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    let bal = {}, exps = [], nextId = 1, mode = 'pair', fresh = new Set(), payerFlash = null;
    const add = (a, b, v) => { bal[a] = bal[a] || {}; bal[a][b] = (bal[a][b] || 0) + v; };
    const get = (a, b) => (bal[a] && bal[a][b]) || 0;
    const record = (payer, uid, amt) => { if (uid === payer) return false; add(payer, uid, amt); add(uid, payer, -amt); return true; };
    const settle = (from, to, amt) => { add(to, from, -amt); add(from, to, amt); };
    const net = () => Object.fromEntries(U.map(u => [u.id, U.reduce((s, v) => s + get(u.id, v.id), 0)]));
    const debts = () => U.flatMap(a => U.filter(b => get(a.id, b.id) > 0).map(b => ({ from: b.id, to: a.id, amt: get(a.id, b.id) })));
    function simplify(nt) {
      const cr = U.filter(u => nt[u.id] > 0).map(u => [nt[u.id], u.id]), db = U.filter(u => nt[u.id] < 0).map(u => [-nt[u.id], u.id]);
      const out = [];
      while (cr.length && db.length) {
        cr.sort((x, y) => y[0] - x[0]); db.sort((x, y) => y[0] - x[0]);
        const [c, cu] = cr.shift(), [d, du] = db.shift(), x = Math.min(c, d);
        out.push({ from: du, to: cu, amt: x });
        if (c > x) cr.push([c - x, cu]);
        if (d > x) db.push([d - x, du]);
      }
      return out;
    }
    const STRAT = {
      equal: { cls: 'EqualSplit', split(total, who) { const n = who.length, base = Math.floor(total / n), extra = total % n; return who.map((u, i) => ({ u, amt: base + (i < extra ? 1 : 0) })); } },
      exact: { cls: 'ExactSplit', split(total, who, vals) { const s = vals.reduce((x, y) => x + y, 0); if (s !== total) throw new Error(`exact amounts add up to ${R(s)}, not ${R(total)}`); return who.map((u, i) => ({ u, amt: vals[i] })); } },
      percent: { cls: 'PercentSplit', split(total, who, vals) { const s = vals.reduce((x, y) => x + y, 0); if (s !== 100) throw new Error(`percents add up to ${s}, not 100`); let given = 0; return who.map((u, i) => { const amt = i === who.length - 1 ? total - given : Math.floor(total * vals[i] / 100); given += amt; return { u, amt }; }); } }
    };

    function addExpense(desc, payer, total, who, type, vals, quiet) {
      const S = STRAT[type];
      T.call('Splitwise', `addExpense("${desc}", ${by(payer).n}, ${R(total)})`, `${who.length} people, ${type}`);
      let splits;
      try { splits = S.split(total, who, vals); }
      catch (err) {
        T.call(S.cls, `split(${R(total)}, …)`, err.message + ': throws, nothing recorded', 'bad');
        if (!quiet) T.toast('Rejected: ' + err.message, true);
        return false;
      }
      T.call(S.cls, `split(${R(total)}, ${who.length} users)`, splits.map(s => by(s.u).n + ' ' + R(s.amt)).join(', '), 'ok');
      fresh = new Set();
      splits.forEach(s => {
        if (record(payer, s.u, s.amt)) { T.call('BalanceSheet', `record(${by(payer).n}, ${by(s.u).n} ${R(s.amt)})`, `bal[${by(payer).n}][${by(s.u).n}] += ${R(s.amt)}`); fresh.add([payer, s.u].sort().join()); }
        else T.call('BalanceSheet', `record(${by(payer).n}, own share)`, 'skipped: you cannot owe yourself');
      });
      const id = 'E' + nextId++;
      exps.unshift({ id, desc, payer, total, type, splits });
      T.call('Expense', `${id} stored`, `${desc}, ${splits.length} splits`, 'st');
      payerFlash = payer;
      return true;
    }

    host.innerHTML = `<style>
      .sw-w{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px}
      @media(max-width:820px){.sw-w{grid-template-columns:minmax(0,1fr)}}
      .sw-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between}
      .sw-cnt{font:600 14px var(--mono);color:var(--mute)}
      .sw-g{width:100%;height:auto;display:block;background:var(--card);border-radius:14px;margin-top:10px;border:1px solid var(--line)}
      .sw-g .ed{cursor:pointer}
      .sw-g .ed path.v{fill:none;stroke-linecap:round;transition:stroke-width .3s}
      .sw-g .ed.new path.v{animation:swdraw .9s ease-out both}
      .sw-g .ed:hover path.v{stroke:var(--bad)}
      .sw-g .ed:hover rect{stroke:var(--bad)}
      @keyframes swdraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
      .sw-g .ed.new g.lb{animation:swpop .5s .5s both}
      @keyframes swpop{from{opacity:0;transform:scale(.6)}}
      .sw-g text{font-family:var(--mono)}
      .sw-g .nd.pay circle.ring{animation:swring 1s ease-out}
      @keyframes swring{from{r:30;opacity:1}to{r:52;opacity:0}}
      .sw-net{display:grid;gap:6px;margin-top:14px}
      .sw-nr{display:grid;grid-template-columns:56px minmax(0,1fr) 92px;align-items:center;gap:8px;font-size:14px}
      .sw-tr{position:relative;height:18px;background:var(--panel2);border-radius:5px}
      .sw-tr::after{content:"";position:absolute;left:50%;top:-3px;bottom:-3px;width:2px;background:var(--mute)}
      .sw-tr i{position:absolute;top:0;bottom:0;border-radius:5px;transition:all .5s}
      .sw-nr b{font:600 13px var(--mono);text-align:right}
      .sw-f{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:10px}
      .sw-f h3{font-size:17px}
      .sw-row{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:10px}
      .sw-f label{display:grid;gap:3px;font-size:13px;color:var(--mute)}
      .sw-f input{font:15px var(--txt);padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);min-height:40px;width:100%}
      .sw-lab{font-size:13px;color:var(--mute);margin-bottom:-4px}
      .sw-ch{display:flex;gap:6px;flex-wrap:wrap}
      .sw-ch button{border:2px solid var(--line);background:var(--bg);border-radius:99px;padding:4px 12px 4px 5px;display:inline-flex;align-items:center;gap:6px;font-size:14px;min-height:36px}
      .sw-ch button i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font:700 11px var(--disp);color:#fff;font-style:normal}
      .sw-ch button[aria-pressed=true]{border-color:var(--ink);font-weight:600}
      .sw-ch button[aria-pressed=false]{opacity:.55}
      .sw-vals{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
      .sw-vals label{font-size:13px}
      .sw-sum{font:13px var(--mono);min-height:1.3em}
      .sw-sum.off{color:var(--bad)}.sw-sum.on{color:var(--ok)}
      .sw-log{display:grid;gap:8px;margin-top:8px;max-height:330px;overflow:auto;padding-right:2px}
      .sw-x{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--pc);border-radius:10px;padding:8px 10px;font-size:14px;animation:swin .4s ease-out}
      @keyframes swin{from{opacity:0;transform:translateY(-8px)}}
      .sw-x header{display:flex;gap:8px;align-items:baseline}
      .sw-x header b{flex:1}
      .sw-x small{color:var(--mute);font-size:12.5px;display:block;margin-top:2px}
      .sw-x .del{border:0;background:none;color:var(--mute);font-size:13px;padding:2px 6px;border-radius:6px}
      .sw-x .del:hover{color:var(--bad);background:var(--panel2)}
      .sw-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    </style>
    <div class="sw-w">
      <div>
        <div class="sw-top"><div class="seg" role="group" aria-label="Debt view"><button data-mode="pair" aria-pressed="true">Who owes whom</button><button data-mode="simp" aria-pressed="false">Simplified</button></div><span class="sw-cnt" id="sw-cnt"></span></div>
        <svg class="sw-g" id="sw-g" viewBox="0 0 420 316" role="img" aria-label="Debt graph"></svg>
        <p class="hint">Arrows point from the person who owes to the person who is owed. Click an arrow to settle it.</p>
        <h3 style="font-size:16px;margin-top:14px">Net balance <span style="font:400 13px var(--txt);color:var(--mute)">(left: owes, right: is owed)</span></h3>
        <div class="sw-net" id="sw-net"></div>
      </div>
      <div>
        <div class="sw-f">
          <h3>Add an expense</h3>
          <div class="sw-row"><label>What<input id="sw-desc" value="Scuba diving" maxlength="24"></label><label>Amount (₹)<input id="sw-amt" type="number" min="1" step="0.01" value="1800" inputmode="decimal"></label></div>
          <div class="sw-lab">Paid by</div><div class="sw-ch" id="sw-pay"></div>
          <div class="sw-lab">Split between</div><div class="sw-ch" id="sw-who"></div>
          <div class="seg" id="sw-type" role="group" aria-label="Split type"><button data-t="equal" aria-pressed="true">Equal</button><button data-t="exact" aria-pressed="false">Exact ₹</button><button data-t="percent" aria-pressed="false">Percent</button></div>
          <div class="sw-vals" id="sw-vals"></div>
          <div class="sw-sum" id="sw-sum"></div>
          <div class="sw-acts"><button class="btn acc" id="sw-add">Add expense</button><button class="btn sm" id="sw-reset">Reset trip</button></div>
        </div>
        <h3 style="font-size:16px;margin-top:16px">Expenses</h3>
        <div class="sw-log" id="sw-log"></div>
      </div>
    </div>`;
    const q = s => host.querySelector(s);
    const form = { payer: 'd', who: new Set(['a', 'b', 'c', 'd']), type: 'equal', vals: {} };

    function edgePath(f, t, bend, at = 0.5) {
      const A = by(f), B = by(t), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const px = -uy, py = ux, r1 = 30, r2 = 36;
      const sx = A.x + ux * r1 + px * 8, sy = A.y + uy * r1 + py * 8, ex = B.x - ux * r2 + px * 8, ey = B.y - uy * r2 + py * 8;
      const cx = (sx + ex) / 2 + px * bend, cy = (sy + ey) / 2 + py * bend;
      const u = 1 - at, k0 = u * u, k1 = 2 * at * u, k2 = at * at;
      return { d: `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, lx: k0 * sx + k1 * cx + k2 * ex, ly: k0 * sy + k1 * cy + k2 * ey };
    }
    function renderGraph() {
      const list = mode === 'pair' ? debts() : simplify(net());
      const nPair = debts().length, nSimp = simplify(net()).length;
      q('#sw-cnt').textContent = nPair ? `${nPair} debt${nPair > 1 ? 's' : ''} → ${nSimp} payment${nSimp > 1 ? 's' : ''}` : 'all settled';
      const max = Math.max(1, ...list.map(e => e.amt));
      const col = mode === 'pair' ? 'var(--ink)' : 'var(--acc)';
      const edges = list.map(e => {
        const diag = (e.from === 'a' && e.to === 'c') || (e.from === 'c' && e.to === 'a') || (e.from === 'b' && e.to === 'd') || (e.from === 'd' && e.to === 'b');
        const g = edgePath(e.from, e.to, diag ? 30 : 22, diag ? 0.3 : 0.5);
        const w = 2.2 + 4.5 * e.amt / max, isNew = mode === 'simp' || fresh.has([e.from, e.to].sort().join());
        const lab = R(e.amt), lw = lab.length * 7.6 + 14;
        return `<g class="ed${isNew ? ' new' : ''}" data-f="${e.from}" data-t="${e.to}" data-a="${e.amt}" tabindex="0" role="button" aria-label="${by(e.from).n} owes ${by(e.to).n} ${lab}. Settle">
          <path d="${g.d}" stroke="transparent" stroke-width="18" fill="none"/>
          <path class="v" d="${g.d}" pathLength="1" stroke-dasharray="1" stroke="${col}" stroke-width="${w.toFixed(1)}" marker-end="url(#sw-ar-${mode})"/>
          <g class="lb" style="transform-origin:${g.lx}px ${g.ly}px"><rect x="${(g.lx - lw / 2).toFixed(1)}" y="${(g.ly - 11).toFixed(1)}" width="${lw.toFixed(1)}" height="22" rx="11" fill="var(--card)" stroke="${col}" stroke-width="1.5"/><text x="${g.lx.toFixed(1)}" y="${(g.ly + 4.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--ink)">${lab}</text></g></g>`;
      }).join('');
      const nodes = U.map(u => `<g class="nd${payerFlash === u.id ? ' pay' : ''}"><circle class="ring" cx="${u.x}" cy="${u.y}" r="30" fill="none" stroke="${u.c}" stroke-width="3" opacity="0"/><circle cx="${u.x}" cy="${u.y}" r="28" fill="${u.c}"/><text x="${u.x}" y="${u.y + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="#fff" style="font-family:var(--disp)">${u.n[0]}</text><text x="${u.x}" y="${u.y + (u.y < 150 ? -38 : 50)}" text-anchor="middle" font-size="13.5" fill="var(--ink)" style="font-family:var(--txt);font-weight:600">${u.n}</text></g>`).join('');
      const mk = (id, c) => `<marker id="sw-ar-${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`;
      q('#sw-g').innerHTML = `<defs>${mk('pair', 'var(--ink)')}${mk('simp', 'var(--acc)')}</defs>${edges}${nodes}${list.length ? '' : '<text x="210" y="163" text-anchor="middle" font-size="15" fill="var(--ok)" style="font-family:var(--txt);font-weight:600">Everyone is settled up</text>'}`;
      payerFlash = null; fresh = new Set();
    }
    function renderNet() {
      const nt = net(), max = Math.max(1, ...Object.values(nt).map(Math.abs));
      q('#sw-net').innerHTML = U.map(u => {
        const v = nt[u.id], w = Math.abs(v) / max * 50;
        return `<div class="sw-nr"><span style="font-weight:600;color:${u.c}">${u.n}</span><div class="sw-tr"><i style="${v >= 0 ? 'left:50%' : `left:${50 - w}%`};width:${w}%;background:${v >= 0 ? 'var(--ok)' : 'var(--bad)'}"></i></div><b style="color:${v > 0 ? 'var(--ok)' : v < 0 ? 'var(--bad)' : 'var(--mute)'}">${v > 0 ? '+' : ''}${R(v)}</b></div>`;
      }).join('');
    }
    function renderLog() {
      q('#sw-log').innerHTML = exps.length ? exps.map(e => `<div class="sw-x" style="--pc:${by(e.payer).c}"><header><b>${e.id} · ${LLD.esc(e.desc)}</b><span style="font:600 14px var(--mono)">${R(e.total)}</span><button class="del" data-del="${e.id}" aria-label="Delete ${e.id}">✕</button></header><small>${by(e.payer).n} paid · ${e.type} · ${e.splits.map(s => by(s.u).n + ' ' + R(s.amt)).join(', ')}</small></div>`).join('') : '<p class="hint">No expenses yet.</p>';
    }
    const renderAll = () => { renderGraph(); renderNet(); renderLog(); };

    // ----- form -----
    const total = () => Math.round((+q('#sw-amt').value || 0) * 100);
    const who = () => U.map(u => u.id).filter(id => form.who.has(id));
    function defaults() {
      const w = who(), n = w.length || 1;
      form.vals = {};
      if (form.type === 'exact') { const t = total(); w.forEach((id, i) => form.vals[id] = (Math.floor(t / n) + (i < t % n ? 1 : 0)) / 100); }
      if (form.type === 'percent') w.forEach((id, i) => form.vals[id] = Math.floor(100 / n) + (i < 100 % n ? 1 : 0));
    }
    function renderChips() {
      q('#sw-pay').innerHTML = U.map(u => `<button data-pay="${u.id}" aria-pressed="${form.payer === u.id}"><i style="background:${u.c}">${u.n[0]}</i>${u.n}</button>`).join('');
      q('#sw-who').innerHTML = U.map(u => `<button data-who="${u.id}" aria-pressed="${form.who.has(u.id)}"><i style="background:${u.c}">${u.n[0]}</i>${u.n}</button>`).join('');
      q('#sw-type').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === form.type));
    }
    function renderVals() {
      const w = who();
      q('#sw-vals').innerHTML = form.type === 'equal' ? '' : w.map(id => `<label>${by(id).n} ${form.type === 'exact' ? '₹' : '%'}<input type="number" step="${form.type === 'exact' ? '0.01' : '1'}" min="0" data-v="${id}" value="${form.vals[id] ?? 0}"></label>`).join('');
      renderSum();
    }
    function renderSum() {
      const w = who(), t = total(), el = q('#sw-sum');
      if (!w.length) { el.className = 'sw-sum off'; el.textContent = 'Pick at least one person'; return; }
      if (form.type === 'equal') { const b = Math.floor(t / w.length), ex = t % w.length; el.className = 'sw-sum'; el.textContent = `${R(b)} each${ex ? `, the first ${ex} pay 1 paisa more` : ''}`; return; }
      if (form.type === 'exact') { const s = w.reduce((x, id) => x + Math.round((+form.vals[id] || 0) * 100), 0); el.className = 'sw-sum ' + (s === t ? 'on' : 'off'); el.textContent = `adds up to ${R(s)} of ${R(t)}${s === t ? ' ✓' : ` (${R(t - s)} ${s < t ? 'left' : 'over'})`}`; return; }
      const s = w.reduce((x, id) => x + (+form.vals[id] || 0), 0); el.className = 'sw-sum ' + (s === 100 ? 'on' : 'off'); el.textContent = `adds up to ${s}%${s === 100 ? ' ✓' : ' (needs 100)'}`;
    }
    renderChips(); renderVals();

    host.addEventListener('click', e => {
      const m = e.target.closest('[data-mode]');
      if (m) {
        mode = m.dataset.mode;
        host.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
        if (mode === 'simp') {
          const nt = net();
          T.call('BalanceSheet', 'net()', U.map(u => `${u.n} ${nt[u.id] > 0 ? '+' : ''}${R(nt[u.id])}`).join(' · '));
          const tr = simplify(nt);
          T.call('DebtSimplifier', 'simplify(net)', `${debts().length} debts → ${tr.length} payments`, 'ok');
          tr.forEach(x => T.call('Transfer', `${by(x.from).n} → ${by(x.to).n}`, R(x.amt)));
        } else T.call('BalanceSheet', 'debts()', `${debts().length} pairwise debts`);
        renderGraph(); return;
      }
      const ed = e.target.closest('.ed');
      if (ed) return settleEdge(ed);
      const p = e.target.closest('[data-pay]'); if (p) { form.payer = p.dataset.pay; renderChips(); return; }
      const w = e.target.closest('[data-who]');
      if (w) { const id = w.dataset.who; form.who.has(id) ? form.who.delete(id) : form.who.add(id); defaults(); renderChips(); renderVals(); return; }
      const t = e.target.closest('[data-t]'); if (t) { form.type = t.dataset.t; defaults(); renderChips(); renderVals(); return; }
      const d = e.target.closest('[data-del]');
      if (d) {
        const ex = exps.find(x => x.id === d.dataset.del);
        T.call('Splitwise', `deleteExpense(${ex.id})`, 'extension from the Q&A: record every split with the sign flipped');
        ex.splits.forEach(s => { if (record(ex.payer, s.u, -s.amt)) T.call('BalanceSheet', `record(${by(ex.payer).n}, ${by(s.u).n} ${R(-s.amt)})`, 'reverses the share'); });
        exps = exps.filter(x => x !== ex); renderAll(); return;
      }
      if (e.target.closest('#sw-add')) {
        const w2 = who(), t2 = total(), desc = q('#sw-desc').value.trim() || 'Expense';
        if (!w2.length || t2 <= 0) { T.toast('Enter an amount and pick at least one person', true); return; }
        const vals = form.type === 'exact' ? w2.map(id => Math.round((+form.vals[id] || 0) * 100)) : form.type === 'percent' ? w2.map(id => Math.round(+form.vals[id] || 0)) : [];
        if (addExpense(desc, form.payer, t2, w2, form.type, vals)) { T.toast(`${desc} added`); renderAll(); }
        return;
      }
      if (e.target.closest('#sw-reset')) { T.call('Splitwise', 'constructed', 'new group, trip data reloaded', 'st'); seed(); renderAll(); }
    });
    host.addEventListener('keydown', e => { const ed = e.target.closest?.('.ed'); if (ed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); settleEdge(ed); } });
    host.addEventListener('input', e => {
      if (e.target.dataset.v) { form.vals[e.target.dataset.v] = e.target.value; renderSum(); }
      if (e.target.id === 'sw-amt') { if (form.type === 'exact') { defaults(); renderVals(); } else renderSum(); }
    });
    function settleEdge(ed) {
      const f = ed.dataset.f, t = ed.dataset.t, a = +ed.dataset.a;
      T.call('Splitwise', `settleUp(${by(f).n}, ${by(t).n}, ${R(a)})`, mode === 'simp' ? 'paying a suggested transfer' : 'paying a pairwise debt');
      settle(f, t, a);
      T.call('BalanceSheet', `settle(${by(f).n}, ${by(t).n}, ${R(a)})`, `bal[${by(t).n}][${by(f).n}] −= ${R(a)}`, 'ok');
      T.toast(`${by(f).n} paid ${by(t).n} ${R(a)}`);
      renderAll();
    }
    function seed() {
      bal = {}; exps = []; nextId = 1;
      addExpense('Dinner', 'a', 120000, ['a', 'b', 'c', 'd'], 'equal', [], true);
      addExpense('Cab', 'b', 45000, ['b', 'c', 'd'], 'exact', [10000, 20000, 15000], true);
      addExpense('Hotel', 'c', 600000, ['a', 'b', 'c', 'd'], 'percent', [40, 20, 20, 20], true);
      addExpense('Snacks', 'd', 10000, ['a', 'b'], 'exact', [3000, 3000], true);
      fresh = new Set(debts().map(x => [x.from, x.to].sort().join()));
    }
    seed();
    renderAll();
  }
});
}
