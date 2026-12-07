{
LLD.register({
  id: 'library', code: 'library', name: 'Library System', accent: '#1f5c4a', accentInk: '#f4efe2',
  short: 'Catalog search, loans, waitlists, late fines and hold notifications.',
  tagline: 'A title is not a copy. Separate the two, index the catalog for search, queue people for books that are out, and fine them fairly when they are late.',
  concepts: ['Book vs BookItem', 'Inverted index', 'Observer', 'Strategy', 'FIFO waitlist'],
  art: `<svg viewBox="0 0 240 150"><rect x="14" y="12" width="212" height="128" rx="8" fill="#5a3a22"/><rect x="22" y="70" width="196" height="6" fill="#3d2615"/><rect x="22" y="132" width="196" height="6" fill="#3d2615"/>
    ${[['#e4c36a', 14, 46], ['#c8553d', 10, 52], ['#f4efe2', 16, 44], ['#2b5bd6', 12, 50], ['#e4c36a', 9, 40], ['#7a1f2b', 15, 54], ['#f4efe2', 11, 48], ['#3c8d6e', 13, 50], ['#c8553d', 12, 44], ['#2b5bd6', 16, 52], ['#e4c36a', 10, 46], ['#f4efe2', 14, 50]].map(([c, w, h], i, a) => { const x = 26 + a.slice(0, i).reduce((s, b) => s + b[1] + 2, 0); return `<rect x="${x}" y="${70 - h}" width="${w}" height="${h}" rx="2" fill="${c}"/>`; }).join('')}
    ${[['#3c8d6e', 15, 50], ['#f4efe2', 12, 46], ['#7a1f2b', 16, 52], ['#e4c36a', 11, 42], ['#2b5bd6', 14, 50], ['#c8553d', 13, 48]].map(([c, w, h], i, a) => { const x = 26 + a.slice(0, i).reduce((s, b) => s + b[1] + 2, 0); return `<rect x="${x}" y="${132 - h}" width="${w}" height="${h}" rx="2" fill="${c}"/>`; }).join('')}
    <rect x="128" y="96" width="44" height="34" rx="3" fill="#f4efe2" transform="rotate(-14 150 113)"/><path d="M134 104h30M134 111h30M134 118h20" stroke="#5a3a22" stroke-width="2" transform="rotate(-14 150 113)"/></svg>`,
  req: {
    lead: 'A city library lends physical copies of books. Members search the catalog, borrow, return, and join a waitlist when every copy is out.',
    fn: ['Search by any word of title, author or subject', 'Borrow an available copy for 14 days; at most 3 at a time', 'Block borrowing while a fine is unpaid', 'Return a copy; charge Rs 5 per late day', 'Reserve a title when no copy is free; first in line gets the next returned copy', 'Notify the member when their hold is ready'],
    nfn: ['Search stays fast as the catalog grows', 'Fine rules and notification channels change without touching Library', 'A held copy can only go to the member it is held for'],
    ent: ['<b>Book</b>: the title (ISBN, author)', '<b>BookItem</b>: one physical copy with a barcode and status', '<b>Member</b>', '<b>Catalog</b> with an inverted index', '<b>FinePolicy</b>, <b>Notifier</b>, <b>Library</b>'],
    flow: ['search', 'checkout', 'all copies out?', 'reserve (queue)', 'returnBook', 'fine', 'hold for next', 'notify']
  },
  classes: [
    { n: 'Catalog', x: 20, y: 20, f: ['books: map<isbn,Book>', 'index: word→isbns'], m: ['add(book)', 'search(query)'], step: 'catalog', r: 'Owns the titles and an inverted index from every word to the ISBNs that contain it. A query intersects the sets of its words.' },
    { n: 'Book', k: 'struct', x: 20, y: 220, f: ['isbn', 'title', 'author', 'subject'], step: 'book', r: 'The title as an idea. There is one Book per ISBN no matter how many copies exist.' },
    { n: 'Library', x: 370, y: 20, f: ['catalog', 'items', 'members', 'waitlist', 'finePolicy'], m: ['checkout(m, isbn)', 'returnBook(bc)', 'reserve(m, isbn)', 'payFine(m)'], step: 'library', r: 'The facade for the front desk. Enforces the rules: borrow limit, unpaid fines, holds and the waitlist.' },
    { n: 'BookItem', x: 370, y: 320, f: ['barcode', 'status', 'holder', 'dueDay'], step: 'item', r: 'One physical copy. Its status says where it is: on the shelf, out on loan, on hold for someone, or lost.' },
    { n: 'ItemStatus', k: 'enum', x: 370, y: 500, f: ['AVAILABLE', 'LOANED', 'ON_HOLD', 'LOST'], step: 'book', r: 'Where a copy is right now.' },
    { n: 'Member', x: 700, y: 20, f: ['id', 'name', 'loans', 'fines'], m: ['canBorrow()'], step: 'member', r: 'Knows its own limit rule: fewer than 3 loans and no unpaid fine.' },
    { n: 'FinePolicy', k: 'interface', x: 700, y: 230, m: ['fine(daysLate)'], step: 'fine', r: 'How late returns are charged. Swap for a capped fine, a student discount, or a grace period.' },
    { n: 'FlatPerDayFine', x: 700, y: 350, f: ['perDay'], m: ['fine(daysLate)'], step: 'fine', r: 'Rs 5 for each day past due.' },
    { n: 'Notifier', k: 'interface', x: 960, y: 230, m: ['notify(member, msg)'], step: 'notify', r: 'A channel that can reach a member. Library notifies every subscribed channel.' },
    { n: 'EmailNotifier', x: 960, y: 350, m: ['notify(member, msg)'], step: 'notify', r: 'Sends an email. SMS or push would be sibling classes.' }
  ],
  edges: [
    ['Library', 'Catalog', 'comp'], ['Catalog', 'Book', 'comp', '*'], ['Library', 'BookItem', 'comp', '*'], ['BookItem', 'Book', 'assoc', 'copy of'], ['BookItem', 'ItemStatus', 'assoc'],
    ['Library', 'Member', 'agg', '*'], ['Library', 'FinePolicy', 'assoc'], ['FlatPerDayFine', 'FinePolicy', 'impl'], ['Library', 'Notifier', 'agg', 'subscribers'], ['EmailNotifier', 'Notifier', 'impl']
  ],
  patterns: [
    { name: 'Observer', where: '<code>Notifier</code>, <code>Library::subscribe</code>', why: 'When a hold is ready the library must reach the member by email today, SMS tomorrow. It loops over its subscribers and never knows the channel.' },
    { name: 'Strategy', where: '<code>FinePolicy</code>', why: 'Fine rules are policy, not structure. Students, seniors and holidays get different rules without editing the return logic.' },
    { name: 'Inverted index', icon: 'Index', where: '<code>Catalog::index</code>', why: 'Scanning every book for every query is O(books × text). Mapping each word to its ISBNs makes each word lookup O(1) on average, then a set intersection.' },
    { name: 'Facade', where: '<code>Library</code>', why: 'The front desk calls four methods. The waitlists, copies, fines and notifications behind them stay hidden and can change freely.' }
  ],
  steps: [
    { key: 'book', title: 'Separate the title from the copy', body: `<p>The most important modelling decision: a <b>Book</b> (ISBN, title, author) is not a <b>BookItem</b> (a barcode on a shelf). A library has one Book and many BookItems for popular titles.</p><p>Status belongs to the copy, never the title: one copy of <i>Clean Code</i> can be out while another is on the shelf.</p><div class="tip">Interviewers often ask this first. If your design has <code>Book.isAvailable</code>, it cannot handle two copies.</div>` },
    { key: 'item', title: 'The physical copy', body: `<p>A BookItem holds its barcode, the ISBN it is a copy of, its status, who holds it and when it is due. Every rule about one copy reads these four fields.</p>` },
    { key: 'member', title: 'Members and their limit', body: `<p>A member keeps the barcodes they hold and any unpaid fine. <code>canBorrow()</code> puts the rule where the data is: fewer than 3 loans and nothing owed.</p>` },
    { key: 'catalog', title: 'Search with an inverted index', body: `<p>On <code>add()</code>, split title, author and subject into lowercase words and record <code>word → {isbn}</code>.</p><p>On <code>search()</code>, look up each query word and <b>intersect</b> the sets: every word must match. Type in the search box of the simulation to watch the index lookups and the intersection.</p><div class="tip">Real systems add stemming (programming → program), prefix search with a trie, and ranking. The structure is the same.</div>` },
    { key: 'fine', title: 'Fines as a strategy', body: `<p><code>FinePolicy</code> takes days late and returns an amount. <code>FlatPerDayFine(5)</code> charges Rs 5 a day and nothing for early returns (<code>max(0, days)</code>).</p>` },
    { key: 'notify', title: 'Notifications as observers', body: `<p>Anything that can reach a member implements <code>Notifier</code>. The library keeps a list and calls them all when a hold is ready.</p>` },
    { key: 'library', title: 'The front desk', body: `<p><b>checkout:</b> check the member's limit, then prefer a copy <i>on hold for this member</i>, else any available copy. Mark it loaned with a due day.</p><p><b>returnBook:</b> compute the fine, remove the loan, then look at the title's FIFO waitlist. If someone is waiting, the copy goes <b>on hold for them</b> and they are notified; otherwise it goes back on the shelf.</p><p><b>reserve:</b> append to the queue for that ISBN.</p><div class="tip">Try it: make Alice borrow <i>Clean Code</i>, make Bob reserve it, advance 20 days and return it. Watch the fine, the hold and Bob's email.</div>` },
    { key: 'main', title: 'Run it', body: `<p>The demo searches, lends the only copy, queues Bob, returns late with a Rs 30 fine, blocks Alice until she pays, and finally lets Bob collect his hold.</p>` }
  ],
  qa: [
    ['Why is status on BookItem and not Book?', 'Because copies differ. Two copies of the same title can be loaned and available at the same time. Book holds what all copies share; BookItem holds what each copy has alone.'],
    ['What if the reserving member never collects the hold?', 'Give holds an expiry (say 3 days). A daily job moves expired holds to the next person in the queue, or back to AVAILABLE, and notifies them.'],
    ['How do you search "progr" and find "programming"?', 'Add a prefix index: a trie over words, where each node stores the ISBNs below it. For ranking, store term frequency and sort by a score like BM25.'],
    ['Two librarians lend the last copy at the same time?', 'Pick-and-mark must be atomic: a lock per ISBN in memory, or <code>UPDATE item SET status=\'LOANED\' WHERE barcode=? AND status=\'AVAILABLE\'</code> in a database and check that one row changed.'],
    ['How would you support renewals?', 'A <code>renew(barcode)</code> that extends dueDay only if nobody is waiting for that ISBN and the renew count is under a limit.']
  ],

  sim(host, T) {
    const books = [
      ['111', 'Clean Code', 'Robert Martin', 'software craft', 1, '#c8553d'], ['222', 'Design Patterns', 'Gang of Four', 'software design', 2, '#2b5bd6'],
      ['333', 'Refactoring', 'Martin Fowler', 'software craft', 1, '#e4c36a'], ['444', 'The Pragmatic Programmer', 'Hunt Thomas', 'software career', 2, '#3c8d6e'],
      ['555', 'Introduction to Algorithms', 'Cormen Leiserson', 'algorithms theory', 3, '#7a1f2b'], ['666', 'Domain Driven Design', 'Eric Evans', 'software design', 1, '#5b4a9e']
    ].map(([isbn, title, author, subject, n, color]) => ({ isbn, title, author, subject, color, items: Array.from({ length: n }, (_, i) => ({ bc: `${isbn}-${i + 1}`, status: 'AVAILABLE', holder: null, due: 0 })), line: [] }));
    const members = [{ id: 'm1', name: 'Alice', c: '#e4002b' }, { id: 'm2', name: 'Bob', c: '#0057ff' }, { id: 'm3', name: 'Chen', c: '#b86e00' }].map(m => ({ ...m, loans: [], fines: 0, inbox: [] }));
    const index = {};
    books.forEach(b => [b.title, b.author, b.subject].join(' ').toLowerCase().split(/\s+/).forEach(w => (index[w] ||= new Set()).add(b.isbn)));
    let today = 0, me = members[0], query = '';
    const M = id => members.find(m => m.id === id);
    host.innerHTML = `<style>
      .lb-top{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:8px}
      .mem{border:2px solid var(--line);background:var(--card);border-radius:12px;padding:8px 12px;text-align:left;min-height:44px}
      .mem[aria-pressed=true]{border-color:var(--mc)}
      .mem b{display:flex;align-items:center;gap:8px}
      .mem b::before{content:"";width:12px;height:12px;border-radius:50%;background:var(--mc)}
      .mem small{display:block;color:var(--mute);font-size:13px}
      .mem .fine{color:var(--bad);font-weight:600}
      .lb-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}
      .lb-bar input{flex:1 1 220px}
      .idx{font:13px var(--mono);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:10px;min-height:40px}
      .idx .w{color:var(--info);font-weight:600}
      .shelf{background:linear-gradient(#6b4529,#57371f);border-radius:12px;padding:6px 10px 10px;display:grid;gap:0}
      .bk{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:end;padding:10px 4px 8px;border-bottom:6px solid #3d2615}
      .bk.hit .ti{background:#ffd84a;color:#17150f}
      .bk.miss{opacity:.4}
      .ti{color:#f4efe2;font:600 14px var(--disp);padding:1px 6px;border-radius:4px;width:fit-content}
      .ti small{font:400 13px var(--txt);opacity:.75;margin-left:6px}
      .cp{display:flex;gap:4px;align-items:flex-end;margin-top:6px;flex-wrap:wrap}
      .sp2{width:30px;height:58px;border-radius:3px 3px 0 0;border:0;position:relative;display:flex;align-items:flex-end;justify-content:center;padding-bottom:3px;font:600 11px var(--mono);color:#fff;transition:transform .2s}
      .sp2:hover{transform:translateY(-4px)}
      .sp2.LOANED{outline:2px dashed #f4efe299;outline-offset:-2px;background:transparent!important;color:#f4efe299}
      .sp2.ON_HOLD{outline:3px solid #ffd84a;outline-offset:-3px}
      .sp2 .who{position:absolute;top:-9px;left:50%;transform:translateX(-50%);width:16px;height:16px;border-radius:50%;border:2px solid #57371f}
      .line{display:flex;gap:4px;align-items:center;font-size:13px;color:#e9dfc8;margin-top:4px;min-height:18px}
      .line i{width:16px;height:16px;border-radius:50%;display:inline-block}
      .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
      .acts .btn{background:#f4efe2;color:#2a1a0d;border-color:#f4efe2}
      .inbox{margin-top:10px;font-size:14px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px}
    </style>
    <div class="lb-top" id="lb-m"></div>
    <div class="lb-bar"><input type="text" id="lb-q" placeholder="Search: try software design, or martin" aria-label="Search the catalog" autocomplete="off">
      <span class="kpi" style="padding:6px 12px"><small>Today</small><b id="lb-d">Day 0</b></span>
      <button class="btn" data-x="1">+1 day</button><button class="btn" data-x="7">+7 days</button><button class="btn" data-x="pay">Pay fine</button></div>
    <div class="idx" id="lb-i"></div>
    <div class="shelf" id="lb-s"></div>
    <div class="inbox" id="lb-n"></div>
    <p class="hint">Pick who is at the desk, then Borrow or Reserve. Click a dashed (loaned) slot to return that copy. Dots above spines show who holds it.</p>`;
    const q = s => host.querySelector(s);

    function hits() {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) return null;
      return words.map(w => [w, index[w] || new Set()]);
    }
    function render() {
      q('#lb-m').innerHTML = members.map(m => `<button class="mem" data-m="${m.id}" style="--mc:${m.c}" aria-pressed="${m === me}"><b>${m.name}</b><small>${m.loans.length}/3 loans${m.fines ? ` · <span class="fine">owes Rs ${m.fines}</span>` : ''}</small></button>`).join('');
      q('#lb-d').textContent = 'Day ' + today;
      const h = hits();
      let result = null;
      if (h) { result = new Set(h[0][1]); h.slice(1).forEach(([, s]) => (result = new Set([...result].filter(x => s.has(x))))); }
      q('#lb-i').innerHTML = h ? h.map(([w, s]) => `index[<span class="w">"${LLD.esc(w)}"</span>] = {${[...s].join(', ')}}`).join('<br>') + `<br>∩ = {${[...result].join(', ')}} → ${result.size} book${result.size === 1 ? '' : 's'}` : 'Inverted index ready: ' + Object.keys(index).length + ' words → ISBNs. Type to search.';
      q('#lb-s').innerHTML = books.map(b => {
        const cls = result ? (result.has(b.isbn) ? 'hit' : 'miss') : '';
        return `<div class="bk ${cls}"><div><div class="ti">${LLD.esc(b.title)}<small>${LLD.esc(b.author)} · ISBN ${b.isbn}</small></div>
          <div class="cp">${b.items.map(it => `<button class="sp2 ${it.status}" data-bc="${it.bc}" style="background:${b.color}" title="${it.bc}: ${it.status.replace('_', ' ').toLowerCase()}${it.holder ? ' · ' + M(it.holder).name + (it.status === 'LOANED' ? ', due day ' + it.due : '') : ''}">${it.holder ? `<span class="who" style="background:${M(it.holder).c}"></span>` : ''}${it.bc.slice(-1)}</button>`).join('')}</div>
          <div class="line">${b.line.length ? 'waitlist: ' + b.line.map(id => `<i style="background:${M(id).c}" title="${M(id).name}"></i>`).join('') : ''}</div></div>
          <div class="acts"><button class="btn sm" data-b="${b.isbn}">Borrow</button><button class="btn sm" data-r="${b.isbn}">Reserve</button></div></div>`;
      }).join('');
      q('#lb-n').innerHTML = `<b>${me.name}'s inbox:</b> ` + (me.inbox.length ? me.inbox.slice(-2).map(LLD.esc).join(' · ') : 'no messages');
    }

    function checkout(isbn) {
      const b = books.find(x => x.isbn === isbn);
      T.call('Library', `checkout("${me.id}", "${isbn}")`, `${me.name} wants ${b.title}`);
      const ok = me.loans.length < 3 && me.fines === 0;
      T.call('Member', 'canBorrow()', `${me.loans.length} loans, fine Rs ${me.fines} → ${ok}`, ok ? '' : 'bad');
      if (!ok) { T.toast(`${me.name} cannot borrow: ${me.fines ? 'unpaid fine' : 'already has 3 books'}`, true); return; }
      const pick = b.items.find(i => i.status === 'ON_HOLD' && i.holder === me.id) || b.items.find(i => i.status === 'AVAILABLE');
      if (!pick) { T.call('Library', 'checkout → false', 'no copy AVAILABLE or ON_HOLD for this member: reserve instead', 'bad'); T.toast('No free copy. Use Reserve.', true); return; }
      const wasHold = pick.status === 'ON_HOLD';
      Object.assign(pick, { status: 'LOANED', holder: me.id, due: today + 14 });
      me.loans.push(pick.bc);
      T.call('BookItem', `${pick.bc}.status = LOANED`, `${wasHold ? 'collected hold' : 'from shelf'}, due day ${pick.due}`, 'ok');
      render();
    }
    function reserve(isbn) {
      const b = books.find(x => x.isbn === isbn);
      T.call('Library', `reserve("${me.id}", "${isbn}")`, '');
      if (b.items.some(i => i.status === 'AVAILABLE')) { T.toast('A copy is on the shelf: just borrow it'); T.call('Library', 'reserve', 'copy available, no need to queue', 'bad'); return; }
      if (b.line.includes(me.id)) { T.toast(`${me.name} is already in line`); return; }
      b.line.push(me.id);
      T.call('Library', `waitlist["${isbn}"].push_back`, `${me.name} is #${b.line.length} in line (FIFO deque)`, 'ok');
      render();
    }
    function giveBack(bc) {
      const b = books.find(x => x.items.some(i => i.bc === bc)), it = b.items.find(i => i.bc === bc);
      if (it.status !== 'LOANED') { T.toast(it.status === 'ON_HOLD' ? `On hold for ${M(it.holder).name}: they can Borrow it` : 'This copy is on the shelf'); return; }
      const m = M(it.holder), late = today - it.due, fine = Math.max(0, late) * 5;
      T.call('Library', `returnBook("${bc}")`, `${m.name} returns ${b.title}`);
      T.call('FlatPerDayFine', `fine(${late})`, late > 0 ? `${late} days late × Rs 5 = Rs ${fine}` : 'on time → Rs 0', fine ? 'bad' : 'ok');
      m.fines += fine;
      m.loans = m.loans.filter(x => x !== bc);
      if (b.line.length) {
        const nx = M(b.line.shift());
        Object.assign(it, { status: 'ON_HOLD', holder: nx.id, due: 0 });
        T.call('BookItem', `${bc}.status = ON_HOLD`, `kept for ${nx.name}, first in the waitlist`, 'st');
        T.call('EmailNotifier', `notify(${nx.name}, ...)`, `"${b.title}" is waiting for you`, 'ok');
        nx.inbox.push(`Day ${today}: "${b.title}" is waiting for you`);
        T.toast(`Email to ${nx.name}: your hold is ready`);
      } else {
        Object.assign(it, { status: 'AVAILABLE', holder: null, due: 0 });
        T.call('BookItem', `${bc}.status = AVAILABLE`, 'nobody waiting: back on the shelf');
      }
      render();
    }

    host.addEventListener('click', e => {
      const m = e.target.closest('[data-m]'); if (m) { me = M(m.dataset.m); render(); return; }
      const b = e.target.closest('[data-b]'); if (b) return checkout(b.dataset.b);
      const r = e.target.closest('[data-r]'); if (r) return reserve(r.dataset.r);
      const s = e.target.closest('[data-bc]'); if (s) return giveBack(s.dataset.bc);
      const x = e.target.closest('[data-x]');
      if (x?.dataset.x === 'pay') { if (!me.fines) { T.toast(`${me.name} owes nothing`); return; } T.call('Library', `payFine("${me.id}")`, `${me.name} paid Rs ${me.fines}`, 'ok'); me.fines = 0; render(); return; }
      if (x) {
        today += +x.dataset.x;
        const overdue = books.flatMap(bk => bk.items).filter(i => i.status === 'LOANED' && i.due < today).length;
        T.call('Library', `advanceDays(${x.dataset.x})`, `day ${today}` + (overdue ? `, ${overdue} cop${overdue > 1 ? 'ies' : 'y'} now overdue` : ''), 'st');
        render();
      }
    });
    let qt;
    q('#lb-q').addEventListener('input', e => {
      query = e.target.value; render();
      clearTimeout(qt);
      qt = setTimeout(() => { const h = hits(); if (h) T.call('Catalog', `search("${query.trim()}")`, h.map(([w, s]) => `${w}→${s.size}`).join(', ') + ' then intersect'); }, 400);
    });

    // open mid-use
    const pre = (mid, bc, due) => { const it = books.flatMap(x => x.items).find(i => i.bc === bc); Object.assign(it, { status: 'LOANED', holder: mid, due }); M(mid).loans.push(bc); };
    pre('m2', '222-1', 9); pre('m3', '555-1', 12); pre('m3', '666-1', 6);
    today = 3;
    render();
  }
});
}
