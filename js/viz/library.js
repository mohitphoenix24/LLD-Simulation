{
const { b, p, t, n, H, run } = LLD.V;
LLD.viz('library', {
  book: { h: 190, it: {
    bk: b(20, 50, 180, 70, 'Book', 'Clean Code\nISBN 111'),
    c1: b(270, 10, 190, 48, 'BookItem 111-1', 'AVAILABLE', H), c2: b(270, 70, 190, 48, 'BookItem 111-2', 'LOANED', H), c3: b(270, 130, 190, 48, 'BookItem 111-3', 'AVAILABLE', H)
  }, f: [
    ['A Book is the title: one per ISBN, no matter how many copies exist.', 'struct Book|class Book', { bk: { k: 'hot' } }],
    ['Each physical copy is a BookItem with its own barcode.', 'enum class ItemStatus|class ItemStatus', { bk: { k: '' }, c1: { o: 1 }, c2: { o: 1 }, c3: { o: 1 } }, [['c1', 'bk', 'copy of'], ['c2', 'bk'], ['c3', 'bk']]],
    ['Status lives on the copy: one is out, two are on the shelf. A Book.isAvailable flag could not say that.', 'AVAILABLE, LOANED|AVAILABLE = "available"', { c1: { k: 'ok' }, c2: { k: 'bad' }, c3: { k: 'ok' } }]
  ] },
  item: { h: 180, it: {
    it: b(20, 30, 210, 120, 'BookItem 111-1', 'AVAILABLE'), who: p(290, 70, 170, 'on the shelf')
  }, f: [
    ['A fresh copy starts on the shelf.', 'ItemStatus status = ItemStatus::AVAILABLE|status: ItemStatus = ItemStatus.AVAILABLE', { it: { k: 'ok' } }],
    ['Alice borrows it: LOANED, holder Alice, due on day 14.', 'string holder|holder: Optional', { it: { s: 'LOANED\nholder: Alice\ndue: day 14', k: 'bad' }, who: { l: 'Alice has it' } }],
    ['She returns it while Bob is waiting: ON_HOLD for Bob, and only Bob may take it.', 'string holder|holder: Optional', { it: { s: 'ON_HOLD\nholder: Bob', k: 'hot' }, who: { l: 'kept for Bob' } }],
    ['Bob borrows and returns it, nobody else waits: AVAILABLE again.', 'int dueDay = 0|due_day: int = 0', { it: { s: 'AVAILABLE', k: 'ok' }, who: { l: 'on the shelf' } }]
  ] },
  member: { h: 190, it: {
    mb: b(20, 40, 190, 100, 'Member Alice', 'loans 0/3\nfine Rs 0'),
    b1: p(270, 20, 190, 'Clean Code', H), b2: p(270, 70, 190, 'Refactoring', H), b3: p(270, 120, 190, 'Algorithms', H)
  }, f: [
    ['canBorrow() = fewer than 3 loans AND no unpaid fine. The rule sits with the data it reads.', 'bool canBorrow|def can_borrow', { mb: { k: 'ok' } }],
    ['Three books out: canBorrow() is false.', 'MAX_BOOKS', { b1: { o: 1 }, b2: { o: 1 }, b3: { o: 1 }, mb: { s: 'loans 3/3\nfine Rs 0', k: 'bad' } }],
    ['She returns one, but late: Rs 30 owed. Still false.', 'fines == 0|self.fines == 0', { b3: { o: 0 }, mb: { s: 'loans 2/3\nfine Rs 30' } }],
    ['She pays. canBorrow() is true again.', 'fines == 0|self.fines == 0', { mb: { s: 'loans 2/3\nfine Rs 0', k: 'ok' } }]
  ] },
  catalog: { h: 230, it: {
    w1: p(20, 20, 210, 'software → {111, 222}'), w2: p(20, 62, 210, 'design → {222, 666}'), w3: p(20, 104, 210, 'martin → {111, 333}'), w4: p(20, 146, 210, 'code → {111}'),
    q: p(270, 20, 190, '"software design"', H), r: b(270, 120, 190, 60, 'result', '{222}', H)
  }, f: [
    ['add(): every word of the title, author and subject points to the book\'s ISBN.', 'index[w].insert|self.index[w].add', { w1: { k: 'hot' }, w2: { k: 'hot' }, w3: { k: 'hot' }, w4: { k: 'hot' } }],
    ['search() splits the query into words.', 'vector<Book> search|def search', { w1: { k: '' }, w2: { k: '' }, w3: { k: '' }, w4: { k: '' }, q: { o: 1, k: 'hot' } }],
    ['Each word is one hash lookup, O(1) on average. Other words are never touched.', 'index.find(w)|self.index.get(w', { q: { k: '' }, w1: { k: 'hot' }, w2: { k: 'hot' }, w3: { k: 'dim' }, w4: { k: 'dim' } }, [['q', 'w1', ''], ['q', 'w2', '']]],
    ['Intersect the sets: only 222 has both words.', 'set_intersection|set.intersection', { r: { o: 1, k: 'ok' } }, [['w1', 'r', '', 'h'], ['w2', 'r', '∩', 'h']]]
  ] },
  fine: { h: 170, it: {
    due: p(20, 30, 160, 'due: day 14'), ret: p(20, 84, 160, 'back: day 20'),
    c: b(220, 20, 240, 50, 'daysLate = 6'), f: b(220, 92, 240, 50, '6 × Rs 5 = Rs 30', '', H)
  }, f: [
    ['Days late = return day minus due day.', 'int fine(int daysLate)|def fine(self, days_late', { c: { k: 'hot' } }],
    ['Flat Rs 5 for each day.', 'max(0, daysLate) * perDay|max(0, days_late) * self.per_day', { c: { k: '' }, f: { o: 1, k: 'bad' } }],
    ['Returned early on day 12: max(0, −2) clamps it to Rs 0.', 'max(0, daysLate) * perDay|max(0, days_late) * self.per_day', { ret: { l: 'back: day 12' }, c: { l: 'daysLate = −2' }, f: { l: 'max(0, −2) × 5 = Rs 0', k: 'ok' } }]
  ] },
  notify: { h: 200, it: {
    lib: b(20, 70, 140, 60, 'Library', 'hold ready'), em: b(260, 16, 200, 50, 'EmailNotifier'),
    bob: p(260, 150, 200, 'Bob: "your book is in"', H), sms: b(260, 82, 200, 50, 'SmsNotifier', 'added later', { o: 0, k: 'dash' })
  }, f: [
    ['Notifier is an interface. EmailNotifier is one channel that subscribed.', 'class Notifier|class EmailNotifier', {}, [['lib', 'em', 'subscribed', 'd']]],
    ['A hold becomes ready: the library calls notify() on every subscriber.', 'void notify(const Member& m|def notify(self, m', { lib: { k: 'hot' } }, [['lib', 'em', 'notify', 'h']]],
    ['The email reaches Bob.', 'void notify(const Member& m|def notify(self, m', { lib: { k: '' }, bob: { o: 1, k: 'ok' } }, [['em', 'bob', '', 'h']]],
    ['SMS is just another class plus one subscribe() call. The library code does not change.', 'class Notifier', { bob: { o: 0 }, sms: { o: 1 } }, [['lib', 'em', ''], ['lib', 'sms', 'notify', 'd']]]
  ] },
  library: { h: 240, it: {
    cp: b(20, 20, 170, 60, 'Clean Code 111-1', 'LOANED · Alice'), q: b(20, 140, 170, 60, 'waitlist[111]', '[ ]'),
    al: p(240, 20, 110, 'Alice'), bo: p(240, 80, 110, 'Bob'), ch: p(240, 140, 110, 'Chen'), mail: p(370, 80, 100, 'email', H)
  }, f: [
    ['Alice holds the only copy. Bob calls checkout(): no free copy.', 'no free copy', { bo: { k: 'bad' } }, [['bo', 'cp', 'checkout', 'd']]],
    ['Bob reserves and goes to the back of the FIFO queue. Then Chen does.', 'waitlist[isbn].push_back|self.waitlist[isbn].append', { bo: { k: '' }, q: { s: '[Bob, Chen]', k: 'hot' } }, [['bo', 'q', 'reserve'], ['ch', 'q', '']]],
    ['Alice returns it 6 days late: the fine policy charges Rs 30.', 'finePolicy->fine|self.fine_policy.fine', { q: { k: '' }, al: { l: 'Alice · Rs 30', k: 'bad' } }, [['al', 'cp', 'return', 'h']]],
    ['The front of the queue is Bob, so the copy goes ON_HOLD for him.', 'line.front()|line.popleft()', { al: { k: '' }, cp: { s: 'ON_HOLD · Bob', k: 'hot' }, q: { s: '[Chen]' } }, [['q', 'cp', 'pop front', 'h']]],
    ['Every notifier tells Bob his book is waiting.', 'n->notify|n.notify', { cp: { k: '' }, mail: { o: 1, k: 'ok' } }, [['mail', 'bo', '', 'h']]],
    ['Bob\'s checkout() picks the copy held for him before any other copy.', 'it.holder == memberId|held or free', { mail: { o: 0 }, cp: { s: 'LOANED · Bob', k: 'ok' }, bo: { k: 'ok' } }, [['bo', 'cp', 'checkout', 'h']]]
  ] },
  main: run(230, [
    ['Search by word.', 'search("software")', "search 'software': Clean Code; Design Patterns"],
    ['Alice takes the only copy; Bob cannot and reserves.', 'reserve(', 'Alice borrowed 111-1, due day 14\nno free copy of \'Clean Code\'\nBob is #1 in line for \'Clean Code\''],
    ['Twenty days pass; Alice returns late.', 'returnBook|return_book', 'Alice returned 111-1 late, fine Rs 30\n[email to Bob] \'Clean Code\' is waiting for you'],
    ['Alice is blocked until she pays; Bob collects his hold.', 'payFine|pay_fine', 'Alice cannot borrow: limit reached or unpaid fine\nAlice paid Rs 30\nBob borrowed 111-1, due day 34']
  ])
});
}
