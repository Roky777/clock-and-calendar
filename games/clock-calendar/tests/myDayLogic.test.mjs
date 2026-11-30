import assert from 'node:assert/strict';
import { MY_DAYS, MY_DAY_STEPS, computeMyDayStars, getMyDayPlan } from '../src/myDayLogic.js';

assert.equal(MY_DAYS.length, 3);
assert.equal(MY_DAY_STEPS.length, 3);
assert.equal(computeMyDayStars(0), 3);
assert.equal(computeMyDayStars(2), 2);
assert.equal(computeMyDayStars(4), 1);

for (let d = 0; d < 3; d++) {
  for (const g of ['grade1', 'grade2', 'grade3']) {
    const plan = getMyDayPlan(d, g);
    assert.equal(plan.step1Routine.cards.length, 4);
    assert.ok(plan.step2Clock.prompt.length > 0);
    assert.equal(plan.step3Schedule.columns.length, 3);
    assert.equal(plan.step3Schedule.items.length, 3);
  }
}

console.log('myDayLogic tests passed');
