import assert from 'node:assert/strict';
import {
  createInitialProgress, normalizeProgress, setGrade, awardStars, totalStars,
  getGradePreset, nextMyDayStep, resolveSnapMode, resolveQuestionsPerRound, fitQuestionCount,
} from '../src/progressState.js';

let p = createInitialProgress();
assert.equal(p.grade, null);
assert.equal(totalStars(p), 0);

p = setGrade(p, 'grade2');
assert.equal(p.grade, 'grade2');
assert.equal(getGradePreset('grade2').snapMode, 'half');

p = awardStars(p, 'bakery', 2);
assert.equal(p.stars.bakery, 2);
// Never lowers an already-earned star count
p = awardStars(p, 'bakery', 1);
assert.equal(p.stars.bakery, 2);
p = awardStars(p, 'home', 5);
assert.equal(p.stars.home, 3);
assert.equal(totalStars(p), 5);

const restored = normalizeProgress({ grade: 'grade3', stars: { school: 3, tower: -1 } });
assert.equal(restored.grade, 'grade3');
assert.equal(restored.stars.school, 3);
assert.equal(restored.stars.tower, 0);

assert.equal(nextMyDayStep('home').id, 'school');
assert.equal(nextMyDayStep('school').id, 'tower');
assert.equal(nextMyDayStep('tower').id, 'bakery');
assert.equal(nextMyDayStep('bakery'), null);

assert.equal(resolveSnapMode('auto', 'grade1'), 'hour');
assert.equal(resolveSnapMode('auto', 'grade2'), 'half');
assert.equal(resolveSnapMode('auto', 'grade3'), 'five');
assert.equal(resolveSnapMode('quarter', 'grade1'), 'quarter');

assert.equal(resolveQuestionsPerRound({ round: { questionsPerRound: 3 } }), 3);
assert.equal(resolveQuestionsPerRound({ round: { questionsPerRound: 8 } }), 8);
assert.equal(resolveQuestionsPerRound({}), 5);

assert.equal(fitQuestionCount([1, 2, 3, 4, 5], 3).length, 3);
assert.deepEqual(fitQuestionCount([1, 2, 3], 5), [1, 2, 3, 1, 2]);

console.log('progressState tests passed');
