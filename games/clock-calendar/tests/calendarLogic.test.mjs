import assert from 'node:assert/strict';
import {
  daysInMonth, buildMonthGrid, nthWeekdayOfMonth, getSchoolQuestions,
  computeSchoolStars, MON_TO_SUN, DAY_COLORS,
} from '../src/calendarLogic.js';

assert.equal(daysInMonth(2024, 1), 29);
assert.equal(daysInMonth(2026, 1), 28);
assert.equal(daysInMonth(2026, 4), 31);

const grid = buildMonthGrid(2026, 4);
assert.equal(grid.slice(0, 5).every((c) => c === null), true);
assert.equal(grid[5], 1);
assert.equal(grid[grid.length - 1], 31);

assert.equal(nthWeekdayOfMonth(2026, 4, 1, 1), 4);
assert.equal(nthWeekdayOfMonth(2026, 4, 1, 2), 11);
assert.equal(MON_TO_SUN.length, 7);
for (const day of MON_TO_SUN) assert.ok(DAY_COLORS[day]);

for (const g of ['grade1', 'grade2', 'grade3']) {
  const qs = getSchoolQuestions(g, () => 0.3);
  assert.equal(qs.length, 5);
}

assert.equal(computeSchoolStars(0), 3);
assert.equal(computeSchoolStars(1), 2);
assert.equal(computeSchoolStars(2), 2);
assert.equal(computeSchoolStars(3), 1);

console.log('calendarLogic tests passed');
