{
const { b, p, t, n, H, run } = LLD.V;
const Y = f => 222 - f * 31;                         // top of a car at floor f
const floors = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(f => ['f' + f, n(14, Y(f) + 4, 30, String(f))]));
LLD.viz('elevator', {
  types: { h: 170, it: {
    btn: p(20, 30, 130, 'floor 5 ▲'), hc: b(200, 16, 260, 60, 'HallCall', '{ floor: 5, dir: UP }', H),
    d1: p(200, 112, 74, 'UP'), d2: p(284, 112, 84, 'DOWN'), d3: p(378, 112, 82, 'IDLE')
  }, f: [
    ['A car is heading UP, DOWN, or is IDLE with nothing to do.', 'enum class Direction|class Direction', { d1: { k: 'hot' }, d2: { k: 'hot' }, d3: { k: 'hot' } }],
    ['Pressing a hall button creates a HallCall: a floor and the direction wanted.', 'struct HallCall|class HallCall', { d1: { k: '' }, d2: { k: '' }, d3: { k: '' }, hc: { o: 1, k: 'hot' } }, [['btn', 'hc', 'press', 'h']]],
    ['A button inside a car needs no type: it is just a floor number for that car.', 'struct HallCall|class HallCall', { hc: { k: '' } }]
  ] },
  elevator: { h: 250, it: {
    ...floors, sh: b(50, 8, 80, 232, '', '', { k: 'dash' }),
    car: b(56, Y(2), 68, 26, 'E0'), up: b(190, 20, 270, 54, 'upStops', '{3, 6}'), dn: b(190, 90, 270, 54, 'downStops', '{1}'), dir: p(190, 170, 270, 'dir: UP')
  }, f: [
    ['The car is at 2. Stops above go in upStops, stops below in downStops.', 'void addStop|def add_stop', { up: { k: 'hot' }, dn: { k: 'hot' } }],
    ['step(): going up, move to 3. It is in upStops: stop and erase it.', '++floor|self.floor += 1', { up: { k: '', s: '{6}' }, dn: { k: '' }, car: { y: Y(3), k: 'ok' } }],
    ['Keep going while upStops still has floors: 4, 5, then stop at 6.', 'upStops.erase(floor)|self.up_stops.remove(self.floor)', { car: { y: Y(6), k: 'ok' }, up: { s: '{ }' } }],
    ['Nothing above: LOOK turns around here instead of riding to the top floor.', 'dir = downStops.empty()|self.dir = Direction.DOWN if', { car: { k: '' }, dir: { l: 'dir: DOWN', k: 'hot' } }],
    ['Down to 1, erase it. Both sets are empty, so the car goes IDLE.', '--floor|self.floor -= 1', { car: { y: Y(1), k: 'ok' }, dn: { s: '{ }' }, dir: { l: 'dir: IDLE', k: '' } }]
  ] },
  strategy: { h: 220, it: {
    call: p(10, 20, 160, 'hall call: 5 ▼'),
    e0: b(10, 100, 145, 64, 'E0 @2 ▲'), e1: b(167, 100, 145, 64, 'E1 @8 ▼'), e2: b(324, 100, 145, 64, 'E2 @0 idle')
  }, f: [
    ['Someone at floor 5 wants to go down. Score every car; lowest cost wins.', 'int cost|def cost', { call: { k: 'hot' } }],
    ['E0 is going up, away from a down call: distance 3 plus a 20 turn-around penalty.', 'd + 2 * floors|d + 2 * self.floors', { call: { k: '' }, e0: { s: 'cost 23', k: 'bad' } }],
    ['E1 is going down and is above 5: it passes on the way. Cost 3.', 'bool onTheWay|on_the_way =', { e1: { s: 'cost 3', k: 'ok' } }],
    ['E2 is idle: just the distance, 5.', 'IDLE) return d|== Direction.IDLE:', { e2: { s: 'cost 5' } }],
    ['E1 has the lowest cost and gets the call.', 'cost(e, c) < cost(*best, c)|min(cars, key=lambda e: self.cost', { e1: { k: 'fill' } }, [['call', 'e1', 'assigned', 'h']]]
  ] },
  controller: { h: 210, it: {
    hb: p(10, 20, 140, 'hall: 7 ▼'), cb: p(10, 160, 140, 'inside E2: 9'),
    sys: b(180, 80, 130, 56, 'ElevatorSystem'), st: b(340, 10, 130, 50, 'Strategy'), e: b(340, 150, 130, 50, 'E2')
  }, f: [
    ['Hall call: the system asks the strategy which car, then adds the stop to that car.', 'void hallCall|def hall_call', { hb: { k: 'hot' } }, [['hb', 'sys', ''], ['sys', 'st', 'select', 'h'], ['st', 'e', 'addStop', 'h']]],
    ['Car call: the passenger already chose the car, so it goes straight there.', 'void carCall|def car_call', { hb: { k: '' }, cb: { k: 'hot' } }, [['cb', 'sys', ''], ['sys', 'e', 'addStop', 'h']]],
    ['tick() calls step() on every car once. Time is explicit, so tests need no sleeps.', 'void tick|def tick', { cb: { k: '' }, e: { k: 'hot' } }, [['sys', 'e', 'step()', 'h']]]
  ] },
  main: run(220, [
    ['Two cars on 10 floors, nearest-car strategy. A call at 5 going up.', 'hallCall(5|hall_call(5', 'hall call 5 UP -> E0'],
    ['Two ticks later E0 is moving up past 3, so a down call at 3 goes to E1.', 'hallCall(3|hall_call(3', 'hall call 3 DOWN -> E1'],
    ['Someone in E0 presses 8.', 'carCall(0, 8)|car_call(0, 8)', 'inside E0: go to 8'],
    ['Eight ticks: each car serves its stops in LOOK order.', 'sys.tick();|sys_.tick()', 'E0 stops at 5 (going up)\nE1 stops at 3 (going up)\nE0 stops at 8 (going up)']
  ])
});
}
