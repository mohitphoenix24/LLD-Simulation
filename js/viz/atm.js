{
const { b, p, t, n, H, run } = LLD.V;
LLD.viz('atm', {
  bank: { h: 180, it: {
    cd: b(20, 40, 170, 90, 'Card 5222', 'tries left 3'), d1: t(240, 65, ''), d2: t(300, 65, ''), d3: t(360, 65, ''), bk: n(240, 20, 220, 'bank-side counter')
  }, f: [
    ['The bank, not the ATM, keeps the PIN, the failed count and the blocked flag.', 'struct Account|class Account', { cd: { k: 'hot' } }],
    ['Wrong PIN: failedPins becomes 1.', '++a.failedPins|a.failed_pins += 1', { cd: { k: '', s: 'tries left 2' }, d1: { l: '✗', k: 'bad' } }],
    ['Wrong again: 2.', '++a.failedPins|a.failed_pins += 1', { cd: { s: 'tries left 1' }, d2: { l: '✗', k: 'bad' } }],
    ['The third wrong PIN sets blocked = true. That card now fails at every ATM.', 'a.blocked = true|a.blocked = True', { cd: { s: 'BLOCKED', k: 'bad' }, d3: { l: '✗', k: 'bad' } }],
    ['Had the right PIN come earlier, the counter would reset to zero.', 'a.failedPins = 0|a.failed_pins = 0', { cd: { s: 'right PIN: counter = 0', k: 'ok' }, d1: { l: '', k: '' }, d2: { l: '', k: '' }, d3: { l: '', k: '' } }]
  ] },
  chain: { h: 200, it: {
    amt: p(20, 20, 130, 'pay 4700'), out: p(170, 20, 290, 'out: nothing yet'),
    n1: b(20, 110, 95, 64, '₹2000', '× 3'), n2: b(135, 110, 95, 64, '₹500', '× 4'), n3: b(250, 110, 95, 64, '₹200', '× 5'), n4: b(365, 110, 95, 64, '₹100', '× 10')
  }, f: [
    ['Four cassettes linked largest first: 2000 → 500 → 200 → 100.', 'NoteDispenser* setNext|def set_next', {}, [['n1', 'n2', ''], ['n2', 'n3', ''], ['n3', 'n4', '']]],
    ['₹2000 takes min(3, 4700 / 2000 = 2) = 2 notes and passes 700 on.', 'amount / note|amount // self.note', { n1: { k: 'ok', s: '× 1' }, amt: { l: 'pass 700' }, out: { l: 'out: 2×2000' } }, [['n1', 'n2', '700', 'h'], ['n2', 'n3', ''], ['n3', 'n4', '']]],
    ['₹500 takes 1 and passes 200.', 'amount / note|amount // self.note', { n1: { k: '' }, n2: { k: 'ok', s: '× 3' }, amt: { l: 'pass 200' }, out: { l: 'out: 2×2000 1×500' } }, [['n1', 'n2', ''], ['n2', 'n3', '200', 'h'], ['n3', 'n4', '']]],
    ['₹200 takes 1. Nothing left, so the chain stops; ₹100 is never asked.', 'if (rest > 0) next->dispense|if rest:', { n2: { k: '' }, n3: { k: 'ok', s: '× 4' }, n4: { k: 'dim' }, amt: { l: 'done', k: 'ok' }, out: { l: 'out: 2×2000 1×500 1×200', k: 'ok' } }, [['n1', 'n2', ''], ['n2', 'n3', '']]],
    ['canDispense() walks the same chain without changing any count. It always runs first.', 'bool canDispense|def can_dispense', { n3: { k: '' }, n4: { k: '' }, amt: { k: '' }, out: { k: '' } }, [['n1', 'n2', 'dry run', 'd'], ['n2', 'n3', '', 'd'], ['n3', 'n4', '', 'd']]]
  ] },
  state: { h: 200, it: {
    i: b(10, 20, 140, 160, 'Idle', 'insertCard', H), h: b(170, 20, 140, 160, 'HasCard', 'enterPin\neject', H), a: b(330, 20, 140, 160, 'Authenticated', 'checkBalance\nwithdraw\ndeposit\neject', H)
  }, f: [
    ['The base state rejects all six actions by default.', 'void reject|def _reject', {}],
    ['Idle: only insertCard.', 'class IdleState', { i: { o: 1, k: 'hot' } }],
    ['HasCard: a PIN or eject. Money operations are still refused.', 'class HasCardState', { i: { k: '' }, h: { o: 1, k: 'hot' } }],
    ['Authenticated: the money operations live here and nowhere else.', 'class AuthenticatedState', { h: { k: '' }, a: { o: 1, k: 'hot' } }]
  ] },
  atm: { h: 190, it: {
    atm: b(20, 60, 130, 70, 'ATM', 'states + chain'),
    n1: p(180, 80, 62, '2000'), n2: p(255, 80, 62, '500'), n3: p(330, 80, 62, '200'), n4: p(405, 80, 62, '100')
  }, f: [
    ['The ATM owns one object per state and four cassettes.', 'IdleState idle;|self.idle, self.has_card', { atm: { k: 'hot' } }],
    ['The constructor links the cassettes head to tail.', 'setNext(&n500)|set_next(NoteDispenser(500', { atm: { k: '' } }, [['n1', 'n2', ''], ['n2', 'n3', ''], ['n3', 'n4', '']]],
    ['cash() returns the head. Every withdrawal starts at ₹2000.', 'NoteDispenser& cash()|self.cash = NoteDispenser(2000', { n1: { k: 'hot' } }, [['atm', 'n1', 'head', 'h'], ['n1', 'n2', ''], ['n2', 'n3', ''], ['n3', 'n4', '']]],
    ['Button presses are forwarded to whatever state is current.', 'state->withdraw|self._state.withdraw', { n1: { k: '' }, atm: { k: 'hot' } }]
  ] },
  transitions: { h: 230, it: {
    v1: p(20, 14, 290, '1  amount is a multiple of 100'), v2: p(20, 56, 290, '2  balance ≥ amount'), v3: p(20, 98, 290, '3  chain.canDispense (dry run)'), v4: p(20, 140, 290, '4  bank.debit'), v5: p(20, 182, 290, '5  chain.dispense'),
    nt: b(330, 70, 140, 80, 'account', 'untouched')
  }, f: [
    ['withdraw(4700): first, is the amount valid?', '% 100', { v1: { k: 'ok' } }],
    ['Does the account hold enough?', 'insufficient funds', { v2: { k: 'ok' } }],
    ['Can the cassettes pay exactly this? A dry run changes nothing.', 'canDispense(amount)', { v3: { k: 'ok' } }],
    ['Only now debit the account...', 'bank.debit(atm.card, amount)', { v4: { k: 'ok' }, nt: { s: '−4700', k: 'hot' } }],
    ['...and hand out the notes.', 'cash().dispense', { v5: { k: 'ok' }, nt: { k: '' } }],
    ['Try 300 when only ₹2000 notes are left: step 3 fails, so we stop before the debit. The customer loses nothing.', 'canDispense(amount)', { v3: { k: 'bad' }, v4: { k: 'dim' }, v5: { k: 'dim' }, nt: { s: 'untouched', k: 'ok' } }]
  ] },
  main: run(240, [
    ['Withdraw with no card: Idle refuses.', 'withdraw before card', '! withdraw() not allowed in Idle'],
    ['Insert card, one wrong PIN, then the right one.', 'enterPin("1234")|enter_pin("1234")', '[Idle -> HasCard]\nwrong PIN, 2 tries left\n[HasCard -> Authenticated]'],
    ['Withdraw 4700 through the chain.', 'withdraw(4700)', 'dispensed Rs 4700: 2x2000 1x500 1x200'],
    ['150 is not a multiple of 100.', 'withdraw(150)', 'amount must be a multiple of 100'],
    ['Three wrong PINs keep the card.', 'three wrong PINs', 'too many wrong PINs: card retained\ncard rejected']
  ])
});
}
