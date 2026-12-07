{
const { b, p, t, n, H, run } = LLD.V;
const coins = [50, 20, 10, 5, 2, 1];
LLD.viz('vending-machine', {
  money: { h: 170, it: {
    ...Object.fromEntries(coins.map((c, i) => ['c' + c, t(20 + i * 56, 20, '₹' + c)])),
    fk: t(20, 100, '₹3', H), pr: b(260, 96, 200, 54, 'Product', 'Cola · price 40', H)
  }, f: [
    ['Accepted money, largest first. Greedy change will walk this list in this order.', 'DENOMS = |const vector<int> DENOMS', Object.fromEntries(coins.map(c => ['c' + c, { k: 'ok' }]))],
    ['A fake ₹3 coin matches none of them, so it is rejected.', 'bool validCoin|for (int d : DENOMS)', { ...Object.fromEntries(coins.map(c => ['c' + c, { k: '' }])), fk: { o: 1, k: 'bad' } }],
    ['A product is just a name and a price.', 'struct Product|class Product', { fk: { o: 0 }, pr: { o: 1, k: 'hot' } }]
  ] },
  inventory: { h: 200, it: {
    due: b(20, 20, 130, 64, 'change due', '15'),
    d10: b(180, 20, 62, 64, '₹10', 'have 1'), d5: b(252, 20, 62, 64, '₹5', 'have 0'), d2: b(324, 20, 62, 64, '₹2', 'have 5'), d1: b(396, 20, 62, 64, '₹1', 'have 2'),
    out: b(180, 120, 278, 56, 'give back', '—')
  }, f: [
    ['Make 15 in change from the coins really in the box. Work on a copy so a failure changes nothing.', 'auto stock = coins|stock = dict(self.coins)', { due: { k: 'hot' } }],
    ['₹10: take min(have 1, 15 / 10 = 1) = 1. Still owed: 5.', 'min(n, amount / d)|min(stock[d], amount // d)', { due: { s: '5', k: '' }, d10: { k: 'ok', s: 'have 0' }, out: { s: '10' } }],
    ['₹5: the box has none. Skip.', 'min(n, amount / d)|min(stock[d], amount // d)', { d10: { k: '' }, d5: { k: 'bad' } }],
    ['₹2: take min(5, 5 / 2 = 2) = 2. Still owed: 1.', 'min(n, amount / d)|min(stock[d], amount // d)', { d5: { k: '' }, d2: { k: 'ok', s: 'have 3' }, due: { s: '1' }, out: { s: '10 + 2 + 2' } }],
    ['₹1: take 1. Nothing owed, so the copy is written back to the box.', 'coins = stock;|self.coins = stock', { d2: { k: '' }, d1: { k: 'ok', s: 'have 1' }, due: { s: '0', k: 'ok' }, out: { s: '10 + 2 + 2 + 1', k: 'ok' } }],
    ['Had something still been owed, it would return nothing and the real box would be untouched.', 'return nullopt|return None', { d1: { k: '' }, out: { k: '' } }]
  ] },
  state: { h: 200, it: {
    st: b(20, 20, 150, 160, 'State', 'base class'),
    a1: p(200, 20, 260, 'insertCoin → reject'), a2: p(200, 62, 260, 'selectProduct → reject'), a3: p(200, 104, 260, 'cancel → reject'), a4: p(200, 146, 260, 'dispense → reject')
  }, f: [
    ['Every user action becomes a virtual method on State.', 'virtual void|def insert_coin(self, m: "|def select_product(self, m: "|def cancel(self, m: "|def dispense(self, m: "', { a1: { k: 'hot' }, a2: { k: 'hot' }, a3: { k: 'hot' }, a4: { k: 'hot' } }],
    ['The default body of each one rejects the action.', 'void reject|def _reject', { a1: { k: 'bad' }, a2: { k: 'bad' }, a3: { k: 'bad' }, a4: { k: 'bad' } }],
    ['So each state overrides only what it allows. Idle will override just insertCoin; the rest stay rejected for free.', 'void reject|def _reject', { a1: { l: 'insertCoin → Idle overrides', k: 'ok' } }]
  ] },
  states: { h: 210, it: {
    i: b(10, 20, 108, 170, 'Idle', 'insertCoin', H), h: b(126, 20, 112, 170, 'HasMoney', 'insertCoin\nselectProduct\ncancel', H),
    d: b(246, 20, 112, 170, 'Dispensing', 'dispense', H), s: b(366, 20, 104, 170, 'SoldOut', 'nothing', H)
  }, f: [
    ['Idle: waiting for money. Only insertCoin is allowed.', 'class IdleState', { i: { o: 1, k: 'hot' } }],
    ['HasMoney: more coins, a selection, or a cancel.', 'class HasMoneyState', { i: { k: '' }, h: { o: 1, k: 'hot' } }],
    ['Dispensing: busy finishing the sale. Everything else is refused.', 'class DispensingState', { h: { k: '' }, d: { o: 1, k: 'hot' } }],
    ['SoldOut overrides nothing, so the base class rejects every action. An empty class that is still correct.', 'class SoldOutState', { d: { k: '' }, s: { o: 1, k: 'bad' } }]
  ] },
  machine: { h: 220, it: {
    btn: p(10, 20, 150, 'insertCoin(10)'), vm: b(10, 100, 150, 64, 'VendingMachine', 'state pointer'),
    i: b(240, 10, 110, 44, 'Idle'), h: b(240, 84, 110, 44, 'HasMoney'), d: b(240, 158, 110, 44, 'Dispensing'), s: b(370, 84, 96, 44, 'SoldOut')
  }, f: [
    ['The machine owns one object per state and points at the current one.', 'State* state = &idle|self._state: State = self.idle', { i: { k: 'fill' } }, [['vm', 'i', 'state', 'h']]],
    ['A button press is handed to the current state. There is no if/else on state anywhere.', 'state->insertCoin(*this, c)|self._state.insert_coin(self, c)', { btn: { k: 'hot' } }, [['btn', 'vm', ''], ['vm', 'i', 'insertCoin', 'h']]],
    ['Idle handles it and calls setState(&hasMoney). Only the pointer moves.', 'void setState|def set_state', { btn: { k: '' }, i: { k: '' }, h: { k: 'fill' } }, [['vm', 'h', 'state', 'h']]],
    ['The same insertCoin() now runs HasMoney\'s version, which just adds to the balance.', 'state->insertCoin(*this, c)|self._state.insert_coin(self, c)', { btn: { k: 'hot' } }, [['btn', 'vm', ''], ['vm', 'h', 'insertCoin', 'h']]]
  ] },
  transitions: { h: 210, it: {
    i: b(20, 20, 120, 46, 'Idle'), h: b(340, 20, 120, 46, 'HasMoney'), d: b(340, 140, 120, 46, 'Dispensing'), tk: t(160, 90, '₹50')
  }, f: [
    ['Idle::insertCoin: a valid coin goes into escrow, then setState(hasMoney).', 'void IdleState::insertCoin', { i: { k: '' }, h: { k: 'fill' }, tk: { x: 280, y: 20 } }, [['i', 'h', 'insertCoin', 'h']]],
    ['HasMoney::selectProduct("A1"): in stock and 50 ≥ 40, so go to Dispensing and dispense.', 'void HasMoneyState::selectProduct', { h: { k: '' }, d: { k: 'fill' }, tk: { x: 280, y: 143 } }, [['h', 'd', 'selectProduct', 'h']]],
    ['Dispensing commits the escrow coins to the box and asks for 10 in change.', 'for (int c : m.escrow) m.box.add(c);', { tk: { x: 220, y: 143, l: '₹10' } }],
    ['Change found: take the product, return 10, then refresh() goes back to Idle.', 'm.inventory.take|m.refresh();', { d: { k: '' }, i: { k: 'fill' }, tk: { x: 60, y: 110, k: 'ok' } }, [['d', 'i', 'done', 'h']]],
    ['If change could not be made: undo the commit and refund everything. Money is never lost.', 'm.box.add(c, -1)', { i: { k: '' }, d: { k: 'bad' }, tk: { l: '₹50', k: 'bad' } }, [['d', 'i', 'refund', 'd']]]
  ] },
  main: run(230, [
    ['Selecting before paying is rejected by Idle.', 'select before paying', '! selectProduct() is not allowed in state Idle'],
    ['Pay 50 for a 40 Cola: change 10.', 'insertCoin(50)|insert_coin(50)', 'dispensed Cola, change 10 [1 x 10]'],
    ['Pay 20 + 10 for 25 Chips: change 5.', 'insertCoin(10)|insert_coin(10)', 'dispensed Chips, change 5 [1 x 5]'],
    ['Insert, then cancel: full refund.', 'cancel()', 'refund 20'],
    ['The last Cola sells; the machine is empty and refuses coins.', 'machine is empty', 'state: Dispensing -> SoldOut\n! insertCoin() is not allowed in state SoldOut']
  ])
});
}
