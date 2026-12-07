{
const { b, p, t, n, H, run } = LLD.V;
LLD.viz('splitwise', {
  models: { h: 180, it: {
    u: b(20, 26, 130, 70, 'User', 'id, name'), s: b(170, 26, 130, 70, 'Split', 'userId, amount'),
    m1: p(330, 26, 130, '₹1,200.00'), m2: p(330, 76, 130, '120000 paise', H), m3: n(20, 130, 440, '0.1 + 0.2 = 0.30000000000000004 as a double', H)
  }, f: [
    ['A User is just an id and a name.', 'struct User|class User', { u: { k: 'hot' } }],
    ['A Split is one person\'s share of one expense.', 'struct Split|class Split', { u: { k: '' }, s: { k: 'hot' } }],
    ['Its amount is whole paise: ₹1,200 is stored as 120000.', 'long amount|amount: int', { s: { k: '' }, m2: { o: 1, k: 'ok' } }, [['m1', 'm2', '× 100']]],
    ['Why? Floating point cannot hold 0.1 exactly, so sums drift. Integers add exactly.', 'Integers never drift', { m2: { k: '' }, m3: { o: 1, k: 'bad' } }],
    ['rupees() turns paise back into text, only for display.', 'string rupees|def rupees', { m3: { k: 'dim' }, m1: { k: 'hot' } }, [['m2', 'm1', 'display', 'd']]]
  ] },
  strategy: { h: 240, it: {
    tot: p(20, 20, 210, 'total = 10000 paise'), how: p(250, 20, 210, 'SplitStrategy'),
    pa: b(20, 80, 140, 70, 'Asha', ''), pb: b(170, 80, 140, 70, 'Bilal', ''), pc: b(320, 80, 140, 70, 'Chen', ''),
    nt: n(20, 180, 440, '', H)
  }, f: [
    ['One method: total, users and values in, one Split per person out.', 'virtual vector<Split> split|def split(self, total: int, users', { how: { k: 'hot' } }],
    ['Equal: 10000 / 3 = 3333 each, with 1 paisa left over.', 'base = total / n|divmod(total, len(users))', { how: { l: 'EqualSplit', k: '' }, pa: { s: '3333' }, pb: { s: '3333' }, pc: { s: '3333' }, nt: { o: 1, l: '10000 % 3 = 1 paisa nobody has yet' } }],
    ['The leftover goes to the first person: 3334 + 3333 + 3333 = 10000 exactly.', 'i < extra', { pa: { s: '3334', k: 'ok' }, nt: { l: 'nothing lost, nothing invented', k: 'ok' } }],
    ['Exact: the caller gives the amounts. 3000 + 3000 is not 10000, so it throws.', 'if (sum != total)|if sum(values) != total', { how: { l: 'ExactSplit' }, pa: { s: '3000', k: '' }, pb: { s: '3000' }, pc: { s: '—', k: 'dim' }, nt: { l: 'throws: adds up to Rs 60, not Rs 100', k: 'bad' } }],
    ['Percent: 40 / 20 / 40, which must add up to 100.', 'if (pct != 100)|if sum(values) != 100', { how: { l: 'PercentSplit' }, pa: { s: '40% → 4000' }, pb: { s: '20% → 2000' }, pc: { s: '40% → ?', k: '' }, nt: { l: 'percents add up to 100 ✓', k: 'ok' } }],
    ['The last person gets total − given, which soaks up any rounding.', 'total - given', { pc: { s: 'rest → 4000', k: 'ok' }, nt: { l: 'the shares always sum to the total' } }]
  ] },
  expense: { h: 190, it: {
    e: b(20, 40, 200, 110, 'Expense E1', 'Dinner\npaid by Asha\n120000 paise'),
    s1: p(260, 10, 200, 'Asha 30000', H), s2: p(260, 55, 200, 'Bilal 30000', H), s3: p(260, 100, 200, 'Chen 30000', H), s4: p(260, 145, 200, 'Dev 30000', H)
  }, f: [
    ['An Expense records what was paid and who paid it.', 'struct Expense|class Expense', { e: { k: 'hot' } }],
    ['It also keeps the splits the strategy produced.', 'vector<Split> splits|splits: list[Split]', { e: { k: '' }, s1: { o: 1 }, s2: { o: 1 }, s3: { o: 1 }, s4: { o: 1 } }, [['e', 's1', ''], ['e', 's2', ''], ['e', 's3', ''], ['e', 's4', '']]],
    ['Expenses are kept for good. Balances can always be rebuilt from them, and a delete is a replay with the sign flipped.', 'string id, description, paidBy|paid_by: str', { e: { k: 'ok' } }]
  ] },
  balances: { h: 250, it: {
    A: t(30, 100, 'A'), B: t(410, 100, 'B'),
    e1: p(20, 16, 210, 'bal[A][B] = 0'), e2: p(250, 16, 210, 'bal[B][A] = 0'),
    nt: n(20, 160, 440, '', H), net: p(20, 198, 440, '', H)
  }, f: [
    ['The sheet: bal[a][b] > 0 means b owes a.', 'map<string, map<string, long>> bal|self.bal: dict', {}],
    ['Bilal\'s ₹300 share of Asha\'s dinner. First, Asha\'s side.', 'bal[payer][s.userId] += s.amount|self.bal[payer][s.user_id] += s.amount', { e1: { l: 'bal[A][B] = +300', k: 'ok' } }, [['B', 'A', 'owes 300', 'h']]],
    ['Then the mirror on Bilal\'s side. Two writes, every time.', 'bal[s.userId][payer] -= s.amount|self.bal[s.user_id][payer] -= s.amount', { e1: { k: '' }, e2: { l: 'bal[B][A] = −300', k: 'bad' } }, [['B', 'A', 'owes 300']]],
    ['Asha\'s own share is skipped: nobody owes themselves.', 'if (s.userId == payer) return|if s.user_id == payer', { e2: { k: '' }, nt: { o: 1, l: 'record(Asha, Asha 300) → nothing written' } }, [['B', 'A', 'owes 300']]],
    ['Bilal pays her back: settle() is the same pair of writes, reversed.', 'bal[to][from] -= amount|self.bal[to][frm] -= amount', { nt: { o: 0 }, e1: { l: 'bal[A][B] = 0', k: 'hot' }, e2: { l: 'bal[B][A] = 0', k: 'hot' } }, [['B', 'A', 'pays 300', 'd']]],
    ['net() sums each row. Positive means the group owes you.', 'n[a] += v|sum(row.values())', { e1: { k: '' }, e2: { k: '' }, net: { o: 1, l: 'Asha −1500 · Bilal −1150 · Chen +4300 · Dev −1650' } }]
  ] },
  simplify: { h: 270, it: {
    lc: n(20, 6, 150, 'creditors'), ld: n(330, 6, 130, 'debtors'),
    c: b(20, 40, 140, 70, 'Chen', '+4300'),
    d1: b(330, 36, 130, 52, 'Dev', '−1650'), d2: b(330, 98, 130, 52, 'Asha', '−1500'), d3: b(330, 160, 130, 52, 'Bilal', '−1150'),
    out: n(20, 232, 440, '', H)
  }, f: [
    ['Only net balances matter. Put creditors in one max-heap and debtors in another.', 'if (v > 0) creditors.push|creditors = [(-v, u)', {}],
    ['Pop the largest of each: Chen is owed 4300, Dev owes 1650.', 'creditors.top()|heapq.heappop(creditors)', { c: { k: 'hot' }, d1: { k: 'hot' } }],
    ['Dev pays min(4300, 1650) = 1650. Dev is done; Chen goes back on the heap with 2650.', 'long x = min(c, d)|x = min(c, d)', { c: { s: '+2650' }, d1: { s: '0', k: 'ok' }, out: { o: 1, l: '1. Dev → Chen 1650' } }, [['d1', 'c', '1650', 'h']]],
    ['Next: Asha pays 1500, leaving Chen owed 1150.', 'creditors.push({c - x, cu})|heapq.heappush(creditors, (-(c - x), cu))', { d1: { k: 'dim' }, d2: { s: '0', k: 'ok' }, c: { s: '+1150' }, out: { l: '1. Dev → Chen 1650   2. Asha → Chen 1500' } }, [['d2', 'c', '1500', 'h']]],
    ['Bilal pays 1150. Both reach zero together.', 'out.push_back({du, cu, x})|out.append(Transfer(du, cu, x))', { d2: { k: 'dim' }, d3: { s: '0', k: 'ok' }, c: { s: '0', k: 'ok' }, out: { l: '3 payments instead of 6 pairwise debts', k: 'ok' } }, [['d3', 'c', '1150', 'h']]],
    ['Each round zeroes at least one person, so there are never more than n − 1 payments.', 'while (!creditors.empty() && !debtors.empty())|while creditors and debtors', { c: { k: '' }, d1: { k: '' }, d2: { k: '' }, d3: { k: '' } }]
  ] },
  service: { h: 210, it: {
    api: b(20, 64, 120, 70, 'Splitwise', 'facade'),
    st: p(170, 20, 150, 'strategy.split'), rc: p(170, 84, 150, 'sheet.record × n'), ex: p(170, 148, 150, 'expenses.push'),
    err: n(340, 24, 130, 'throws: stop', H)
  }, f: [
    ['addExpense asks the strategy for the splits first.', 'how.split(amount, who, values)|how.split(amount, list(who), list(values))', { st: { k: 'hot' } }, [['api', 'st', '']]],
    ['If the split throws, the ledger is never touched.', 'throws if the input is invalid|raises if the input is invalid', { st: { k: 'bad' }, err: { o: 1, k: 'bad' }, rc: { k: 'dim' }, ex: { k: 'dim' } }, [['api', 'st', '']]],
    ['Otherwise each split is recorded in the sheet...', 'sheet.record(paidBy, s)|self.sheet.record(paid_by, s)', { st: { k: 'ok' }, err: { o: 0 }, rc: { k: 'hot' }, ex: { k: '' } }, [['api', 'rc', '']]],
    ['...and the expense joins the history.', 'expenses.push_back(e)|self.expenses.append(e)', { rc: { k: 'ok' }, ex: { k: 'hot' } }, [['api', 'ex', '']]],
    ['simplified() just hands the net balances to the simplifier.', 'DebtSimplifier::simplify(sheet.net())|DebtSimplifier.simplify(self.sheet.net())', { st: { k: '' }, rc: { k: '' }, ex: { k: '' }, api: { k: 'hot' } }]
  ] },
  main: run(350, [
    ['Three expenses: equal, exact and percent.', 'addExpense("Dinner"|add_expense("Dinner"', 'E1 Dinner: Asha paid Rs 1200.00\nE2 Cab: Bilal paid Rs 450.00\nE3 Hotel: Chen paid Rs 6000.00'],
    ['Snacks: 30 + 30 is not 100, so it is rejected.', '"Snacks"', 'rejected: exact amounts add up to Rs 60.00, not Rs 100.00'],
    ['Six pairwise debts.', 'app.showBalances()|app.show_balances()', 'Bilal owes Asha Rs 300.00\nDev owes Asha Rs 300.00\nDev owes Bilal Rs 150.00\nAsha owes Chen Rs 2100.00\nBilal owes Chen Rs 1000.00\nDev owes Chen Rs 1200.00'],
    ['Simplified: three payments, all to Chen.', 'app.simplified()', 'Dev pays Chen Rs 1650.00\nAsha pays Chen Rs 1500.00\nBilal pays Chen Rs 1150.00'],
    ['Dev settles the pairwise debt with Chen.', 'settleUp("d", "c"|settle_up("d", "c"', 'Dev paid Chen Rs 1200.00']
  ])
});
}
