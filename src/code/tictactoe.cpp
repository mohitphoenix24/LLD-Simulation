// @step symbols
#include <cstdlib>
#include <iostream>
#include <memory>
#include <random>
#include <string>
#include <utility>
#include <vector>
using namespace std;

enum class Symbol { NONE, X, O };

char toChar(Symbol s) { return s == Symbol::X ? 'X' : s == Symbol::O ? 'O' : '.'; }
Symbol other(Symbol s) { return s == Symbol::X ? Symbol::O : Symbol::X; }

struct Move { int row, col; };

// @step board
class Board {
    int n, filled = 0;
    vector<vector<Symbol>> grid;
public:
    explicit Board(int n) : n(n), grid(n, vector<Symbol>(n, Symbol::NONE)) {}
    int size() const { return n; }
    bool inBounds(Move m) const { return m.row >= 0 && m.row < n && m.col >= 0 && m.col < n; }
    bool isEmpty(Move m) const { return grid[m.row][m.col] == Symbol::NONE; }
    Symbol at(int r, int c) const { return grid[r][c]; }
    bool full() const { return filled == n * n; }
    void place(Move m, Symbol s) { grid[m.row][m.col] = s; ++filled; }
    void clear(Move m) { grid[m.row][m.col] = Symbol::NONE; --filled; }

    vector<Move> emptyCells() const {
        vector<Move> out;
        for (int r = 0; r < n; ++r)
            for (int c = 0; c < n; ++c)
                if (grid[r][c] == Symbol::NONE) out.push_back({r, c});
        return out;
    }
    void print() const {
        for (auto& row : grid) {
            cout << "  ";
            for (Symbol s : row) cout << toChar(s) << ' ';
            cout << "\n";
        }
    }
};

// @step wincheck
// O(1) win detection: X adds +1, O adds -1 to its row, column and diagonals.
// A line is complete when its total reaches +n or -n. No board scan needed.
class WinChecker {
    int n, diag = 0, anti = 0;
    vector<int> rows, cols;
public:
    explicit WinChecker(int n) : n(n), rows(n, 0), cols(n, 0) {}

    bool apply(Move m, Symbol s, int sign = 1) {       // returns true if this move wins
        int v = (s == Symbol::X ? 1 : -1) * sign;
        rows[m.row] += v;
        cols[m.col] += v;
        if (m.row == m.col) diag += v;
        if (m.row + m.col == n - 1) anti += v;
        return abs(rows[m.row]) == n || abs(cols[m.col]) == n || abs(diag) == n || abs(anti) == n;
    }
    void undo(Move m, Symbol s) { apply(m, s, -1); }
};

// @step strategy
class PlayerStrategy {
public:
    virtual ~PlayerStrategy() = default;
    virtual Move nextMove(Board& b, Symbol me) = 0;
};

class RandomStrategy : public PlayerStrategy {
    mt19937 rng{42};
public:
    Move nextMove(Board& b, Symbol) override {
        auto cells = b.emptyCells();
        return cells[rng() % cells.size()];
    }
};

// Minimax with alpha-beta pruning: plays perfectly on 3x3.
class MinimaxStrategy : public PlayerStrategy {
    static Symbol winner(const Board& b) {
        int n = b.size();
        auto line = [&](int r, int c, int dr, int dc) -> Symbol {
            Symbol s = b.at(r, c);
            for (int k = 1; k < n && s != Symbol::NONE; ++k)
                if (b.at(r + k * dr, c + k * dc) != s) s = Symbol::NONE;
            return s;
        };
        for (int i = 0; i < n; ++i) {
            if (Symbol s = line(i, 0, 0, 1); s != Symbol::NONE) return s;
            if (Symbol s = line(0, i, 1, 0); s != Symbol::NONE) return s;
        }
        if (Symbol s = line(0, 0, 1, 1); s != Symbol::NONE) return s;
        return line(0, n - 1, 1, -1);
    }

