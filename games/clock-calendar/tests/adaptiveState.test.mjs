import assert from 'node:assert/strict';
import {
  createAdaptiveState, recordRoundMistakes, shouldRevealAnswer, adaptChoices,
} from '../src/adaptiveState.js';

const init = createAdaptiveState();
assert.equal(init.difficultyOffset, 0);

// 2+ mistakes -> easier (-1); 0 mistakes -> harder (+1); 1 mistake -> normal (0)
assert.equal(recordRoundMistakes(init, 2).difficultyOffset, -1);
assert.equal(recordRoundMistakes(init, 5).difficultyOffset, -1);
assert.equal(recordRoundMistakes(init, 0).difficultyOffset, 1);
assert.equal(recordRoundMistakes(init, 1).difficultyOffset, 0);

assert.equal(shouldRevealAnswer(0), false);
assert.equal(shouldRevealAnswer(1), false);
assert.equal(shouldRevealAnswer(2), true);

// Easier mode trims 3 choices down to 2 while keeping the answer
const easy = adaptChoices(['20 mins', '30 mins', '40 mins'], '30 mins', -1);
assert.equal(easy.length, 2);
assert.ok(easy.includes('30 mins'));

const normal = adaptChoices(['20 mins', '30 mins', '40 mins'], '30 mins', 0);
assert.equal(normal.length, 3);

console.log('adaptiveState tests passed');
