import assert from 'node:assert/strict';
import {
  shuffleCards, evaluateRoutineSlots, computeHomeStars, getHomeQuestions,
} from '../src/homeLogic.js';

assert.equal(computeHomeStars(0), 3);
assert.equal(computeHomeStars(1), 2);
assert.equal(computeHomeStars(2), 2);
assert.equal(computeHomeStars(3), 1);

const evalRes = evaluateRoutineSlots(['wake', 'eat', 'brush', 'school'], ['wake', 'brush', 'eat', 'school']);
assert.equal(evalRes.allCorrect, false);
assert.deepEqual(evalRes.results, [true, false, false, true]);
assert.deepEqual(evalRes.wrongIndices, [1, 2]);

const evalWin = evaluateRoutineSlots(['wake', 'brush', 'eat', 'school'], ['wake', 'brush', 'eat', 'school']);
assert.equal(evalWin.allCorrect, true);
assert.deepEqual(evalWin.wrongIndices, []);

for (const g of ['grade1', 'grade2', 'grade3']) {
  const qs = getHomeQuestions(g);
  assert.equal(qs.length, 5);
  for (const q of qs) {
    if (q.type === 'order') {
      const shuffled = shuffleCards(q.cards, () => 0.9999);
      assert.equal(shuffled.length, q.cards.length);
      assert.equal(shuffled.every((c, i) => c.id === q.cards[i].id), false);
    }
  }
}

console.log('homeLogic tests passed');
