import assert from 'node:assert/strict';
import { parseTime } from '../src/clockMath.js';
import { gradeSnapMode, checkClockHands, getTowerQuestions, computeTowerStars } from '../src/towerLogic.js';

assert.equal(gradeSnapMode('grade1'), 'hour');
assert.equal(gradeSnapMode('grade2'), 'half');
assert.equal(gradeSnapMode('grade3'), 'five');

assert.deepEqual(checkClockHands(parseTime('3:30'), parseTime('3:30')), {
  correct: true, hourWrong: false, minuteWrong: false,
});
assert.deepEqual(checkClockHands(parseTime('3:30'), parseTime('4:30')), {
  correct: false, hourWrong: true, minuteWrong: false,
});
assert.deepEqual(checkClockHands(parseTime('3:30'), parseTime('3:00')), {
  correct: false, hourWrong: false, minuteWrong: true,
});
assert.deepEqual(checkClockHands(parseTime('3:30'), parseTime('5:15')), {
  correct: false, hourWrong: true, minuteWrong: true,
});

for (const g of ['grade1', 'grade2', 'grade3']) {
  const qs = getTowerQuestions(g, () => 0.3);
  assert.equal(qs.length, 6);
  assert.equal(qs.filter((q) => q.type === 'set').length, 3);
  assert.equal(qs.filter((q) => q.type === 'match').length, 3);
}

assert.equal(computeTowerStars(0), 3);
assert.equal(computeTowerStars(1), 2);
assert.equal(computeTowerStars(2), 2);
assert.equal(computeTowerStars(3), 1);

console.log('towerLogic tests passed');
