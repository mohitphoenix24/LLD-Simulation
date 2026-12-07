/* LLD Lab: router, page shell, call trace, UML renderer, state-machine renderer, code viewer */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};

/* ---------- syntax highlighter ---------- */
const KW = {
  cpp: new Set('alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false final float for friend if inline int long mutable namespace new noexcept nullptr operator override private protected public return short signed size_t static static_cast struct switch template this throw true try typedef typename union unsigned using virtual void volatile while string vector map set pair optional unique_ptr shared_ptr mutex lock_guard thread atomic deque unordered_map'.split(' ')),
  py: new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return self super try while with yield print len range min max sum any all list dict set tuple int str float bool isinstance'.split(' '))
};
const RE = {
  cpp: /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])')|(\b\d+(?:\.\d+)?L?\b)|(#\s*\w+)|([A-Za-z_]\w*)/g,
  py: /(#[^\n]*)|([frb]?"""[\s\S]*?"""|[frb]?"(?:\\.|[^"\\\n])*"|[frb]?'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|(@\w+)|([A-Za-z_]\w*)/g
};
function hl(code, lang) {
  let out = '', last = 0, m;
  const re = new RegExp(RE[lang].source, 'g');
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const t = m[0];
    let c = '';
    if (m[1]) c = 't-c'; else if (m[2]) c = 't-s'; else if (m[3]) c = 't-n'; else if (m[4]) c = 't-p';
    else if (KW[lang].has(t)) c = 't-k';
    else if (/^[A-Z]/.test(t)) c = 't-t';
    else if (code[re.lastIndex] === '(') c = 't-f';
    out += c ? `<span class="${c}">${esc(t)}</span>` : esc(t);
    last = re.lastIndex;
  }
  return out + esc(code.slice(last));
}

function hlLines(code, lang) {
  let open = null;
  return hl(code, lang).split('\n').map(l => {
    const pre = open ? `<span class="${open}">` : '';
    for (const m of l.matchAll(/<span class="([^"]+)">|<\/span>/g)) open = m[1] || null;
    return `<span class="ln">${pre}${l}${open ? '</span>' : ''}</span>`;
  }).join('');
}
function markLines(box, needles) {
  box._needles = needles;
  const pre = box.querySelector('pre');
  if (!pre || !box._lines) return;
  let first = null;
  pre.querySelectorAll('.ln').forEach((el, i) => {
    const on = !!needles && needles.some(n => n && box._lines[i]?.includes(n));
    el.classList.toggle('hl', on);
    if (on && !first) first = el;
  });
  if (first) pre.scrollTo({ top: Math.max(0, first.offsetTop - pre.clientHeight / 3), behavior: 'smooth' });
}

/* ---------- registry ---------- */
const problems = [];
const VIZ = {};
window.LLD = { register: p => problems.push(p), esc, $, $$, viz: (id, map) => (VIZ[id] = map) };
/* item helpers for step animations: box, pill, token, note, console */
LLD.V = {
  b: (x, y, w, h, l, s = '', o = {}) => ({ t: 'b', x, y, w, h, l, s, ...o }),
  p: (x, y, w, l, o = {}) => ({ t: 'p', x, y, w, h: 30, l, ...o }),
  t: (x, y, l, o = {}) => ({ t: 't', x, y, w: 40, h: 40, l, ...o }),
  n: (x, y, w, l, o = {}) => ({ t: 'n', x, y, w, h: 22, l, ...o }),
  H: { o: 0 },
  run: (h, rows) => {            // console animation for "Run it" steps
    let txt = '';
    return { h, it: { con: { t: 'c', x: 10, y: 10, w: 460, h: h - 20, l: '' } },
      f: rows.map(([say, hlt, out]) => { txt += (txt ? '\n' : '') + out; return [say, hlt, { con: { l: txt } }]; }) };
  }
};

let lang = store.get('lld-lang', 'cpp') === 'py' ? 'py' : 'cpp';
let disposers = [];
const app = $('#app');

