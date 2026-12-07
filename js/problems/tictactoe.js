{
const XC = '#ff4f6d', OC = '#1f9fe8';
const xMark = `<svg viewBox="0 0 40 40"><path d="M9 9l22 22M31 9L9 31" stroke="${XC}" stroke-width="7" stroke-linecap="round"/></svg>`;
const oMark = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="none" stroke="${OC}" stroke-width="7"/></svg>`;

LLD.register({
  id: 'tic-tac-toe', code: 'tictactoe', name: 'Tic Tac Toe', accent: '#ffd23f', accentInk: '#1a1410',
  short: 'An N×N game with O(1) win detection, undo, and an unbeatable minimax player.',
  tagline: 'Small enough to finish in an interview, deep enough to show off: checking a win in O(1) with counters, players as strategies, undo with a move stack, and minimax with alpha-beta pruning.',
  concepts: ['O(1) win check', 'Strategy', 'Minimax', 'Alpha-beta', 'Undo stack'],
  art: `<svg viewBox="0 0 240 150"><rect x="50" y="5" width="140" height="140" rx="16" fill="#1a1410"/><path d="M97 20v110M143 20v110M65 52h110M65 98h110" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>
    <path d="M70 26l18 18M88 26L70 44" stroke="${XC}" stroke-width="6" stroke-linecap="round"/><circle cx="120" cy="75" r="11" fill="none" stroke="${OC}" stroke-width="6"/><path d="M112 26l18 18M130 26l-18 18" stroke="${XC}" stroke-width="6" stroke-linecap="round"/><circle cx="166" cy="121" r="11" fill="none" stroke="${OC}" stroke-width="6"/><path d="M157 26l18 18M175 26l-18 18" stroke="${XC}" stroke-width="6" stroke-linecap="round"/><path d="M64 35h112" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`,
  req: {
    lead: 'Two players take turns placing X and O on an N×N board. The first to fill a whole row, column or diagonal wins; a full board with no line is a draw.',
    fn: ['Board of any size N (3 by default)', 'Players can be humans or computer strategies', 'Reject moves outside the board or on a taken cell', 'Detect win or draw right after each move', 'Undo the last move', 'An AI that never loses on 3×3'],
    nfn: ['Win check must not scan the board: O(1) per move', 'New player types (network, random, AI) without changing Game', 'Game logic independent of the user interface'],
    ent: ['<b>Game</b>: turns, state, history', '<b>Board</b>: the grid', '<b>WinChecker</b>: line counters', '<b>Player</b> with a <b>PlayerStrategy</b>', '<b>Symbol</b>, <b>Move</b>, <b>GameState</b>'],
    flow: ['current player decides', 'Game.play(move)', 'validate', 'Board.place', 'WinChecker.apply (O(1))', 'WON / DRAW / next turn']
  },
  classes: [
    { n: 'Board', x: 20, y: 20, f: ['n', 'grid', 'filled'], m: ['place(m, s)', 'clear(m)', 'emptyCells()', 'full()'], step: 'board', r: 'The grid and a filled counter, so full() is O(1). Knows nothing about turns or winning.' },
    { n: 'WinChecker', x: 20, y: 260, f: ['rows[n]', 'cols[n]', 'diag', 'anti'], m: ['apply(m, s)', 'undo(m, s)'], step: 'wincheck', r: 'X adds +1 and O adds -1 to the move\'s row, column and diagonals. A line whose total reaches ±n is complete. O(1) per move.' },
    { n: 'Game', x: 380, y: 20, f: ['board', 'checker', 'players[2]', 'history', 'turn', 'state'], m: ['play(move)', 'undo()', 'run()'], step: 'game', r: 'Runs turns. Validates a move, places it, asks WinChecker, updates the state, and keeps a history stack for undo.' },
    { n: 'Symbol', k: 'enum', x: 400, y: 300, f: ['NONE', 'X', 'O'], step: 'symbols', r: 'What a cell holds.' },
    { n: 'GameState', k: 'enum', x: 400, y: 440, f: ['IN_PROGRESS', 'WON', 'DRAW'], step: 'game', r: 'Where the game stands.' },
    { n: 'Move', k: 'struct', x: 200, y: 470, f: ['row', 'col'], step: 'symbols', r: 'A cell coordinate.' },
    { n: 'Player', x: 720, y: 20, f: ['name', 'symbol', 'strategy'], m: ['decide(board)'], step: 'player', r: 'A name, a symbol, and a strategy that picks moves. Game treats humans and bots the same way.' },
    { n: 'PlayerStrategy', k: 'interface', x: 720, y: 200, m: ['nextMove(board, me)'], step: 'strategy', r: 'How a player chooses a move. A human UI, a network peer and an AI are all strategies.' },
    { n: 'RandomStrategy', x: 640, y: 330, m: ['nextMove(board, me)'], step: 'strategy', r: 'Picks any empty cell. Useful as a weak opponent and for tests.' },
    { n: 'MinimaxStrategy', x: 860, y: 330, m: ['nextMove(board, me)', 'score(b, me, turn, ...)'], step: 'strategy', r: 'Tries every move, assumes the opponent replies perfectly, and picks the move with the best guaranteed outcome. Alpha-beta pruning skips lines that cannot change the answer.' }
  ],
  edges: [
    ['Game', 'Board', 'comp'], ['Game', 'WinChecker', 'comp'], ['Game', 'Player', 'comp', '2'], ['Player', 'PlayerStrategy', 'assoc'],
    ['RandomStrategy', 'PlayerStrategy', 'impl'], ['MinimaxStrategy', 'PlayerStrategy', 'impl'], ['Game', 'GameState', 'assoc'], ['Board', 'Symbol', 'assoc'], ['Game', 'Move', 'dep', 'history']
  ],
  patterns: [
    { name: 'Strategy', where: '<code>PlayerStrategy</code>', why: 'Game calls <code>player.decide(board)</code> and never asks whether the player is a person or a bot. Switch the opponent in the simulation without restarting.' },
    { name: 'Command (undo)', icon: 'Command', where: '<code>Game::history</code>', why: 'Each move is stored with its symbol. Undo pops it and reverses both the board and the counters. The same stack gives replays and move lists for free.' },
    { name: 'O(1) counters', icon: 'Index', where: '<code>WinChecker</code>', why: 'Scanning after each move is O(n²) or O(n). Keeping a running total per line makes the win test four additions and four comparisons, whatever the board size.' }
  ],
  steps: [
    { key: 'symbols', title: 'Symbols and moves', body: `<p>Three cell values (NONE, X, O), a helper for the opponent's symbol, and a <code>Move</code> with a row and a column.</p>` },
    { key: 'board', title: 'The board', body: `<p>An n×n grid plus a <code>filled</code> counter so <code>full()</code> is O(1). <code>place</code> and <code>clear</code> are symmetrical, which is exactly what undo and minimax need.</p>` },
    { key: 'wincheck', title: 'O(1) win detection', body: `<p>Give X the value +1 and O the value −1. Keep a total for each row, each column and the two diagonals.</p><ul><li>After a move, add its value to its row, column, and to <code>diag</code> if r = c, and to <code>anti</code> if r + c = n − 1.</li><li>If any of those four totals reaches <b>+n or −n</b>, that line is all one symbol: the mover wins.</li></ul><p>A line with both symbols can never reach ±n, so no scan is ever needed. Watch the bars beside the board in the simulation.</p><div class="tip">Undo is the same call with the sign flipped.</div>` },
    { key: 'strategy', title: 'Players as strategies, and minimax', body: `<p><b>Minimax</b> scores a position from the AI's point of view: +10 − depth for a win, depth − 10 for a loss, 0 for a draw. On its turn it takes the max over its moves; on the opponent's turn, the min.</p><p><b>Alpha-beta</b> tracks the best score each side is already guaranteed (alpha for us, beta for them). When beta ≤ alpha, the rest of that branch cannot matter, so it is skipped. On an empty 3×3 board this cuts the work several times over.</p><p>Turn on <b>Show minimax scores</b> to see the value of every empty cell.</p>` },
    { key: 'player', title: 'The player', body: `<p>A player is a name, a symbol and a strategy. <code>decide()</code> simply asks the strategy, so a human UI would be a strategy that waits for a click.</p>` },
    { key: 'game', title: 'The game loop and undo', body: `<p><code>play()</code> rejects a move if the game is over, the cell is off the board or taken. Otherwise it places, records history, asks the checker, and either ends the game or switches turn.</p><p><code>undo()</code> pops the last move, clears it from the board and counters, and switches turn back unless the game had ended (a winning move never switched turn).</p>` },
    { key: 'main', title: 'Run it', body: `<p>Perfect play against perfect play always ends in a draw. Then a scripted game fills row 0 for X, shows the win, and undoes the last move.</p>` }
  ],
  qa: [
    ['Why not check the whole board after each move?', 'It works for 3×3, but it is O(n²) per move. The counter trick is O(1) regardless of n and is what the interviewer is looking for.'],
    ['How would you support K in a row on a bigger board (Gomoku)?', 'Counters no longer work because lines are longer than K. From the last move, walk in each of the 4 directions counting the same symbol, both ways. That is O(K) per move.'],
    ['Minimax is too slow on 4×4. What now?', 'Limit the depth and score unfinished positions with a heuristic (open lines for me minus open lines for them), order moves (centre first) so pruning works better, and cache positions in a transposition table.'],
    ['How would you make it multiplayer over a network?', 'A RemoteStrategy whose nextMove waits for a message. The server holds the real Game and validates every move, so clients cannot cheat.'],
    ['Where would a UI plug in?', 'The Game publishes events (MovePlayed, GameOver) to observers. A console, a web page or a test harness subscribes; the game logic does not change.']
  ],

  sim(host, T) {
    let n = 3, grid, rows, cols, diag, anti, turn, state, hist, last, mode = 'minimax', showScores = true, winLine = null;
    host.innerHTML = `<style>
      .tw{display:grid;grid-template-columns:minmax(0,420px) minmax(0,1fr);gap:22px;align-items:start}
      @media(max-width:760px){.tw{grid-template-columns:minmax(0,1fr)}}
      .bd{background:#1a1410;border-radius:20px;padding:14px;position:relative;box-shadow:0 8px 0 #0002}
      .gr{display:grid;gap:8px;aspect-ratio:1}
      .ce{background:#2a221c;border:0;border-radius:12px;display:grid;place-items:center;position:relative;padding:12%;transition:background .2s}
      .ce:hover:not(:disabled){background:#3a2f27}
      .ce.last{box-shadow:inset 0 0 0 3px #ffd23f}
      .ce.win{background:#3d3416}
      .ce svg{width:100%;height:100%;animation:pop .25s ease-out}
      @keyframes pop{from{transform:scale(.3);opacity:0}}
      .ce .sc{position:absolute;inset:0;display:grid;place-items:center;font:700 clamp(14px,3vw,20px) var(--mono)}
      .ce .sc.w{color:#53e08a}.ce .sc.l{color:#ff6b7d}.ce .sc.d{color:#c9bfb2}
      .stat{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font:600 18px var(--disp);color:#fff8e6;flex-wrap:wrap;gap:6px}
      .stat i{display:inline-block;width:22px;height:22px;vertical-align:middle}
      .side3{display:grid;gap:14px}
      .side3 h3{font-size:16px;margin-bottom:6px}
      .ctr{display:grid;gap:5px}
      .cr{display:grid;grid-template-columns:72px minmax(0,1fr) 34px;gap:8px;align-items:center;font:13px var(--mono)}
      .cr .tr2{height:16px;background:var(--panel2);border-radius:8px;position:relative;overflow:hidden}
      .cr .tr2::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:2px;background:var(--mute);opacity:.5}
      .cr .fill{position:absolute;top:2px;bottom:2px;border-radius:6px;transition:all .3s}
      .cr.hot{font-weight:700}
      .cr.hot .tr2{outline:2px solid var(--ink)}
      .cr b{text-align:right}
      .nodes{font-size:14px;color:var(--mute)}
    </style>
    <div class="ctl" style="margin-bottom:14px">
      <div class="seg" role="group" aria-label="Board size">${[3, 4, 5].map(k => `<button data-n="${k}" aria-pressed="${k === 3}">${k}×${k}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Opponent"><button data-m="human">vs Human</button><button data-m="random">vs Random</button><button data-m="minimax" aria-pressed="true">vs Minimax</button></div>
      <button class="btn" data-x="undo">Undo</button><button class="btn" data-x="new">New game</button><button class="btn" data-x="sc" aria-pressed="true">Scores: on</button>
    </div>
    <div class="tw">
      <div class="bd"><div class="stat" id="tt-s"></div><div class="gr" id="tt-g"></div></div>
      <div class="side3">
        <div><h3>WinChecker counters (X = +1, O = −1, win at ±n)</h3><div class="ctr" id="tt-c"></div></div>
        <div class="nodes" id="tt-n"></div>
        <p class="hint" style="margin:0">You play X. Green numbers mean that cell forces a win, red means it loses against perfect play, 0 is a draw. Scores show on 3×3 only; bigger boards use a 3-ply search.</p>
      </div>
    </div>`;
    const q = s => host.querySelector(s);
    function reset() {
      grid = Array.from({ length: n }, () => Array(n).fill(0)); rows = Array(n).fill(0); cols = Array(n).fill(0); diag = 0; anti = 0;
      turn = 1; state = 'IN_PROGRESS'; hist = []; last = null; winLine = null;
      q('#tt-g').style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`;
      T.call('Game', `Game(${n}, X, O)`, `new ${n}×${n} board, counters all 0`, 'st');
      render();
    }
    // ---- minimax (on a plain grid; 1 = X, -1 = O) ----
    let nodes = 0;
    const winner = g => {
      const L = [];
      for (let i = 0; i < n; i++) { L.push(g[i]); L.push(g.map(r => r[i])); }
      L.push(g.map((r, i) => r[i])); L.push(g.map((r, i) => r[n - 1 - i]));
      for (const l of L) if (l[0] && l.every(v => v === l[0])) return l[0];
      return 0;
    };
    const empties = g => { const e = []; g.forEach((r, i) => r.forEach((v, j) => !v && e.push([i, j]))); return e; };
    function score(g, me, t, depth, a, b, maxDepth) {
      nodes++;
      const w = winner(g);
      if (w === me) return 10 - depth;
      if (w === -me) return depth - 10;
      const e = empties(g);
      if (!e.length || depth >= maxDepth) return 0;
      const maxing = t === me;
      let best = maxing ? -100 : 100;
      for (const [r, c] of e) {
        g[r][c] = t; const s = score(g, me, -t, depth + 1, a, b, maxDepth); g[r][c] = 0;
        if (maxing) { best = Math.max(best, s); a = Math.max(a, s); } else { best = Math.min(best, s); b = Math.min(b, s); }
        if (b <= a) break;
      }
      return best;
    }
    function cellScores(me) {
      nodes = 0; const maxD = n === 3 ? 99 : 3;
      const out = empties(grid).map(([r, c]) => { grid[r][c] = me; const s = score(grid, me, -me, 1, -1000, 1000, maxD); grid[r][c] = 0; return [r, c, s]; });
      return { out, nodes };
    }
    const lineTag = (r, c) => [`row ${r}`, `col ${c}`, ...(r === c ? ['diag'] : []), ...(r + c === n - 1 ? ['anti'] : [])];

    function render() {
      const sym = turn === 1 ? 'X' : 'O';
      q('#tt-s').innerHTML = state === 'IN_PROGRESS' ? `<span>Turn: <i>${turn === 1 ? xMark : oMark}</i> ${sym}</span><span style="font-size:14px;opacity:.7">${hist.length} moves</span>` : state === 'DRAW' ? '<span>Draw</span><span style="font-size:14px;opacity:.7">board full, no line</span>' : `<span><i>${turn === 1 ? xMark : oMark}</i> ${sym} wins</span><span style="font-size:14px;opacity:.7">line hit ±${n}</span>`;
      let sc = null;
      if (showScores && n === 3 && state === 'IN_PROGRESS' && (turn === 1 || mode === 'human')) sc = cellScores(turn);
      q('#tt-g').innerHTML = grid.map((r, i) => r.map((v, j) => {
        const s = sc?.out.find(x => x[0] === i && x[1] === j);
        const win = winLine?.some(([a, b]) => a === i && b === j);
        return `<button class="ce ${last && last[0] === i && last[1] === j ? 'last' : ''} ${win ? 'win' : ''}" data-r="${i}" data-c="${j}" ${v || state !== 'IN_PROGRESS' ? 'disabled' : ''} aria-label="Row ${i + 1} column ${j + 1}${v ? (v === 1 ? ' X' : ' O') : ' empty'}">${v === 1 ? xMark : v === -1 ? oMark : ''}${s ? `<span class="sc ${s[2] > 0 ? 'w' : s[2] < 0 ? 'l' : 'd'}">${s[2] > 0 ? '+' : ''}${s[2]}</span>` : ''}</button>`;
      }).join('')).join('');
      const hot = last ? lineTag(last[0], last[1]) : [];
      const bar = (label, v) => { const pct = Math.abs(v) / n * 50; return `<div class="cr ${hot.includes(label) ? 'hot' : ''}"><span>${label}</span><div class="tr2"><div class="fill" style="${v >= 0 ? `left:50%;width:${pct}%` : `right:50%;width:${pct}%`};background:${v >= 0 ? XC : OC}"></div></div><b>${v > 0 ? '+' : ''}${v}</b></div>`; };
      q('#tt-c').innerHTML = rows.map((v, i) => bar(`row ${i}`, v)).join('') + cols.map((v, i) => bar(`col ${i}`, v)).join('') + bar('diag', diag) + bar('anti', anti);
      q('#tt-n').textContent = sc ? `Minimax visited ${sc.nodes.toLocaleString()} positions to score these cells (with alpha-beta pruning).` : '';
    }
    function play(r, c) {
      const sym = turn === 1 ? 'X' : 'O';
      T.call('Game', `play({${r}, ${c}})`, `${sym} to move`);
      if (state !== 'IN_PROGRESS' || grid[r][c]) { T.call('Game', 'play → false', 'cell taken or game over', 'bad'); return false; }
      grid[r][c] = turn; hist.push([r, c, turn]); last = [r, c];
      T.call('Board', `place({${r}, ${c}}, ${sym})`, `filled = ${hist.length}/${n * n}`);
      rows[r] += turn; cols[c] += turn; if (r === c) diag += turn; if (r + c === n - 1) anti += turn;
      const parts = [`rows[${r}]=${rows[r]}`, `cols[${c}]=${cols[c]}`]; if (r === c) parts.push(`diag=${diag}`); if (r + c === n - 1) parts.push(`anti=${anti}`);
      const won = [rows[r], cols[c], diag, anti].some(v => Math.abs(v) === n);
      T.call('WinChecker', `apply({${r}, ${c}}, ${sym})`, parts.join(', ') + (won ? `  → |total| = ${n}: WIN` : '  → no line at ±' + n), won ? 'ok' : '');
      if (won) {
        state = 'WON';
        winLine = Math.abs(rows[r]) === n ? grid.map((_, j) => [r, j]) : Math.abs(cols[c]) === n ? grid.map((_, i) => [i, c]) : Math.abs(diag) === n && r === c ? grid.map((_, i) => [i, i]) : grid.map((_, i) => [i, n - 1 - i]);
        T.call('Game', 'state = WON', `${sym} wins; turn not switched, so current() is the winner`, 'st');
      } else if (hist.length === n * n) { state = 'DRAW'; T.call('Game', 'state = DRAW', 'board full', 'st'); }
      else turn = -turn;
      render();
      return true;
    }
    function aiMove() {
      if (state !== 'IN_PROGRESS' || turn !== -1 || mode === 'human') return;
      let mv;
      if (mode === 'random') { const e = empties(grid); mv = e[Math.random() * e.length | 0]; T.call('RandomStrategy', 'nextMove(board, O)', `any empty cell → {${mv}}`); }
      else {
        const { out, nodes: nd } = cellScores(-1);
        const best = Math.max(...out.map(x => x[2]));
        const cands = out.filter(x => x[2] === best);
        mv = cands[Math.random() * cands.length | 0];
        T.call('MinimaxStrategy', 'nextMove(board, O)', `${nd.toLocaleString()} positions${n > 3 ? ' (3-ply limit)' : ''}; best score ${best} → {${mv[0]}, ${mv[1]}}`);
      }
      T.call('Player', 'decide(board)', 'O asks its strategy');
      play(mv[0], mv[1]);
    }
    function undo() {
      if (!hist.length) return;
      const [r, c, t] = hist.pop();
      grid[r][c] = 0; rows[r] -= t; cols[c] -= t; if (r === c) diag -= t; if (r + c === n - 1) anti -= t;
      T.call('Game', 'undo()', `pop {${r}, ${c}}; WinChecker.undo applies sign −1`, 'st');
      if (state === 'IN_PROGRESS') turn = -turn;
      state = 'IN_PROGRESS'; winLine = null;
      const pv = hist[hist.length - 1]; last = pv ? [pv[0], pv[1]] : null;
      render();
    }
    host.addEventListener('click', e => {
      const ce = e.target.closest('.ce');
      if (ce) { if (mode !== 'human' && turn === -1) return; if (play(+ce.dataset.r, +ce.dataset.c)) T.later(380, aiMove); return; }
      const nb = e.target.closest('[data-n]'); if (nb) { n = +nb.dataset.n; host.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', b === nb)); reset(); return; }
      const mb = e.target.closest('[data-m]'); if (mb) { mode = mb.dataset.m; host.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b === mb)); T.call('Player', `O.strategy = ${mode === 'human' ? 'Human' : mode === 'random' ? 'RandomStrategy' : 'MinimaxStrategy'}`, 'swapped mid-game; Game unchanged', 'st'); render(); T.later(300, aiMove); return; }
      const x = e.target.closest('[data-x]');
      if (x?.dataset.x === 'undo') { undo(); if (mode !== 'human' && turn === -1) undo(); }
      if (x?.dataset.x === 'new') reset();
      if (x?.dataset.x === 'sc') { showScores = !showScores; x.setAttribute('aria-pressed', showScores); x.textContent = 'Scores: ' + (showScores ? 'on' : 'off'); render(); }
    });
    reset();
    // open mid-game: a posed position
    play(1, 1); play(0, 0); play(0, 2);
    T.later(900, aiMove);
  }
});
}
