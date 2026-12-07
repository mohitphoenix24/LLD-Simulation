# @step symbols
from __future__ import annotations
import random
from abc import ABC, abstractmethod
from enum import Enum
from typing import NamedTuple, Optional


class Symbol(Enum):
    NONE = "."
    X = "X"
    O = "O"

    def other(self) -> "Symbol":
        return Symbol.O if self is Symbol.X else Symbol.X


class Move(NamedTuple):
    row: int
    col: int


# @step board
class Board:
    def __init__(self, n: int):
        self.n = n
        self.grid = [[Symbol.NONE] * n for _ in range(n)]
        self.filled = 0

    def in_bounds(self, m: Move) -> bool:
        return 0 <= m.row < self.n and 0 <= m.col < self.n

    def is_empty(self, m: Move) -> bool:
        return self.grid[m.row][m.col] is Symbol.NONE

    def full(self) -> bool:
        return self.filled == self.n * self.n

    def place(self, m: Move, s: Symbol):
        self.grid[m.row][m.col] = s
        self.filled += 1

    def clear(self, m: Move):
        self.grid[m.row][m.col] = Symbol.NONE
        self.filled -= 1

    def empty_cells(self) -> list[Move]:
        return [Move(r, c) for r in range(self.n) for c in range(self.n)
                if self.grid[r][c] is Symbol.NONE]

    def print(self):
        for row in self.grid:
            print("  " + " ".join(s.value for s in row))


# @step wincheck
class WinChecker:
    """O(1) win detection: X adds +1, O adds -1 to its row, column and diagonals.
    A line is complete when its total reaches +n or -n. No board scan needed."""

    def __init__(self, n: int):
        self.n = n
        self.rows, self.cols = [0] * n, [0] * n
        self.diag = self.anti = 0

    def apply(self, m: Move, s: Symbol, sign: int = 1) -> bool:
        v = (1 if s is Symbol.X else -1) * sign
        self.rows[m.row] += v
        self.cols[m.col] += v
        if m.row == m.col:
            self.diag += v
        if m.row + m.col == self.n - 1:
            self.anti += v
        n = self.n
        return n in (abs(self.rows[m.row]), abs(self.cols[m.col]), abs(self.diag), abs(self.anti))

    def undo(self, m: Move, s: Symbol):
        self.apply(m, s, -1)


# @step strategy
class PlayerStrategy(ABC):
    @abstractmethod
    def next_move(self, b: Board, me: Symbol) -> Move: ...


class RandomStrategy(PlayerStrategy):
    def __init__(self, seed=42):
        self.rng = random.Random(seed)

    def next_move(self, b, me):
        return self.rng.choice(b.empty_cells())


class MinimaxStrategy(PlayerStrategy):
    """Minimax with alpha-beta pruning: plays perfectly on 3x3."""

    @staticmethod
    def winner(b: Board) -> Symbol:
        n, g = b.n, b.grid
        lines = [g[i] for i in range(n)] + [[g[r][c] for r in range(n)] for c in range(n)]
        lines.append([g[i][i] for i in range(n)])
        lines.append([g[i][n - 1 - i] for i in range(n)])
        for line in lines:
            if line[0] is not Symbol.NONE and all(s is line[0] for s in line):
                return line[0]
        return Symbol.NONE

    def score(self, b, me, turn, depth, alpha, beta) -> int:
        w = self.winner(b)
        if w is me:
            return 10 - depth                  # win sooner = better
        if w is me.other():
            return depth - 10                  # lose later = less bad
        if b.full():
            return 0
        maximizing = turn is me
        best = -100 if maximizing else 100
        for m in b.empty_cells():
            b.place(m, turn)
            s = self.score(b, me, turn.other(), depth + 1, alpha, beta)
            b.clear(m)
            if maximizing:
                best, alpha = max(best, s), max(alpha, s)
            else:
                best, beta = min(best, s), min(beta, s)
            if beta <= alpha:
                break                          # prune: opponent will never allow this line
        return best

    def next_move(self, b, me):
        best, best_move = -1000, None
        for m in b.empty_cells():
            b.place(m, me)
            s = self.score(b, me, me.other(), 1, -1000, 1000)
            b.clear(m)
            if s > best:
                best, best_move = s, m
        return best_move


# @step player
class Player:
    def __init__(self, name: str, symbol: Symbol, strategy: PlayerStrategy):
        self.name, self.symbol, self.strategy = name, symbol, strategy

    def decide(self, b: Board) -> Move:
        return self.strategy.next_move(b, self.symbol)


# @step game
class GameState(Enum):
    IN_PROGRESS = 1
    WON = 2
    DRAW = 3


class Game:
    def __init__(self, n: int, x: Player, o: Player):
        self.board, self.checker = Board(n), WinChecker(n)
        self.players = [x, o]
        self.history: list[tuple[Move, Symbol]] = []      # for undo
        self.turn = 0
        self.state = GameState.IN_PROGRESS

    @property
    def current(self) -> Player:
        return self.players[self.turn]

    def play(self, m: Move) -> bool:
        if self.state is not GameState.IN_PROGRESS or not self.board.in_bounds(m) or not self.board.is_empty(m):
            return False
        s = self.current.symbol
        self.board.place(m, s)
        self.history.append((m, s))
        if self.checker.apply(m, s):
            self.state = GameState.WON                    # current player stays as winner
        elif self.board.full():
            self.state = GameState.DRAW
        else:
            self.turn ^= 1
        return True

    def undo(self):
        if not self.history:
            return
        m, s = self.history.pop()
        self.board.clear(m)
        self.checker.undo(m, s)
        if self.state is GameState.IN_PROGRESS:
            self.turn ^= 1                                # a won game never switched turn
        self.state = GameState.IN_PROGRESS

    def run(self):
        while self.state is GameState.IN_PROGRESS:
            self.play(self.current.decide(self.board))
        self.board.print()
        print("  draw" if self.state is GameState.DRAW else f"  winner: {self.current.name}")


# @step main
if __name__ == "__main__":
    ai = MinimaxStrategy()
    print("perfect vs perfect:")
    Game(3, Player("AI-X", Symbol.X, ai), Player("AI-O", Symbol.O, ai)).run()   # always a draw

    print("manual moves, then undo:")
    g = Game(3, Player("Asha", Symbol.X, ai), Player("Ravi", Symbol.O, ai))
    for m in [Move(0, 0), Move(1, 1), Move(0, 1), Move(2, 2), Move(0, 2)]:
        g.play(m)
    print(f"  state after row 0 filled: {g.state.name} by {g.current.name}")
    g.undo()
    print(f"  after undo, turn: {g.current.name}")
