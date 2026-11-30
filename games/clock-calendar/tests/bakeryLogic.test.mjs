import assert from 'node:assert/strict';
import { parseTime } from '../src/clockMath.js';
import { getBakeryQuestions, computeBakeryStars } from '../src/bakeryLogic.js';

assert.equal(computeBakeryStars(0), 3);
assert.equal(computeBakeryStars(1), 2);
assert.equal(computeBakeryStars(2), 2);
assert.equal(computeBakeryStars(3), 1);

for (const g of ['grade1', 'grade2', 'grade3']) {
  const qs = getBakeryQuestions(g);
  assert.equal(qs.length, 5);
  for (const q of qs) {
    if (q.type === 'bake') assert.equal(q.minutes, parseTime(q.time));
    else assert.ok(q.choices.includes(q.answer));
  }
}

const g3 = getBakeryQuestions('grade3');
assert.equal(g3.filter((q) => q.type === 'bake').length, 3);
assert.equal(g3.filter((q) => q.type === 'durationChoice').length, 2);

console.log('bakeryLogic tests passed');
