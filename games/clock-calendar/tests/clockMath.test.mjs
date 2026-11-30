import assert from 'node:assert/strict';
import * as C from '../src/clockMath.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const TAU = Math.PI * 2;

// 3:30 → hour hand halfway between 3 and 4
const a = C.handAngles(C.parseTime('3:30'));
close(a.hour, (3.5 / 12) * TAU);
close(a.minute, Math.PI);
// 12:00 boundaries
assert.equal(C.parseTime('12:00'), 0);
assert.equal(C.formatDigital(0), '12:00');
assert.equal(C.formatDigital(C.parseTime('12:30')), '12:30');
close(C.handAngles(30).hour, (0.5 / 12) * TAU);

// Dragging minute hand forward across 12 adds an hour (11:55 → 12:00)
let t = C.parseTime('11:55');
t = C.dragTime(t, 'minute', (55 / 60) * TAU, 0.0001);
assert.equal(C.formatDigital(C.snapTime(t, 'minute')), '12:00');
// Dragging backward across 12 (12:00 → 11:55)
t = C.dragTime(0, 'minute', 0, (55 / 60) * TAU);
assert.equal(C.formatDigital(C.snapTime(t, 'minute')), '11:55');
// Hour hand drag: quarter turn = 3 hours
assert.equal(Math.round(C.dragTime(0, 'hour', 0, Math.PI / 2)), 180);

// pointerAngle: up = 0, right = π/2, down = π
close(C.pointerAngle(0, -1), 0);
close(C.pointerAngle(1, 0), Math.PI / 2);
close(C.pointerAngle(0, 1), Math.PI);

// Snapping
assert.equal(C.formatDigital(C.snapTime(C.parseTime('3:22'), 'half')), '3:30');
assert.equal(C.formatDigital(C.snapTime(C.parseTime('3:07'), 'quarter')), '3:00');
assert.equal(C.formatDigital(C.snapTime(C.parseTime('11:58'), 'five')), '12:00');

// Bake outcomes, incl. across noon
assert.equal(C.bakeOutcome(C.parseTime('3:30'), C.parseTime('3:30')).kind, 'perfect');
assert.equal(C.bakeOutcome(C.parseTime('3:30'), C.parseTime('3:00')).kind, 'tiny');
assert.equal(C.bakeOutcome(C.parseTime('3:30'), C.parseTime('5:00')).kind, 'giant');
assert.equal(C.bakeOutcome(C.parseTime('12:00'), C.parseTime('11:30')).kind, 'tiny');
assert.equal(C.bakeOutcome(C.parseTime('11:30'), C.parseTime('12:30')).kind, 'giant');
// Retry leniency handles a nearby 5-minute setting, including across 12.
assert.equal(C.bakeOutcome(C.parseTime('3:30'), C.parseTime('3:25'), 5).kind, 'perfect');
assert.equal(C.bakeOutcome(C.parseTime('3:30'), C.parseTime('3:25'), 4).kind, 'tiny');
assert.equal(C.bakeOutcome(0, C.parseTime('11:55'), 5).kind, 'perfect');
assert.equal(C.retryTolerance(0), 0);
assert.equal(C.retryTolerance(1), 5);
assert.equal(C.retryTolerance(2), 10);
assert.equal(C.retryTolerance(50), 15);

// nextTarget avoids repeats
assert.notEqual(C.nextTarget(['3:00', '4:30'], C.parseTime('3:00'), () => 0), C.parseTime('3:00'));

console.log('clockMath tests passed');
