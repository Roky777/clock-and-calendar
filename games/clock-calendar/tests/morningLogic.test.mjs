import assert from 'node:assert/strict';
import {
  ROUTINE_ORDER, shuffleRoutine, isRoutineComplete, filledRoutineSlots,
  clampSkyLevel, dayPart, skyLevelFromX,
} from '../src/morningLogic.js';

assert.deepEqual(ROUTINE_ORDER, ['wake', 'dress', 'breakfast', 'brush']);
assert.equal(isRoutineComplete(ROUTINE_ORDER), true);
assert.equal(isRoutineComplete(['wake', 'dress', 'brush', 'breakfast']), true);
assert.equal(isRoutineComplete(['wake', 'brush', 'dress', 'breakfast']), true);
assert.equal(isRoutineComplete(['dress', 'wake', 'breakfast', 'brush']), false);
assert.equal(isRoutineComplete(['wake', 'dress']), false);
assert.equal(filledRoutineSlots(['wake', null, 'brush', null]), 2);
assert.equal(filledRoutineSlots(null), 0);

// Fixed RNG gives repeatable shuffles, and even an identity roll is made playable.
const shuffled = shuffleRoutine(() => 0.9999);
assert.equal(shuffled.length, 4);
assert.equal(isRoutineComplete(shuffled), false);
assert.deepEqual([...shuffled].sort(), [...ROUTINE_ORDER].sort());

assert.equal(clampSkyLevel(-1), 0);
assert.equal(clampSkyLevel(2), 1);
assert.equal(dayPart(0), 'morning');
assert.equal(dayPart(0.25), 'afternoon');
assert.equal(dayPart(0.5), 'evening');
assert.equal(dayPart(0.75), 'night');
assert.equal(dayPart(1), 'night');
assert.equal(skyLevelFromX(120), 0);
assert.equal(skyLevelFromX(360), 0.5);
assert.equal(skyLevelFromX(600), 1);
console.log('morningLogic tests passed');
