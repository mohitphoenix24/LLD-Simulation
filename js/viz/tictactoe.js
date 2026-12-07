{
const { b, p, t, n, H, run } = LLD.V;
const grid = (x0, y0, s) => Object.fromEntries([0, 1, 2].flatMap(r => [0, 1, 2].map(c => ['g' + r + c, b(x0 + c * (s + 6), y0 + r * (s + 6), s, s, '')])));
const ctr = { r0: p(220, 10, 118, 'rows[0] = 0'), r1: p(220, 48, 118, 'rows[1] = 0'), r2: p(220, 86, 118, 'rows[2] = 0'),
  c0: p(350, 10, 118, 'cols[0] = 0'), c1: p(350, 48, 118, 'cols[1] = 0'), c2: p(350, 86, 118, 'cols[2] = 0'),
  dg: p(220, 130, 118, 'diag = 0'), an: p(350, 130, 118, 'anti = 0') };
const clr = Object.fromEntries(Object.keys(ctr).map(k => [k, { k: '' }]));
LLD.viz('tic-tac-toe', {
  symbols: { h: 160, it: {
    x: p(20, 30, 150, 'X  (counts +1)'), o: p(20, 84, 150, 'O  (counts −1)'), mv: b(250, 30, 210, 84, 'Move', '{ row: 1, col: 2 }')
  }, f: [
    ['Three cell values: NONE, X and O. other(X) is O.', 'enum class Symbol|class Symbol', { x: { k: 'hot' }, o: { k: 'hot' } }],
    ['A Move is just a row and a column.', 'struct Move|class Move', { x: { k: '' }, o: { k: '' }, mv: { k: 'hot' } }]
  ] },
  board: { h: 200, it: { ...grid(20, 10, 54), fl: p(240, 30, 220, 'filled = 0'), fu: p(240, 80, 220, 'full(): 0 == 9 ?', H) }, f: [
    ['An n×n grid of NONE, and a counter of filled cells.', 'grid(n, vector<Symbol>(n, Symbol::NONE))|self.grid = [[Symbol.NONE]', { fl: { k: 'hot' } }],
    ['place({1,1}, X) writes the cell and bumps filled to 1.', 'void place|def place', { fl: { l: 'filled = 1', k: '' }, g11: { l: 'X', k: 'fill' } }],
    ['full() compares filled with n×n. O(1), no scan.', 'bool full|def full', { fu: { o: 1, l: 'full(): 1 == 9 ? no', k: 'hot' } }],
    ['clear() is the exact reverse. Undo and minimax both rely on it.', 'void clear|def clear', { g11: { l: '', k: '' }, fl: { l: 'filled = 0' }, fu: { o: 0 } }]
  ] },
  wincheck: { h: 200, it: { ...grid(14, 14, 50), ...ctr, res: p(220, 166, 248, 'X wins: |rows[0]| = 3', { o: 0, k: 'ok' }) }, f: [
    ['X adds +1 and O adds −1 to the move\'s row, its column, and a diagonal if it is on one.', 'int v = (s == Symbol::X ? 1 : -1)|v = (1 if s is Symbol.X else -1)', {}],
    ['X at (0,0): rows[0] = 1, cols[0] = 1, diag = 1.', 'rows[m.row] += v|self.rows[m.row] += v', { g00: { l: 'X', k: 'fill' }, r0: { l: 'rows[0] = 1', k: 'hot' }, c0: { l: 'cols[0] = 1', k: 'hot' }, dg: { l: 'diag = 1', k: 'hot' } }],
    ['O at (1,1): rows[1] = −1, cols[1] = −1, diag back to 0, anti = −1.', 'rows[m.row] += v|self.rows[m.row] += v', { ...clr, g11: { l: 'O' }, r1: { l: 'rows[1] = −1', k: 'hot' }, c1: { l: 'cols[1] = −1', k: 'hot' }, dg: { l: 'diag = 0', k: 'hot' }, an: { l: 'anti = −1', k: 'hot' } }],
    ['X at (0,1) makes rows[0] = 2. O answers at (2,2).', 'rows[m.row] += v|self.rows[m.row] += v', { ...clr, g01: { l: 'X', k: 'fill' }, g22: { l: 'O' }, r0: { l: 'rows[0] = 2', k: 'hot' }, c1: { l: 'cols[1] = 0' }, r2: { l: 'rows[2] = −1' }, c2: { l: 'cols[2] = −1' }, dg: { l: 'diag = −1' } }],
    ['X at (0,2): rows[0] hits 3 = n. Four additions and four checks found the win.', 'abs(rows[m.row]) == n|n in (abs(', { ...clr, g02: { l: 'X', k: 'fill' }, r0: { l: 'rows[0] = 3', k: 'ok' }, c2: { l: 'cols[2] = 0' }, an: { l: 'anti = 0' }, res: { o: 1 } }],
    ['A line holding both symbols can never total ±n, so the board is never scanned. Undo applies the same sums with the sign flipped.', 'void undo(Move m, Symbol s)|def undo(self, m: Move, s: Symbol)', { res: { o: 1 } }]
  ] },
  strategy: { h: 220, it: {
    root: b(170, 10, 140, 50, 'X to move', 'take the max'),
    a: b(10, 130, 140, 56, 'move A', 'O replies best'), bb: b(170, 130, 140, 56, 'move B', 'O replies best'), cc: b(330, 130, 140, 56, 'move C', 'O replies best')
  }, f: [
    ['Minimax tries each move and assumes the opponent then plays perfectly.', 'int score(|def score(self', {}, [['root', 'a', ''], ['root', 'bb', ''], ['root', 'cc', '']]],
    ['Move A: O can force a win, so A is worth −8 to X.', 'return depth - 10', { a: { s: 'score −8', k: 'bad' } }],
    ['Move B: the best O can do is a draw, 0. X is now guaranteed at least 0 (alpha = 0).', 'max(alpha, s)', { bb: { s: 'score 0' } }],
    ['Move C: O\'s first reply already gives −8. O would never allow better than that, and it is below alpha. Skip the rest of C.', 'beta <= alpha', { cc: { s: '≤ −8, pruned', k: 'dim' } }],
    ['X picks B: a guaranteed draw. Pruning saved the work of searching C fully.', 'if (s > best) { best = s; bestMove = m; }|if s > best:', { root: { s: 'best = 0 (move B)', k: 'hot' }, bb: { k: 'ok' } }, [['root', 'a', ''], ['root', 'bb', 'max', 'h'], ['root', 'cc', '']]]
  ] },
  player: { h: 180, it: {
    pl: b(20, 50, 160, 76, 'Player O', 'symbol O'), hu: b(270, 10, 190, 44, 'RandomStrategy'), mm: b(270, 66, 190, 44, 'MinimaxStrategy'), ui: b(270, 122, 190, 44, 'a UI that waits for a click', '', { k: 'dash' })
  }, f: [
    ['A player is a name, a symbol and a strategy.', 'class Player', { pl: { k: 'hot' } }, [['pl', 'hu', 'strategy', 'h']]],
    ['decide() just asks the strategy. Game never knows who is behind it.', 'Move decide|def decide', { pl: { k: '' } }, [['pl', 'hu', 'nextMove', 'h']]],
    ['Swap in minimax and the same Game plays an unbeatable opponent.', 'Move decide|def decide', { mm: { k: 'hot' } }, [['pl', 'mm', 'nextMove', 'h']]],
    ['A human is one more strategy, so humans and bots are handled the same way.', 'Move decide|def decide', { mm: { k: '' }, ui: { k: 'hot' } }, [['pl', 'ui', 'nextMove', 'd']]]
  ] },
  game: { h: 210, it: {
    ...grid(14, 20, 50), tn: p(200, 20, 120, 'turn: X'), hs: b(340, 14, 130, 186, 'history', ''),
    s1: p(350, 150, 110, '(1,1) X', H), s2: p(350, 112, 110, '(0,0) O', H), s3: p(350, 74, 110, '(2,2) X', H)
  }, f: [
    ['play() first validates: game still running, cell on the board and empty.', 'if (state != GameState::IN_PROGRESS|if self.state is not GameState.IN_PROGRESS', { tn: { k: 'hot' } }],
    ['X at (1,1): place it, push it on the history stack, ask the checker, switch turn.', 'history.push_back|self.history.append', { tn: { l: 'turn: O', k: '' }, g11: { l: 'X', k: 'fill' }, s1: { o: 1 } }],
    ['O at (0,0), then X at (2,2). The stack grows.', 'turn ^= 1|self.turn ^= 1', { g00: { l: 'O' }, g22: { l: 'X', k: 'fill' }, s2: { o: 1 }, s3: { o: 1, k: 'hot' } }],
    ['undo() pops (2,2), clears it from the board and the counters, and switches the turn back.', 'void undo()|def undo(self):', { g22: { l: '', k: '' }, s3: { o: 0 }, tn: { l: 'turn: X', k: 'hot' } }],
    ['A winning move never switched turn, so undo after a win must not switch it either.', 'a won game never switched turn', { tn: { k: '' } }]
  ] },
  main: run(220, [
    ['Minimax against minimax: always a draw.', 'g1.run()|).run()', 'perfect vs perfect:\n  X X O\n  O O X\n  X O X\n  draw'],
    ['Scripted moves fill row 0 for X.', 'Move{0, 2}|Move(0, 2)', 'state after row 0 filled: WON by Asha'],
    ['Undo the winning move: it is Asha\'s turn again.', 'undo()', 'after undo, turn: Asha']
  ])
});
}