function setLang(l) {
  lang = l;
  store.set('lld-lang', l);
  $$('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
  $$('.codebox[data-key]').forEach(renderCodeBox);
}

/* ---------- small UI helpers handed to simulations ---------- */
function makeTrace(panel, P) {
  const log = $('.log', panel), cls = $('.cls', panel);
  const chips = new Map();
  P.classes.forEach(c => {
    const s = document.createElement('span');
    s.textContent = c.n;
    s.title = 'Click a log line to jump to the code for its class';
    cls.appendChild(s);
    chips.set(c.n, s);
  });
  let count = 0;
  const T = {
    call(c, method, note = '', kind = '') {
      if (log.querySelector('.empty')) log.innerHTML = '';
      const e = document.createElement('div');
      e.className = 'e new' + (kind ? ' k-' + kind : '');
      e.dataset.c = c;
      e.innerHTML = `<span class="c">${esc(c)}</span>.${esc(method)}${note ? `<span class="n">${esc(note)}</span>` : ''}`;
      log.prepend(e);
      if (++count > 160) log.lastElementChild.remove();
      const chip = chips.get(c);
      if (chip) { chip.classList.add('hot'); clearTimeout(chip._t); chip._t = setTimeout(() => chip.classList.remove('hot'), 1100); }
      const box = $(`.uml .box[data-n="${c}"]`);
      if (box) { box.classList.add('hot'); clearTimeout(box._t); box._t = setTimeout(() => box.classList.remove('hot'), 1100); }
    },
    clear() { log.innerHTML = '<div class="empty">Use the controls on the left. Every method the system runs appears here, newest first.</div>'; count = 0; },
    toast(msg, bad = false) {
      const t = $('.toast', panel.parentElement);
      t.textContent = msg;
      t.className = 'toast show' + (bad ? ' bad' : '');
      clearTimeout(t._t);
      t._t = setTimeout(() => t.classList.remove('show'), 2200);
    },
    every(ms, fn) { const id = setInterval(fn, ms); disposers.push(() => clearInterval(id)); return id; },
    later(ms, fn) { const id = setTimeout(fn, ms); disposers.push(() => clearTimeout(id)); return id; },
    onDispose(fn) { disposers.push(fn); },
    fsm: drawFSM
  };
  log.addEventListener('click', e => {
    const row = e.target.closest('.e');
    if (!row) return;
    const c = P.classes.find(x => x.n === row.dataset.c);
    if (c) gotoStep(c.step);
  });
  $('header button', panel).onclick = () => T.clear();
  T.clear();
  return T;
}

function gotoStep(key) {
  const el = $(`.step[data-key="${key}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

/* ---------- state-machine diagram ---------- */
function drawFSM(host, spec) {
  const W = spec.w, H = spec.h, bw = spec.bw || 124, bh = 40;
  const pos = Object.fromEntries(spec.nodes.map(n => [n.id, n]));
  const edge = (e, i) => {
    const a = pos[e.from], b = pos[e.to];
    const bend = e.bend ?? 0;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const cx = mx - dy / L * bend, cy = my + dx / L * bend;
    const clip = (p, q) => {           // point where segment p->q leaves box p
      const ux = q.x - p.x, uy = q.y - p.y;
      const t = Math.min(Math.abs((bw / 2 + 4) / (ux || 1e-6)), Math.abs((bh / 2 + 4) / (uy || 1e-6)));
      return { x: p.x + ux * t, y: p.y + uy * t };
    };
    const s = clip(a, { x: cx, y: cy }), t = clip(b, { x: cx, y: cy });
    const lx = (s.x + 2 * cx + t.x) / 4, ly = (s.y + 2 * cy + t.y) / 4;
    return `<path id="fe${i}" data-k="${e.from}>${e.to}" d="M${s.x},${s.y} Q${cx},${cy} ${t.x},${t.y}" marker-end="url(#fa)"/>
      <text class="el" x="${lx}" y="${ly + (e.dy || 0)}" text-anchor="middle">${esc(e.label)}</text>`;
  };
  host.classList.add('fsm');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="State machine">
    <defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--mute);stroke:none"/></marker></defs>
    ${spec.edges.map(edge).join('')}
    ${spec.nodes.map(n => `<g class="node" data-id="${n.id}"><rect x="${n.x - bw / 2}" y="${n.y - bh / 2}" width="${bw}" height="${bh}" rx="12"/><text x="${n.x}" y="${n.y + 5}">${esc(n.label)}</text></g>`).join('')}
  </svg>`;
  let prev = null;
  return {
    set(id) {
      $$('.node', host).forEach(g => g.classList.toggle('on', g.dataset.id === id));
      $$('path', host).forEach(p => p.classList.toggle('on', p.dataset.k === `${prev}>${id}`));
      prev = id;
    }
  };
}

/* ---------- UML class diagram ---------- */
const CW = 7.6;   // mono char width at 12.5px
function boxSize(c) {
  const lines = [c.n, ...(c.f || []), ...(c.m || [])];
  const w = Math.max(170, Math.max(...lines.map(l => l.length)) * CW + 26);
  const h = 44 + (c.f?.length ? c.f.length * 18 + 8 : 0) + (c.m?.length ? c.m.length * 18 + 8 : 0);
  return { w, h };
}
function renderUML(host, det, P) {
  const B = {};
  P.classes.forEach(c => { const s = boxSize(c); B[c.n] = { ...s, x: c.x, y: c.y, cx: c.x + s.w / 2, cy: c.y + s.h / 2 }; });
  const W = Math.max(...Object.values(B).map(b => b.x + b.w)) + 30;
  const H = Math.max(...Object.values(B).map(b => b.y + b.h)) + 30;
  const anchor = (b, tx, ty) => {
    const dx = tx - b.cx, dy = ty - b.cy;
    const t = Math.min(Math.abs(b.w / 2 / (dx || 1e-6)), Math.abs(b.h / 2 / (dy || 1e-6)));
    return [b.cx + dx * t, b.cy + dy * t];
  };
  const kinds = {
    inh: { s: '', e: 'url(#u-tri)', d: false, l: 'is a' },
    impl: { s: '', e: 'url(#u-tri)', d: true, l: 'implements' },
    comp: { s: 'url(#u-dia)', e: '', d: false, l: 'owns' },
    agg: { s: 'url(#u-odia)', e: '', d: false, l: 'has' },
    assoc: { s: '', e: 'url(#u-arr)', d: false, l: 'uses' },
    dep: { s: '', e: 'url(#u-arr)', d: true, l: 'depends on' }
  };
  const edges = P.edges.map(([a, b, k, label]) => {
    const A = B[a], Z = B[b], K = kinds[k];
    if (!A || !Z) { console.warn('uml edge', a, b); return ''; }
    const [x1, y1] = anchor(A, Z.cx, Z.cy), [x2, y2] = anchor(Z, A.cx, A.cy);
    const lab = label ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 6}" text-anchor="middle">${esc(label)}</text>` : '';
    return `<g class="edge${K.d ? ' dash' : ''}" data-a="${a}" data-b="${b}"><path d="M${x1},${y1} L${x2},${y2}" ${K.s ? `marker-start="${K.s}"` : ''} ${K.e ? `marker-end="${K.e}"` : ''}/>${lab}</g>`;
  }).join('');
  const boxes = P.classes.map(c => {
    const b = B[c.n];
    let y = b.y + 44, rows = '';
    const kind = { interface: '«interface»', abstract: '«abstract»', enum: '«enum»', struct: '«struct»' }[c.k] || '';
    if (c.f?.length) { rows += `<line x1="${b.x}" x2="${b.x + b.w}" y1="${y}" y2="${y}"/>`; y += 4; c.f.forEach(f => { y += 18; rows += `<text x="${b.x + 12}" y="${y - 4}">${esc(f)}</text>`; }); y += 4; }
    if (c.m?.length) { rows += `<line x1="${b.x}" x2="${b.x + b.w}" y1="${y}" y2="${y}"/>`; y += 4; c.m.forEach(m => { y += 18; rows += `<text x="${b.x + 12}" y="${y - 4}">${esc(m)}</text>`; }); }
    return `<g class="box" data-n="${esc(c.n)}" tabindex="0" role="button" aria-label="${esc(c.n)}">
      <rect class="b" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10"/>
      <rect class="h" x="${b.x + 1}" y="${b.y + 1}" width="${b.w - 2}" height="42" rx="9"/>
      ${kind ? `<text class="k" x="${b.cx}" y="${b.y + 15}" text-anchor="middle">${kind}</text>` : ''}
      <text class="t" x="${b.cx}" y="${b.y + (kind ? 34 : 27)}" text-anchor="middle">${esc(c.n)}</text>${rows}</g>`;
  }).join('');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="min-width:${Math.min(W, 720)}px" role="img" aria-label="Class diagram">
    <defs>
      <marker id="u-tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L11,6 L1,11 z" style="fill:var(--panel);stroke:var(--mute);stroke-width:1.5"/></marker>
      <marker id="u-arr" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L11,6 L1,11" style="fill:none;stroke:var(--mute);stroke-width:1.5"/></marker>
      <marker id="u-dia" viewBox="0 0 16 10" refX="1" refY="5" markerWidth="16" markerHeight="10" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,5 L8,1 L15,5 L8,9 z" style="fill:var(--mute);stroke:var(--mute)"/></marker>
      <marker id="u-odia" viewBox="0 0 16 10" refX="1" refY="5" markerWidth="16" markerHeight="10" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,5 L8,1 L15,5 L8,9 z" style="fill:var(--panel);stroke:var(--mute)"/></marker>
    </defs>${edges}${boxes}</svg>`;

  const select = (n, focus = true) => {
    const c = P.classes.find(x => x.n === n);
    $$('.box', host).forEach(g => { g.classList.toggle('sel', g.dataset.n === n); });
    const linked = new Set([n]);
    $$('.edge', host).forEach(e => { const on = e.dataset.a === n || e.dataset.b === n; e.classList.toggle('on', on); if (on) { linked.add(e.dataset.a); linked.add(e.dataset.b); } });
    $$('.box', host).forEach(g => g.classList.toggle('dim', focus && !linked.has(g.dataset.n)));
    if (!focus) { $$('.box', host).forEach(g => g.classList.remove('sel')); $$('.edge', host).forEach(e => e.classList.remove('on')); }
    const rel = P.edges.filter(e => e[0] === n || e[1] === n).map(([a, b, k, l]) => `<li><code>${esc(a)}</code> ${esc(l || kinds[k].l)} <code>${esc(b)}</code></li>`).join('');
    det.innerHTML = `<h3>${esc(c.n)}</h3><div class="k">${esc(c.k || 'class')}</div><p>${c.r}</p>
      ${rel ? `<b>Relationships</b><ul>${rel}</ul>` : ''}
      <button class="btn sm" data-go="${c.step}">Show its code</button>`;
  };
  host.addEventListener('click', e => { const g = e.target.closest('.box'); if (g) select(g.dataset.n); });
  host.addEventListener('keydown', e => { const g = e.target.closest('.box'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.n); } });
  det.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) gotoStep(b.dataset.go); });
  const hub = P.classes.map(c => [c.n, P.edges.filter(e => e[0] === c.n || e[1] === c.n).length]).sort((a, b) => b[1] - a[1])[0][0];
  select(hub, false);
}

/* ---------- step animations ---------- */
function mountViz(el, V, box) {
  const W = 480, H = V.h || 200, F = V.f;
  const ids = Object.keys(V.it);
  el.innerHTML = `<div class="vz-st"><div class="vz-in" style="width:${W}px;height:${H}px">
      <svg class="vz-ar" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><marker id="va-${el.dataset.vz}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs><g></g></svg>
      ${ids.map(id => `<div class="vz-i" data-i="${id}"><b></b><small></small></div>`).join('')}</div></div>
    <div class="vz-cap"><span class="vz-n"></span><span class="vz-t"></span></div>
    <div class="vz-bar"><button data-a="restart" aria-label="Restart">&#8634;</button><button data-a="prev" aria-label="Previous step">&#8249;</button><button data-a="play" class="vz-play" aria-label="Play">&#9654;</button><button data-a="next" aria-label="Next step">&#8250;</button>
      <div class="vz-dots">${F.map((_, i) => `<button data-a="go" data-n="${i}" aria-label="Frame ${i + 1}"></button>`).join('')}</div></div>`;
  const st = el.querySelector('.vz-st'), inn = el.querySelector('.vz-in'), g = el.querySelector('.vz-ar g');
  const ro = new ResizeObserver(() => { const k = Math.max(0.8, Math.min(1.35, st.clientWidth / W)); inn.style.transform = `scale(${k})`; st.style.height = H * k + 'px'; inn.parentElement.style.setProperty('--vw', W * k + 'px'); });
  ro.observe(st); disposers.push(() => ro.disconnect());
  let cur = -1, timer = null;
  function stateAt(i) {
    const S = Object.fromEntries(ids.map(id => [id, { o: 1, k: '', ...V.it[id] }]));
    let ar = [];
    for (let k = 0; k <= i; k++) {
      const [, , ch = {}, a] = F[k];
      for (const id in ch) Object.assign(S[id] ||= {}, ch[id]);
      if (a) ar = a;
    }
    return { S, ar };
  }
  function draw(i) {
    cur = i;
    const { S, ar } = stateAt(i);
    for (const id of ids) {
      const d = S[id], e = inn.querySelector(`[data-i="${id}"]`);
      e.className = `vz-i t-${d.t || 'b'} ${d.k ? 'k-' + d.k : ''}`;
      Object.assign(e.style, { left: d.x + 'px', top: d.y + 'px', width: d.w + 'px', height: d.h + 'px', opacity: d.o });
      if (d.c) e.style.setProperty('--c', d.c);
      e.querySelector('b').textContent = d.l ?? '';
      e.querySelector('small').textContent = d.s ?? '';
    }
    g.innerHTML = ar.map(([a, b, lab, kind = '']) => {
      const A = S[a], B = S[b]; if (!A || !B) return '';
      const ac = [A.x + A.w / 2, A.y + A.h / 2], bc = [B.x + B.w / 2, B.y + B.h / 2];
      const clip = (R, c, to) => { const dx = to[0] - c[0], dy = to[1] - c[1]; const t = Math.min(Math.abs((R.w / 2 + 5) / (dx || 1e-6)), Math.abs((R.h / 2 + 5) / (dy || 1e-6)), 1); return [c[0] + dx * t, c[1] + dy * t]; };
      const [x1, y1] = clip(A, ac, bc), [x2, y2] = clip(B, bc, ac);
      return `<g class="vz-a ${kind}"><path d="M${x1},${y1} L${x2},${y2}" marker-end="url(#va-${el.dataset.vz})"/>${lab ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 5}" text-anchor="middle">${esc(lab)}</text>` : ''}</g>`;
    }).join('');
    const fr = F[i] || ['Press play to watch this step run.', ''];
    el.querySelector('.vz-n').textContent = i >= 0 ? `${i + 1}/${F.length}` : '';
    el.querySelector('.vz-t').textContent = fr[0];
    el.querySelectorAll('.vz-dots button').forEach((b, k) => b.classList.toggle('on', k <= i));
    if (box) markLines(box, fr[1] ? fr[1].split('|') : null);
  }
  const stop = () => { clearInterval(timer); timer = null; el.querySelector('.vz-play').innerHTML = '&#9654;'; el.classList.remove('playing'); };
  const play = () => {
    if (cur >= F.length - 1) draw(-1);
    stop(); el.classList.add('playing');
    el.querySelector('.vz-play').innerHTML = '&#10073;&#10073;';
    const adv = () => { if (cur >= F.length - 1) return stop(); draw(cur + 1); };
    adv(); timer = setInterval(adv, V.ms || 2600);
  };
  disposers.push(stop);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'play') return timer ? stop() : play();
    stop();
    if (a === 'restart') draw(0);
    if (a === 'prev') draw(Math.max(0, cur - 1));
    if (a === 'next') draw(Math.min(F.length - 1, cur + 1));
    if (a === 'go') draw(+b.dataset.n);
  });
  draw(-1);
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); play(); } }, { threshold: 0.6 });
  io.observe(el); disposers.push(() => io.disconnect());
}

