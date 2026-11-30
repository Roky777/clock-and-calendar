// Pure data & rules for the 3-day "My Day" connected story loop:
// Step 0: Sequence routine (Home) -> Step 1: Set clock (Clock Tower) -> Step 2: Finish schedule (School).
import { parseTime } from './clockMath.js';

export const MY_DAYS = Object.freeze([
  { id: 'school_day', title: 'Day 1: School Day', sticker: '🎒', stickerLabel: 'School Sticker' },
  { id: 'weekend_day', title: 'Day 2: Weekend Day', sticker: '🌞', stickerLabel: 'Sunny Sticker' },
  { id: 'birthday_day', title: 'Day 3: Birthday Day', sticker: '🧁', stickerLabel: 'Party Sticker' },
]);

export const MY_DAY_STEPS = Object.freeze([
  { id: 'home', scene: 'MorningMayhem', mapPos: { x: 185, y: 505 } },
  { id: 'tower', scene: 'ClockTower', mapPos: { x: 535, y: 505 } },
  { id: 'school', scene: 'School', mapPos: { x: 185, y: 845 } },
]);

export function computeMyDayStars(mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m === 0) return 3;
  if (m <= 2) return 2;
  return 1;
}

/** Return { step1Routine, step2Clock, step3Schedule } for (dayIndex 0..2, grade). */
export function getMyDayPlan(dayIndex, grade = 'grade1') {
  const d = Math.max(0, Math.min(2, Math.floor(Number(dayIndex) || 0)));

  if (d === 0) {
    // DAY 1: SCHOOL DAY
    const clockByGrade = {
      grade1: { time: '8:00', prompt: "School starts at 8 o'clock!\nSet the clock!" },
      grade2: { time: '8:30', prompt: 'School starts at 8:30!\nSet the clock!' },
      grade3: { time: '8:15', prompt: 'School starts at 8:15!\nSet the clock!' },
    };
    const scheduleByGrade = {
      grade1: {
        mode: 'columns',
        prompt: 'Sort School Day into\nMorning, Afternoon, Night!',
        columns: ['Morning', 'Afternoon', 'Night'],
        items: [
          { id: 'wake', label: 'Wake Up', target: 'Morning' },
          { id: 'school', label: 'School', target: 'Afternoon' },
          { id: 'sleep', label: 'Sleep', target: 'Night' },
        ],
      },
      grade2: {
        mode: 'columns',
        prompt: 'Put School Day events\non the right days!',
        columns: ['Monday', 'Wednesday', 'Friday'],
        items: [
          { id: 'maths', label: 'Maths (Mon)', target: 'Monday' },
          { id: 'art', label: 'Art (Wed)', target: 'Wednesday' },
          { id: 'music', label: 'Music (Fri)', target: 'Friday' },
        ],
      },
      grade3: {
        mode: 'columns',
        prompt: 'Complete the School Day\ntimetable!',
        columns: ['8:15 (45m)', '9:00 (30m)', '9:30 (15m)'],
        items: [
          { id: 'maths', label: 'Maths 8:15–9:00', target: '8:15 (45m)' },
          { id: 'reading', label: 'Reading 9:00–9:30', target: '9:00 (30m)' },
          { id: 'break', label: 'Break 9:30–9:45', target: '9:30 (15m)' },
        ],
      },
    };
    const clk = clockByGrade[grade] || clockByGrade.grade1;
    return {
      day: MY_DAYS[0],
      step1Routine: {
        type: 'order',
        cards: [
          { id: 'wake', label: grade === 'grade1' ? 'Wake' : grade === 'grade2' ? '7:00' : '7:05', image: 'routine_wake' },
          { id: 'eat', label: grade === 'grade1' ? 'Breakfast' : grade === 'grade2' ? '7:30' : '7:25', image: 'routine_breakfast' },
          { id: 'brush', label: grade === 'grade1' ? 'Brush' : grade === 'grade2' ? '8:00' : '7:45', image: 'routine_brush' },
          { id: 'school', label: grade === 'grade1' ? 'School' : grade === 'grade2' ? '8:30' : '8:15', image: 'routine_school' },
        ],
      },
      step2Clock: { ...clk, minutes: parseTime(clk.time) },
      step3Schedule: scheduleByGrade[grade] || scheduleByGrade.grade1,
    };
  }

  if (d === 1) {
    // DAY 2: WEEKEND DAY
    const clockByGrade = {
      grade1: { time: '10:00', prompt: "Park play is at 10 o'clock!\nSet the clock!" },
      grade2: { time: '10:30', prompt: 'Park play is half past 10!\nSet the clock!' },
      grade3: { time: '10:20', prompt: 'Park play is 20 past 10!\nSet the clock!' },
    };
    const scheduleByGrade = {
      grade1: {
        mode: 'columns',
        prompt: 'Sort Weekend Day into\nMorning, Afternoon, Night!',
        columns: ['Morning', 'Afternoon', 'Night'],
        items: [
          { id: 'eat', label: 'Pancakes', target: 'Morning' },
          { id: 'shoes', label: 'Park Play', target: 'Afternoon' },
          { id: 'bath', label: 'Bath', target: 'Night' },
        ],
      },
      grade2: {
        mode: 'columns',
        prompt: 'Put Weekend events\non the right days!',
        columns: ['Saturday', 'Sunday', 'Monday'],
        items: [
          { id: 'park', label: 'Park (Sat)', target: 'Saturday' },
          { id: 'family', label: 'Dinner (Sun)', target: 'Sunday' },
          { id: 'school', label: 'School (Mon)', target: 'Monday' },
        ],
      },
      grade3: {
        mode: 'columns',
        prompt: 'Complete the Weekend\ntimetable!',
        columns: ['10:20 (40m)', '11:00 (30m)', '11:30 (45m)'],
        items: [
          { id: 'park', label: 'Park 10:20–11:00', target: '10:20 (40m)' },
          { id: 'lunch', label: 'Lunch 11:00–11:30', target: '11:00 (30m)' },
          { id: 'games', label: 'Games 11:30–12:15', target: '11:30 (45m)' },
        ],
      },
    };
    const clk = clockByGrade[grade] || clockByGrade.grade1;
    return {
      day: MY_DAYS[1],
      step1Routine: {
        type: 'order',
        cards: [
          { id: 'wake', label: grade === 'grade1' ? 'Wake' : grade === 'grade2' ? '8:30' : '8:15', image: 'routine_wake' },
          { id: 'socks', label: grade === 'grade1' ? 'Socks' : grade === 'grade2' ? '9:00' : '8:40', image: 'routine_socks' },
          { id: 'shoes', label: grade === 'grade1' ? 'Shoes' : grade === 'grade2' ? '9:30' : '9:05', image: 'routine_shoes' },
          { id: 'eat', label: grade === 'grade1' ? 'Lunch' : grade === 'grade2' ? '12:00' : '11:50', image: 'routine_dinner' },
        ],
      },
      step2Clock: { ...clk, minutes: parseTime(clk.time) },
      step3Schedule: scheduleByGrade[grade] || scheduleByGrade.grade1,
    };
  }

  // DAY 3: BIRTHDAY DAY
  const clockByGrade = {
    grade1: { time: '4:00', prompt: "Birthday party at 4 o'clock!\nSet the clock!" },
    grade2: { time: '4:30', prompt: 'Birthday party at half past 4!\nSet the clock!' },
    grade3: { time: '4:45', prompt: 'Birthday party at quarter to 5!\nSet the clock!' },
  };
  const scheduleByGrade = {
    grade1: {
      mode: 'columns',
      prompt: 'Sort Birthday Day into\nMorning, Afternoon, Night!',
      columns: ['Morning', 'Afternoon', 'Night'],
      items: [
        { id: 'dress', label: 'Party Outfit', target: 'Morning' },
        { id: 'cake', label: 'Party Cake', target: 'Afternoon' },
        { id: 'sleep', label: 'Sleep', target: 'Night' },
      ],
    },
    grade2: {
      mode: 'columns',
      prompt: 'Put Birthday plans\non the calendar!',
      columns: ['May 14', 'May 15', 'May 16'],
      items: [
        { id: 'prep', label: 'Bake (May 14)', target: 'May 14' },
        { id: 'party', label: 'Party (May 15)', target: 'May 15' },
        { id: 'thanks', label: 'Cards (May 16)', target: 'May 16' },
      ],
    },
    grade3: {
      mode: 'columns',
      prompt: 'Complete the Birthday\ntimetable!',
      columns: ['4:45 (30m)', '5:15 (25m)', '5:40 (20m)'],
      items: [
        { id: 'games', label: 'Games 4:45–5:15', target: '4:45 (30m)' },
        { id: 'cake', label: 'Cake 5:15–5:40', target: '5:15 (25m)' },
        { id: 'gifts', label: 'Gifts 5:40–6:00', target: '5:40 (20m)' },
      ],
    },
  };
  const clk = clockByGrade[grade] || clockByGrade.grade1;
  return {
    day: MY_DAYS[2],
    step1Routine: {
      type: 'order',
      cards: [
        { id: 'dinner', label: grade === 'grade1' ? 'Dinner' : grade === 'grade2' ? '5:30' : '5:40', image: 'routine_dinner' },
        { id: 'bath', label: grade === 'grade1' ? 'Bath' : grade === 'grade2' ? '6:30' : '6:25', image: 'routine_bath' },
        { id: 'dress', label: grade === 'grade1' ? 'Pajamas' : grade === 'grade2' ? '7:00' : '7:10', image: 'routine_dress' },
        { id: 'sleep', label: grade === 'grade1' ? 'Sleep' : grade === 'grade2' ? '8:00' : '7:55', image: 'routine_sleep' },
      ],
    },
    step2Clock: { ...clk, minutes: parseTime(clk.time) },
    step3Schedule: scheduleByGrade[grade] || scheduleByGrade.grade1,
  };
}
