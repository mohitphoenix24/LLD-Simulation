{
const { b, p, t, n, H, run } = LLD.V;
LLD.viz('parking-lot', {
  enums: { h: 190, it: {
    n1: n(20, 6, 200, 'VehicleType'), n2: n(290, 6, 180, 'SpotSize (ordered)'),
    vb: p(20, 40, 130, 'BIKE'), vc: p(20, 90, 130, 'CAR'), vt: p(20, 140, 130, 'TRUCK'),
    ss: p(290, 40, 160, 'SMALL = 0'), sm: p(290, 90, 160, 'MEDIUM = 1'), sl: p(290, 140, 160, 'LARGE = 2')
  }, f: [
    ['Two enums hold the fixed words of the domain: what can park, and what sizes exist.', 'enum class VehicleType|enum class SpotSize|class VehicleType|class SpotSize', {}],
    ['minSpotFor(BIKE) is SMALL: a bike can use a small spot or anything bigger.', 'return SpotSize::SMALL|BIKE: SpotSize.SMALL', { vb: { k: 'hot' }, ss: { k: 'hot' } }, [['vb', 'ss', 'needs at least', 'h']]],
    ['minSpotFor(CAR) is MEDIUM.', 'return SpotSize::MEDIUM|CAR: SpotSize.MEDIUM', { vb: { k: '' }, ss: { k: '' }, vc: { k: 'hot' }, sm: { k: 'hot' } }, [['vc', 'sm', 'needs at least', 'h']]],
    ['minSpotFor(TRUCK) is LARGE.', 'return SpotSize::LARGE|TRUCK: SpotSize.LARGE', { vc: { k: '' }, sm: { k: '' }, vt: { k: 'hot' }, sl: { k: 'hot' } }, [['vt', 'sl', 'needs at least', 'h']]],
    ['Sizes are ordered numbers, so "does a car fit?" is one comparison: size >= MEDIUM. Medium and large pass, small fails.', 'ordered|IntEnum', { vt: { k: '' }, vc: { k: 'hot' }, sl: { k: 'ok' }, sm: { k: 'ok' }, ss: { k: 'bad' } }, []]
  ] },
  vehicle: { h: 230, it: {
    g: p(10, 20, 160, 'gate: CAR, "KA01"'), f: b(200, 8, 150, 54, 'VehicleFactory', 'create(type, plate)'),
    v: b(310, 96, 150, 50, 'Vehicle', 'abstract'), bk: b(170, 176, 86, 40, 'Bike'), cr: b(272, 176, 86, 40, 'Car'), tr: b(374, 176, 86, 40, 'Truck'),
    obj: p(10, 110, 150, 'Car "KA01"', { o: 0, k: 'ok' })
  }, f: [
    ['Vehicle is abstract. Bike, Car and Truck only fix their type.', 'class Vehicle|class Bike|class Car|class Truck', {}, [['bk', 'v', 'is a'], ['cr', 'v'], ['tr', 'v']]],
    ['The gate knows only a type and a plate. It asks the factory.', 'static shared_ptr<Vehicle> create|def create', { g: { k: 'hot' } }, [['g', 'f', 'create', 'h']]],
    ['The factory maps CAR to the Car class. This is the only line in the program that names concrete vehicle classes.', 'make_shared<Car>|VehicleType.CAR: Car', { g: { k: '' }, f: { k: 'hot' }, cr: { k: 'hot' } }, [['f', 'cr', 'CAR → Car', 'h']]],
    ['A new Car goes back to the gate. Adding an electric car later means one new class and one new line here.', 'make_shared<Car>(plate)|_registry[vtype](plate)', { f: { k: '' }, cr: { k: '' }, obj: { o: 1 } }, [['cr', 'obj', 'new object', 'h']]]
  ] },
  spot: { h: 200, it: {
    sp: b(200, 30, 170, 64, 'Spot F0M1', 'MEDIUM · free'), tk: p(10, 30, 120, 'Truck'), cr: p(10, 110, 120, 'Car')
  }, f: [
    ['A spot knows its id, floor, size and the vehicle inside it. Right now: nothing.', 'shared_ptr<Vehicle> vehicle;|self.vehicle: Optional', { sp: { k: 'hot' } }],
    ['A truck asks canFit(): it needs LARGE, the spot is MEDIUM. False.', 'bool canFit|def can_fit', { sp: { k: '' }, tk: { k: 'bad' } }, [['tk', 'sp', 'canFit? no', 'h']]],
    ['A car asks canFit(): free and MEDIUM ≥ MEDIUM. True.', 'bool canFit|def can_fit', { tk: { k: 'dim' }, cr: { k: 'ok' } }, [['cr', 'sp', 'canFit? yes', 'h']]],
    ['assign(car) puts the car in the spot.', 'void assign|def assign', { cr: { x: 225, y: 120, k: 'ok' }, sp: { s: 'MEDIUM · holds Car', k: 'fill' } }, []],
    ['release() empties it again. assign and release are the only ways occupancy ever changes.', 'void release|def release', { cr: { x: 10, y: 160, k: 'dim' }, sp: { s: 'MEDIUM · free', k: '' } }, []]
  ] },
  floor: { h: 220, it: {
    fl: b(20, 20, 200, 64, 'ParkingFloor 0', 'S1 S2 M1 M2 M3 L1'), bd: b(290, 20, 170, 64, 'DisplayBoard', 'Medium free: 3'),
    ev: p(20, 140, 200, 'car takes M1', H), app: b(290, 140, 170, 60, 'MobileApp', 'any FloorObserver', { o: 0, k: 'dash' })
  }, f: [
    ['The constructor builds the spots of this floor: small ones, then medium, then large.', 'add(small|for count, size, tag', { fl: { k: 'hot' } }],
    ['The display board subscribes: the floor adds it to its observer list.', 'void subscribe|def subscribe', { fl: { k: '' } }, [['bd', 'fl', 'subscribe', 'd']]],
    ['A car parks in M1, so the floor calls notify(MEDIUM)...', 'void notify|def notify', { ev: { o: 1, k: 'hot' }, fl: { k: 'hot' } }, [['ev', 'fl', '', 'h']]],
    ['...and each observer gets onChange with the new free count.', 'onChange(number|o.on_change(', { ev: { k: '' }, fl: { k: '' }, bd: { s: 'Medium free: 2', k: 'hot' } }, [['fl', 'bd', 'onChange', 'h']]],
    ['A phone app can listen too. The floor knows only the interface, so its code does not change.', 'class FloorObserver', { bd: { k: '' }, app: { o: 1 } }, [['fl', 'bd', ''], ['fl', 'app', 'onChange', 'd']]]
  ] },
  strategy: { h: 200, it: {
    s0: p(20, 40, 95, 'S taken', { k: 'dim' }), s1: p(130, 40, 95, 'M free'), s2: p(240, 40, 95, 'S free'), s3: p(350, 40, 95, 'L free'),
    bk: p(20, 140, 110, 'Bike')
  }, f: [
    ['A bike arrives. It needs at least SMALL. The first small spot is already taken.', 'virtual ParkingSpot* findSpot|def find_spot(self, floors: list', { bk: { k: 'hot' } }],
    ['Nearest first walks the spots in order. The taken S fails canFit()...', 'if (s.canFit(v)) return &s;|if s.can_fit(v):', { s0: { k: 'bad' } }, [['bk', 's0', 'check', '']]],
    ['...the M fits, so it returns at once. Fast, but a car-sized spot now holds a bike.', 'if (s.canFit(v)) return &s;|if s.can_fit(v):', { s0: { k: 'dim' }, s1: { k: 'ok' } }, [['bk', 's1', 'NearestFirst', 'h']]],
    ['Best fit checks every spot and remembers the smallest one that fits.', 's.getSize() < best->getSize()|min(fits', { s1: { k: 'hot' }, s2: { k: 'hot' }, s3: { k: 'hot' } }, []],
    ['The S is the smallest fit. Medium and large stay free for cars and trucks.', 's.getSize() < best->getSize()|min(fits', { s1: { k: '' }, s3: { k: '' }, s2: { k: 'ok' } }, [['bk', 's2', 'BestFit', 'h']]]
  ] },
  pricing: { h: 190, it: {
    in: p(20, 30, 150, 'in  08:00'), out: p(20, 80, 150, 'out 10:15'),
    m: b(210, 16, 250, 46, '135 minutes'), hr: b(210, 72, 250, 46, '(135 + 59) / 60 = 3', 'started hours', H), fee: b(210, 128, 250, 46, '3 × Rs 20 = Rs 60', '', H)
  }, f: [
    ['The car was parked for 135 minutes.', 'long minutes) const override|def fee(self, vtype, minutes)', { m: { k: 'hot' } }],
    ['Every started hour counts. Adding 59 before dividing rounds up: 3 hours.', 'minutes + 59', { m: { k: '' }, hr: { o: 1, k: 'hot' } }],
    ['3 hours at the car rate of Rs 20.', 'hours * rate|hours * self.RATE', { hr: { k: '' }, fee: { o: 1, k: 'ok' } }],
    ['A 10-minute stay still pays one hour: max(1, ...) sets the minimum.', 'max(1', { in: { l: 'in  08:00' }, out: { l: 'out 08:10' }, m: { l: '10 minutes' }, hr: { l: 'max(1, 69 / 60) = 1' }, fee: { l: '1 × Rs 20 = Rs 20' } }]
  ] },
  ticket: { h: 180, it: {
    tk: b(20, 30, 190, 110, 'Ticket T1', 'Car KA01\nspot F0M1\nin 08:00'), mp: b(270, 30, 190, 60, 'active map', '{ }'),
    ex: p(270, 120, 190, 'exit gate: "T1"', H)
  }, f: [
    ['A ticket is plain data: which vehicle, which spot, and when it came in.', 'struct Ticket|class Ticket', { tk: { k: 'hot' } }],
    ['The lot stores it in a hash map keyed by its id.', 'entryMinute|entry_minute', { tk: { k: '' }, mp: { s: '{ T1 → ticket }', k: 'hot' } }, [['tk', 'mp', 'store', 'h']]],
    ['At the exit, the id finds it in O(1): the spot to free and the time to bill.', 'entryMinute|entry_minute', { mp: { k: '' }, ex: { o: 1, k: 'hot' } }, [['ex', 'mp', 'lookup', 'h']]]
  ] },
  lot: { h: 220, it: {
    ga: p(10, 30, 120, 'Gate A'), gb: p(10, 160, 120, 'Gate B'), lt: b(170, 80, 140, 60, 'ParkingLot', 'one instance'),
    lk: t(220, 20, 'lock'), m1: p(345, 50, 125, 'F0M1 free'), m2: p(345, 140, 125, 'F0M2 free')
  }, f: [
    ['Both gates call instance() and get the same object.', 'static ParkingLot& instance|def __new__', {}, [['ga', 'lt', ''], ['gb', 'lt', 'instance()']]],
    ['Gate A calls park(). Its first line takes the mutex.', 'find + assign', { lk: { x: 140, y: 20 }, ga: { k: 'hot' } }, [['ga', 'lt', 'park', 'h']]],
    ['Gate B calls park() at the same moment, so it waits for the lock.', 'find + assign', { gb: { l: 'Gate B waits', k: 'dim' } }, [['ga', 'lt', 'park', 'h'], ['gb', 'lt', 'blocked', 'd']]],
    ['Holding the lock, A finds F0M1 and assigns it. Nobody can take it in between.', 'spot->assign(v);|spot.assign(v)', { m1: { l: 'F0M1 → A', k: 'ok' } }, [['lt', 'm1', 'assign', 'h']]],
    ['A returns and the lock is released. B runs, sees F0M1 taken, and gets F0M2.', 'return t;|return t', { lk: { x: 140, y: 168 }, ga: { k: '' }, gb: { l: 'Gate B', k: 'hot' }, m2: { l: 'F0M2 → B', k: 'ok' } }, [['gb', 'lt', 'park', 'h'], ['lt', 'm2', 'assign', 'h']]]
  ] },
  main: run(190, [
    ['Build two floors and subscribe the display board.', 'ParkingFloor f(i|ParkingFloor(i', '$ run parking'],
    ['Park a car and a truck with nearest first.', 'lot.park(car|lot.park(truck', 'T1: Car KA-01-1234 -> F0M1\nT2: Truck MH-12-9999 -> F0L1'],
    ['Switch to best fit at runtime, then park a bike.', 'BestFitStrategy()|make_unique<BestFitStrategy>', 'T3: Bike DL-3S-0042 -> F0S1'],
    ['The car leaves after 135 minutes: 3 started hours at Rs 20.', 'unpark', 'Car leaves after 135 min, fee = Rs 60']
  ])
});
}