/* ---------- code boxes ---------- */
let current = null;
function renderCodeBox(box) {
  const P = current; if (!P) return;
  const key = box.dataset.key;
  const src = window.CODE?.[P.code]?.[lang]?.[key];
  const step = P.steps.find(s => s.key === key);
  const pre = $('.body', box);
  $$('header [data-l]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang));
  $('.fn', box).textContent = `${P.code}.${lang}`;
  if (key === '__full') {
    const all = window.CODE[P.code][lang];
    const txt = Object.values(all).join('\n\n');
    box._txt = txt;
    pre.innerHTML = `<pre><code>${hl(txt, lang)}</code></pre>`;
  } else if (src) {
    box._txt = src;
    box._lines = src.split('\n');
    pre.innerHTML = `<pre><code>${hlLines(src, lang)}</code></pre>`;
    if (box._needles) markLines(box, box._needles);
  } else {
    box._txt = '';
    pre.innerHTML = `<div class="none">${step?.none?.[lang] || (lang === 'py'
      ? 'Python needs no separate step here: these methods are written inside the state classes of the previous step, because Python does not need forward declarations.'
      : 'C++ needs no separate code for this step.')}</div>`;
  }
}
function codeBox(key) {
  return `<div class="codebox" data-key="${key}"><header><span class="fn"></span><span class="grow"></span>
    <button data-l="cpp">C++</button><button data-l="py">Python</button><button data-copy>Copy</button></header><div class="body"></div></div>`;
}
document.addEventListener('click', async e => {
  const l = e.target.closest('.codebox [data-l], .lang [data-l]');
  if (l) { setLang(l.dataset.l); return; }
  const c = e.target.closest('[data-copy]');
  if (c) {
    const box = c.closest('.codebox');
    try { await navigator.clipboard.writeText(box._txt || ''); c.textContent = 'Copied'; }
    catch { c.textContent = 'Select and copy'; }
    setTimeout(() => (c.textContent = 'Copy'), 1500);
  }
  const s = e.target.closest('[data-scroll]');
  if (s) { e.preventDefault(); $('#' + s.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' }); }
});

/* ---------- pages ---------- */
const PAT_ICON = {
  Singleton: '<circle cx="17" cy="17" r="8" fill="currentColor"/><circle cx="17" cy="17" r="14" fill="none" stroke="currentColor" stroke-width="2"/>',
  Strategy: '<path d="M4 17h10M14 17l8-9h8M14 17l8 9h8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  Factory: '<path d="M4 30V14l8 5v-5l8 5v-5l10 6v10z" fill="currentColor"/><rect x="24" y="4" width="5" height="10" fill="currentColor"/>',
  Observer: '<circle cx="9" cy="17" r="5" fill="currentColor"/><path d="M18 10q6 7 0 14M23 6q10 11 0 22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  State: '<rect x="3" y="12" width="11" height="10" rx="3" fill="currentColor"/><rect x="20" y="12" width="11" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M14 17h5" stroke="currentColor" stroke-width="2.5"/>',
  'Chain of Responsibility': '<rect x="2" y="13" width="8" height="8" rx="2" fill="currentColor"/><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor"/><rect x="24" y="13" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 17h3M21 17h3" stroke="currentColor" stroke-width="2"/>',
  Command: '<path d="M6 8h22v18H6z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M11 14l4 3-4 3M17 21h6" fill="none" stroke="currentColor" stroke-width="2.5"/>',
  Facade: '<rect x="4" y="5" width="26" height="9" rx="2" fill="currentColor"/><rect x="4" y="18" width="7" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="18" width="7" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="23" y="18" width="7" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  Lock: '<rect x="7" y="15" width="20" height="15" rx="3" fill="currentColor"/><path d="M11 15v-4a6 6 0 0 1 12 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/>',
  Index: '<path d="M5 7h24M5 14h16M5 21h20M5 28h10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  Queue: '<rect x="3" y="11" width="7" height="12" rx="2" fill="currentColor"/><rect x="13" y="11" width="7" height="12" rx="2" fill="currentColor" opacity=".65"/><rect x="23" y="11" width="7" height="12" rx="2" fill="currentColor" opacity=".35"/>',
  Money: '<rect x="3" y="9" width="28" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="17" cy="17" r="4.5" fill="currentColor"/>',
  Retry: '<path d="M27 18a10 10 0 1 1-3.2-8.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M26 4v7h-7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  Bucket: '<path d="M6 10h22l-3 19H9z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="13" cy="21" r="2.5" fill="currentColor"/><circle cx="20" cy="22" r="2.5" fill="currentColor"/><path d="M17 3v4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'
};

function home() {
  document.title = 'LLD Lab';
  app.innerHTML = `<div class="wrap hero">
      <h1>Low-level design you can operate</h1>
      <p>Nine classic interview problems, each built as a working machine. Press its buttons, watch which class handles every call, then read the C++ and Python that does the work, one step at a time.</p>
      <div class="legend"><span><b>Live simulation</b> of the real thing</span><span><b>Call trace</b> linked to the code</span><span><b>Class diagram</b> you can explore</span><span><b>Patterns</b> and why they fit</span><span><b>C++ and Python</b>, compiled and run</span></div>
    </div>
    <div class="wrap grid7">${problems.map(p => `<a class="tile" href="#${p.id}" style="--acc:${p.accent};--acc-ink:${p.accentInk}">
      <div class="art">${p.art}</div>
      <div class="meta"><h3>${esc(p.name)}</h3><p>${esc(p.short)}</p><div class="chips">${p.concepts.slice(0, 4).map(c => `<span>${esc(c)}</span>`).join('')}</div></div></a>`).join('')}</div>`;
}

function page(P) {
  current = P;
  document.title = P.name + ' · LLD Lab';
  const i = problems.indexOf(P), prev = problems[(i + problems.length - 1) % problems.length], next = problems[(i + 1) % problems.length];
  const secs = [['sim', 'Simulation'], ['req', 'Requirements'], ['uml', 'Class diagram'], ['pat', 'Patterns'], ['build', 'Build it step by step'], ['qa', 'Interview follow-ups'], ['src', 'Full source']];
  app.innerHTML = `<div class="pg" style="--acc:${P.accent};--acc-ink:${P.accentInk}">
    <div class="band"><div class="wrap">
      <div><h1>${esc(P.name)}</h1><p>${P.tagline}</p><div class="chips">${P.concepts.map(c => `<span>${esc(c)}</span>`).join('')}</div></div>
      <div class="pn"><a href="#${prev.id}" title="Previous: ${esc(prev.name)}" aria-label="Previous problem">&#8592;</a><a href="#${next.id}" title="Next: ${esc(next.name)}" aria-label="Next problem">&#8594;</a></div>
    </div></div>
    <nav class="secnav" aria-label="Sections"><div class="wrap">${secs.map(([id, t]) => `<a href="#${P.id}" data-scroll="${id}">${t}</a>`).join('')}</div></nav>
    <div class="wrap simrow" id="sim">
      <div class="stage"><div class="toast"></div><div class="simhost"></div></div>
      <aside class="tracep" aria-label="Call trace"><header><b>Call trace</b><button>Clear</button></header><div class="cls"></div><div class="log" aria-live="polite"></div></aside>
    </div>
    <section class="sec" id="req"><div class="wrap"><h2>What we are building</h2><p class="lead">${P.req.lead}</p>
      <div class="req"><section><h3>Must do</h3><ul>${P.req.fn.map(x => `<li>${x}</li>`).join('')}</ul></section>
      <section><h3>Must hold true</h3><ul>${P.req.nfn.map(x => `<li>${x}</li>`).join('')}</ul></section>
      <section><h3>Core entities</h3><ul>${P.req.ent.map(x => `<li>${x}</li>`).join('')}</ul></section></div>
      <div class="flow">${P.req.flow.map((f, k) => (k ? '<i>&#8594;</i>' : '') + `<span>${f}</span>`).join('')}</div>
    </div></section>
    <section class="sec" id="uml"><div class="wrap"><h2>Class diagram</h2><p class="lead">Click a class to see its job and its relationships. Boxes flash here and in the trace while the simulation calls them.</p>
      <div class="umlwrap"><div class="uml"></div><div class="cdet"></div></div>
      <div class="ukey">
        <span><svg width="44" height="12"><path d="M2 6h30" stroke="currentColor"/><path d="M32 1l10 5-10 5z" fill="none" stroke="currentColor"/></svg>is a (inheritance)</span>
        <span><svg width="44" height="12"><path d="M2 6h30" stroke="currentColor" stroke-dasharray="5 4"/><path d="M32 1l10 5-10 5z" fill="none" stroke="currentColor"/></svg>implements</span>
        <span><svg width="44" height="12"><path d="M1 6l7-4 7 4-7 4z" fill="currentColor"/><path d="M15 6h28" stroke="currentColor"/></svg>owns (composition)</span>
        <span><svg width="44" height="12"><path d="M1 6l7-4 7 4-7 4z" fill="none" stroke="currentColor"/><path d="M15 6h28" stroke="currentColor"/></svg>has (aggregation)</span>
        <span><svg width="44" height="12"><path d="M2 6h38M34 2l6 4-6 4" fill="none" stroke="currentColor"/></svg>uses</span>
      </div></div></section>
    <section class="sec" id="pat"><div class="wrap"><h2>Design patterns in play</h2><p class="lead">Each pattern solves one specific pain in this problem. Name the pain first in an interview, then the pattern.</p>
      <div class="pats">${P.patterns.map(p => `<div class="pat"><h3><svg viewBox="0 0 34 34" style="color:var(--acc-ink);background:var(--acc);border-radius:9px;padding:4px">${PAT_ICON[p.icon || p.name] || PAT_ICON.Strategy}</svg>${esc(p.name)}</h3>
        <div class="w">Where: ${p.where}</div><p>${p.why}</p></div>`).join('')}</div></div></section>
    <section class="sec" id="build"><div class="wrap"><h2>Build it step by step</h2><p class="lead">Each step adds one layer. Put the steps together in order and you have the complete program, which compiles and runs as is. Switch language in any code panel.</p>
      <div class="steps">${P.steps.map(s => `<div class="step" data-key="${s.key}"><div class="ex"><h3>${esc(s.title)}</h3>${s.body}${VIZ[P.id]?.[s.key] ? `<div class="vz" data-vz="${s.key}"></div>` : ''}</div>${codeBox(s.key)}</div>`).join('')}</div></div></section>
    <section class="sec" id="qa"><div class="wrap"><h2>Interview follow-ups</h2><p class="lead">What interviewers ask once the basic design is on the board.</p>
      <div class="qa">${P.qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><div>${a}</div></details>`).join('')}</div></div></section>
    <section class="sec" id="src"><div class="wrap"><h2>Full source</h2><p class="lead">All steps joined into one file. Build with <code>g++ -std=c++17 -pthread ${P.code}.cpp</code> or run <code>python3 ${P.code}.py</code>.</p>
      <div class="full">${codeBox('__full')}</div></div></section>
  </div>`;
  $$('.codebox').forEach(renderCodeBox);
  $$('.vz[data-vz]').forEach(el => mountViz(el, VIZ[P.id][el.dataset.vz], el.closest('.step').querySelector('.codebox')));
  renderUML($('.uml'), $('.cdet'), P);
  const panel = $('.tracep');
  const T = makeTrace(panel, P);
  try { P.sim($('.simhost'), T); } catch (err) { console.error(err); $('.simhost').textContent = 'Simulation failed to start: ' + err.message; }
}

function route() {
  disposers.forEach(f => f()); disposers = [];
  current = null;
  const id = location.hash.slice(1);
  const P = problems.find(p => p.id === id);
  $$('.nav a').forEach(a => { if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const cur = $('.nav a[aria-current]'), nav = $('.nav');
  if (cur && nav) nav.scrollLeft = Math.max(0, cur.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + cur.offsetWidth / 2);
  if (P) page(P); else home();
  window.scrollTo(0, 0);
}

window.addEventListener('DOMContentLoaded', () => {
  $('.nav').innerHTML = problems.map(p => `<a href="#${p.id}">${esc(p.name)}</a>`).join('');
  setLang(lang);
  route();
});
window.addEventListener('hashchange', route);
}
