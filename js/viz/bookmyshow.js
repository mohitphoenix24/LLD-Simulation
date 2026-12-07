{
const { b, p, t, n, H, run } = LLD.V;
const thr = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['t' + i, t(14 + (i % 2) * 50, 10 + Math.floor(i / 2) * 50, 'T' + i)]));
LLD.viz('bookmyshow', {
  entities: { h: 210, it: {
    th: b(20, 16, 150, 60, 'Theatre', 'PVR Forum'), sc: b(20, 130, 150, 60, 'Screen', 'Audi 1'),
    s1: p(210, 146, 80, 'A1 ₹150'), s2: p(298, 146, 80, 'B1 ₹250'), s3: p(386, 146, 84, 'C1 ₹450'),
    mv: b(290, 16, 170, 56, 'Movie', 'Interstellar · 169 min')
  }, f: [
    ['A theatre in a city has screens.', 'struct Theatre|class Theatre', { th: { k: 'hot' } }, [['th', 'sc', 'has', 'h']]],
    ['A screen has seats; each seat has a category and a price.', 'struct Seat|class Seat', { th: { k: '' }, s1: { k: 'hot' }, s2: { k: 'hot' }, s3: { k: 'hot' } }, [['th', 'sc', 'has'], ['sc', 's1', 'seats', 'h']]],
    ['Movies stand alone: the same movie plays on many screens.', 'struct Movie|class Movie', { s1: { k: '' }, s2: { k: '' }, s3: { k: '' }, mv: { k: 'hot' } }, [['th', 'sc', '']]]
  ] },
  show: { h: 190, it: {
    mv: p(20, 20, 140, 'Interstellar'), sc: p(20, 76, 140, 'Audi 1'), tm: p(20, 132, 140, '18:30'), sh: b(220, 50, 240, 90, 'Show s1', 'booked = { }')
  }, f: [
    ['A show joins one movie, one screen and one start time.', 'struct Show|class Show', { sh: { k: 'hot' } }, [['mv', 'sh', ''], ['sc', 'sh', ''], ['tm', 'sh', '']]],
    ['It records only seats sold for good.', 'set<string> booked|booked: set[str]', { sh: { s: 'booked = {A5, A6}', k: '' } }, [['mv', 'sh', ''], ['sc', 'sh', ''], ['tm', 'sh', '']]],
    ['Held seats are not stored here, because holds expire and sales do not.', 'int priceOf|def price_of', {}, []]
  ] },
  lock: { h: 240, it: {
    l1: p(20, 20, 220, 'B1: free'), l2: p(20, 66, 220, 'B2: free'), l3: p(20, 112, 220, 'B3: free'),
    al: p(290, 20, 170, 'Alice: B1 B2'), bo: p(290, 112, 170, 'Bob: B2 B3'), ck: p(290, 190, 170, 'clock t = 0'), tb: n(20, 166, 240, 'lock table: (show, seat) → user, expiry')
  }, f: [
    ['Alice asks for B1 and B2. lockSeats checks every seat before writing any. Both are free.', 'if (heldByOther(show, s, user, now)) return false|if any(self._held_by_other', { al: { k: 'hot' } }, [['al', 'l1', ''], ['al', 'l2', 'check']]],
    ['Then it writes both locks, expiring at now + 300.', 'locks[{show, s}] = {user, now + ttl}|self.locks[(show, s)] = (user, now + self.ttl)', { l1: { l: 'B1: Alice until 300', k: 'hot' }, l2: { l: 'B2: Alice until 300', k: 'hot' } }],
    ['Bob asks for B2 and B3. B2 is held by someone else and has not expired...', 'bool heldByOther|def _held_by_other', { al: { k: '' }, l1: { k: '' }, l2: { k: 'bad' }, bo: { k: 'hot' } }, [['bo', 'l2', 'held!', 'h'], ['bo', 'l3', '']]],
    ['...so nothing is locked for Bob, not even the free B3. All or nothing.', 'if (heldByOther(show, s, user, now)) return false|if any(self._held_by_other', { bo: { k: 'bad' }, l3: { l: 'B3: free (untouched)' } }, []],
    ['At t = 310 Alice\'s locks are past their expiry, so they count as free. No cleanup job needed.', 'expiresAt > now|lk[1] > now', { ck: { l: 'clock t = 310', k: 'hot' }, l1: { l: 'B1: expired', k: 'dim' }, l2: { l: 'B2: expired', k: 'dim' }, bo: { k: '' } }],
    ['Bob retries and gets both seats.', 'locks[{show, s}] = {user, now + ttl}|self.locks[(show, s)] = (user, now + self.ttl)', { ck: { k: '' }, l2: { l: 'B2: Bob until 610', k: 'ok' }, l3: { l: 'B3: Bob until 610', k: 'ok' }, bo: { k: 'ok' } }, [['bo', 'l2', ''], ['bo', 'l3', '']]]
  ] },
  booking: { h: 180, it: {
    pe: p(20, 74, 140, 'PENDING'), co: p(300, 16, 160, 'CONFIRMED', H), ex: p(300, 74, 160, 'EXPIRED', H), fa: p(300, 132, 160, 'FAILED', H)
  }, f: [
    ['Seats held: the booking is created PENDING.', 'BookingStatus status = BookingStatus::PENDING|status: BookingStatus = BookingStatus.PENDING', { pe: { k: 'hot' } }],
    ['Paid while the hold is valid: CONFIRMED.', 'enum class BookingStatus|class BookingStatus', { pe: { k: '' }, co: { o: 1, k: 'ok' } }, [['pe', 'co', 'paid', 'h']]],
    ['Paid after the hold lapsed: EXPIRED. Card declined: FAILED.', 'enum class BookingStatus|class BookingStatus', { ex: { o: 1, k: 'bad' }, fa: { o: 1, k: 'bad' } }, [['pe', 'co', ''], ['pe', 'ex', 'late'], ['pe', 'fa', 'declined']]]
  ] },
  payment: { h: 170, it: {
    svc: b(20, 56, 150, 60, 'BookingService'), pg: b(240, 10, 220, 50, 'PaymentGateway', 'interface', { k: 'dash' }),
    upi: b(240, 100, 105, 50, 'UPI'), cd: b(355, 100, 105, 50, 'Card', '', H)
  }, f: [
    ['The service only knows pay(user, amount) on an interface.', 'class PaymentGateway', { pg: { k: 'hot' } }, [['svc', 'pg', 'pay', 'h']]],
    ['UPI is one implementation.', 'class UpiGateway', { pg: { k: '' }, upi: { k: 'hot' } }, [['svc', 'pg', 'pay'], ['upi', 'pg', '', 'd']]],
    ['A card gateway is another class. The booking code does not change.', 'class UpiGateway', { upi: { k: '' }, cd: { o: 1, k: 'hot' } }, [['svc', 'pg', 'pay'], ['upi', 'pg', '', 'd'], ['cd', 'pg', '', 'd']]]
  ] },
  service: { h: 240, it: {
    h1: n(20, 0, 200, 'Phase 1: hold'), h2: n(260, 0, 200, 'Phase 2: confirm'),
    a1: p(20, 30, 210, 'seats not already sold', H), a2: p(20, 76, 210, 'lockSeats → true', H), a3: p(20, 122, 210, 'Booking PENDING ₹500', H),
    b1: p(250, 30, 210, 'every lock still valid', H), b2: p(250, 76, 210, 'charge ₹500', H), b3: p(250, 122, 210, 'show.booked += seats', H), b4: p(250, 168, 210, 'unlock, CONFIRMED', H)
  }, f: [
    ['createBooking first rejects seats that are already sold.', 'already sold', { a1: { o: 1, k: 'ok' } }],
    ['Then it asks the lock provider to hold all the seats at once.', 'locks.lockSeats(|self.locks.lock_seats(', { a2: { o: 1, k: 'ok' } }],
    ['And records a PENDING booking with the total price.', 'b.amount += show.priceOf|sum(show.price_of', { a3: { o: 1, k: 'hot' } }],
    ['confirm re-checks every hold: the user may have taken too long.', 'locks.validate(|self.locks.validate(', { a3: { k: '' }, b1: { o: 1, k: 'ok' } }],
    ['Charge the user, then move the seats into the show\'s sold set.', 'payments.pay(|self.payments.pay(|booked.insert|booked.update', { b2: { o: 1, k: 'ok' }, b3: { o: 1, k: 'ok' } }],
    ['Drop the temporary holds and mark the booking CONFIRMED.', 'BookingStatus::CONFIRMED|BookingStatus.CONFIRMED', { b4: { o: 1, k: 'fill' } }]
  ] },
  main: { h: 220, it: {
    ...thr, mx: b(190, 80, 90, 60, 'mutex'), st: b(340, 80, 120, 60, 'Seat C1', 'free')
  }, f: [
    ['Eight threads ask for recliner C1 at the same instant.', 'threads.emplace_back|threading.Thread(target=grab', {}, [['t3', 'mx', '', 'd'], ['t4', 'mx', '', 'd']]],
    ['The mutex lets one thread in at a time. Thread 3 is first and locks C1.', 'createBooking("show-1", "user"|create_booking("show-1", f"user', { t3: { x: 214, y: 20, k: 'ok' }, st: { s: 'held by user3', k: 'ok' } }, [['mx', 'st', 'lock', 'h']]],
    ['The other seven get in one by one, find C1 held, and give up.', '++winners|winners.append(i)', Object.fromEntries([0, 1, 2, 4, 5, 6, 7].map(i => ['t' + i, { k: 'bad' }])), []],
    ['Exactly one winner, on every run.', 'winners', { mx: { k: 'hot' } }]
  ] }
});
}
