// Pure calendar, week-train, month-wheel, and school-timetable logic — no DOM, no Phaser, no lib.
export const WEEKDAYS = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
export const MON_TO_SUN = Object.freeze([
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
]);
export const DAY_COLORS = Object.freeze({
  Monday: 0xff8fa3,
  Tuesday: 0xffb36b,
  Wednesday: 0xffd95a,
  Thursday: 0x7be09b,
  Friday: 0x6ec6ff,
  Saturday: 0xa799ff,
  Sunday: 0xf48fb1,
});

export const MONTHS = Object.freeze([
  { name: 'January', short: 'Jan', days: 31 },
  { name: 'February', short: 'Feb', days: 28 },
  { name: 'March', short: 'Mar', days: 31 },
  { name: 'April', short: 'Apr', days: 30 },
  { name: 'May', short: 'May', days: 31 },
  { name: 'June', short: 'Jun', days: 30 },
  { name: 'July', short: 'Jul', days: 31 },
  { name: 'August', short: 'Aug', days: 31 },
  { name: 'September', short: 'Sep', days: 30 },
  { name: 'October', short: 'Oct', days: 31 },
  { name: 'November', short: 'Nov', days: 30 },
  { name: 'December', short: 'Dec', days: 31 },
]);

export function daysInMonth(year, monthIndex) {
  const m = ((monthIndex % 12) + 12) % 12;
  if (m === 1) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  return MONTHS[m].days;
}

export function buildMonthGrid(year, monthIndex) {
  const firstDow = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const count = daysInMonth(year, monthIndex);
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(d);
  return cells;
}

export function nthWeekdayOfMonth(year, monthIndex, weekday, nth) {
  const count = daysInMonth(year, monthIndex);
  let seen = 0;
  for (let d = 1; d <= count; d++) {
    if (new Date(Date.UTC(year, monthIndex, d)).getUTCDay() === weekday) {
      seen += 1;
      if (seen === nth) return d;
    }
  }
  return null;
}

export function shuffleList(arr, rnd = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rnd())) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.length > 1 && copy.every((v, idx) => v === arr[idx])) {
    copy.push(copy.shift());
  }
  return copy;
}

export function computeSchoolStars(mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m === 0) return 3;
  if (m <= 2) return 2;
  return 1;
}

export const GRADE3_TIMETABLE = Object.freeze([
  { id: 'maths', name: 'Maths', time: '9:00–9:45', start: '9:00', color: 0x6ec6ff },
  { id: 'reading', name: 'Reading', time: '9:45–10:30', start: '9:45', color: 0xffb36b },
  { id: 'break', name: 'Break', time: '10:30–10:45', start: '10:30', color: 0x7be09b },
  { id: 'art', name: 'Art', time: '10:45–11:15', start: '10:45', color: 0xff8fa3 },
  { id: 'science', name: 'Science', time: '11:15–12:00', start: '11:15', color: 0xa799ff },
]);

/** Build 5 questions for the chosen grade in SchoolScene. */
export function getSchoolQuestions(grade, rnd = Math.random) {
  if (grade === 'grade2') {
    return [
      {
        type: 'monthWheel',
        prompt: 'Put the months\nin order!',
        items: ['January', 'February', 'March', 'April'],
        shuffled: shuffleList(['January', 'February', 'March', 'April'], rnd),
      },
      {
        type: 'calendarPick',
        year: 2026, month: 4,
        prompt: 'Tap the date 14!',
        answerDay: 14,
      },
      {
        type: 'choice',
        prompt: 'Which month comes\nafter March?',
        choices: ['February', 'April', 'June'],
        answer: 'April',
      },
      {
        type: 'calendarPick',
        year: 2026, month: 4,
        prompt: 'Find the first\nMonday of May!',
        answerDay: nthWeekdayOfMonth(2026, 4, 1, 1), // May 4
      },
      {
        type: 'choice',
        year: 2026, month: 4,
        showCalendarPreview: true,
        prompt: 'May 1 is Friday.\nWhat day is May 3rd?',
        choices: ['Saturday', 'Sunday', 'Monday'],
        answer: 'Sunday',
      },
    ];
  }

  if (grade === 'grade3') {
    return [
      {
        type: 'timetableMissing',
        prompt: 'Drag the missing\nlesson to 9:45–10:30!',
        missingId: 'reading',
        choices: shuffleList(['reading', 'art', 'science'], rnd),
      },
      {
        type: 'timetableChoice',
        highlightId: 'break',
        prompt: 'How long is Break?\n(10:30–10:45)',
        choices: ['10 mins', '15 mins', '20 mins'],
        answer: '15 mins',
      },
      {
        type: 'timetableChoice',
        highlightId: null,
        prompt: 'Which lesson starts\nat 11:15?',
        choices: ['Reading', 'Art', 'Science'],
        answer: 'Science',
      },
      {
        type: 'timetableChoice',
        highlightId: 'art',
        prompt: 'How long is Art?\n(10:45–11:15)',
        choices: ['15 mins', '30 mins', '45 mins'],
        answer: '30 mins',
      },
      {
        type: 'timetableOrder',
        prompt: 'Order the lessons\nby start time!',
        items: ['maths', 'break', 'art', 'science'],
        shuffled: shuffleList(['maths', 'break', 'art', 'science'], rnd),
      },
    ];
  }

  // Grade 1: Days in order (Week Train) + Before/After day choices (5 questions)
  return [
    {
      type: 'weekTrain',
      prompt: 'Put the 7 days on\nthe Week Train!',
      items: [...MON_TO_SUN],
      shuffled: shuffleList(MON_TO_SUN, rnd),
    },
    {
      type: 'choice',
      prompt: 'What day comes\nAFTER Tuesday?',
      choices: ['Monday', 'Wednesday', 'Friday'],
      answer: 'Wednesday',
    },
    {
      type: 'choice',
      prompt: 'What day comes\nBEFORE Friday?',
      choices: ['Thursday', 'Saturday', 'Tuesday'],
      answer: 'Thursday',
    },
    {
      type: 'choice',
      prompt: 'What day comes\nAFTER Saturday?',
      choices: ['Friday', 'Monday', 'Sunday'],
      answer: 'Sunday',
    },
    {
      type: 'choice',
      prompt: 'What day comes\nBEFORE Monday?',
      choices: ['Sunday', 'Tuesday', 'Friday'],
      answer: 'Sunday',
    },
  ];
}