    int score(Board& b, Symbol me, Symbol turn, int depth, int alpha, int beta) {
        Symbol w = winner(b);
        if (w == me) return 10 - depth;             // win sooner = better
        if (w == other(me)) return depth - 10;      // lose later = less bad
        if (b.full()) return 0;
        bool maximizing = (turn == me);
        int best = maximizing ? -100 : 100;
        for (Move m : b.emptyCells()) {
            b.place(m, turn);
            int s = score(b, me, other(turn), depth + 1, alpha, beta);
            b.clear(m);
            if (maximizing) { best = max(best, s); alpha = max(alpha, s); }
            else            { best = min(best, s); beta = min(beta, s); }
            if (beta <= alpha) break;               // prune: opponent will never allow this line
        }
        return best;
    }
public:
    Move nextMove(Board& b, Symbol me) override {
        Move bestMove{-1, -1};
        int best = -1000;
        for (Move m : b.emptyCells()) {
            b.place(m, me);
            int s = score(b, me, other(me), 1, -1000, 1000);
            b.clear(m);
            if (s > best) { best = s; bestMove = m; }
        }
        return bestMove;
    }
};

// @step player
class Player {
    string name;
    Symbol symbol;
    shared_ptr<PlayerStrategy> strategy;
public:
    Player(string name, Symbol s, shared_ptr<PlayerStrategy> st)
        : name(move(name)), symbol(s), strategy(move(st)) {}
    const string& getName() const { return name; }
    Symbol getSymbol() const { return symbol; }
    Move decide(Board& b) { return strategy->nextMove(b, symbol); }
};

// @step game
enum class GameState { IN_PROGRESS, WON, DRAW };

class Game {
    Board board;
    WinChecker checker;
    vector<Player> players;
    vector<pair<Move, Symbol>> history;           // for undo
    int turn = 0;
    GameState state = GameState::IN_PROGRESS;
public:
    Game(int n, Player x, Player o) : board(n), checker(n), players{move(x), move(o)} {}
    GameState getState() const { return state; }
    const Player& current() const { return players[turn]; }

    bool play(Move m) {
        if (state != GameState::IN_PROGRESS || !board.inBounds(m) || !board.isEmpty(m)) return false;
        Symbol s = players[turn].getSymbol();
        board.place(m, s);
        history.push_back({m, s});
        if (checker.apply(m, s)) state = GameState::WON;      // current player stays as winner
        else if (board.full()) state = GameState::DRAW;
        else turn ^= 1;
        return true;
    }

    void undo() {
        if (history.empty()) return;
        auto [m, s] = history.back();
        history.pop_back();
        board.clear(m);
        checker.undo(m, s);
        if (state == GameState::IN_PROGRESS) turn ^= 1;      // a won game never switched turn
        state = GameState::IN_PROGRESS;
    }

    void run() {
        while (state == GameState::IN_PROGRESS) play(players[turn].decide(board));
        board.print();
        cout << (state == GameState::DRAW ? "  draw\n" : "  winner: " + current().getName() + "\n");
    }
};

// @step main
int main() {
    auto ai = make_shared<MinimaxStrategy>();
    cout << "perfect vs perfect:\n";
    Game g1(3, Player("AI-X", Symbol::X, ai), Player("AI-O", Symbol::O, ai));
    g1.run();                                    // always a draw

    cout << "manual moves, then undo:\n";
    Game g2(3, Player("Asha", Symbol::X, ai), Player("Ravi", Symbol::O, ai));
    for (Move m : {Move{0, 0}, Move{1, 1}, Move{0, 1}, Move{2, 2}, Move{0, 2}}) g2.play(m);
    cout << "  state after row 0 filled: " << (g2.getState() == GameState::WON ? "WON by " + g2.current().getName() : "?") << "\n";
    g2.undo();
    cout << "  after undo, turn: " << g2.current().getName() << "\n";
    return 0;
}
