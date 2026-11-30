// Pure logic for the "Clock Tower" chapter: 6 mixed questions (Set the Clock + Match 3),
// grade-specific wording and snap modes, and per-hand error detection.
import { toHM, parseTime } from './clockMath.js';

export function gradeSnapMode(grade) {
  if (grade === 'grade1') return 'hour';
  if (grade === 'grade2') return 'half';
  return 'five';
}

/** Check which hand(s) differ between setMinutes and targetMinutes. */
export function checkClockHands(targetMinutes, setMinutes) {
  const t = toHM(targetMinutes);
  const s = toHM(setMinutes);
  const hourWrong = t.h !== s.h;
  const minuteWrong = t.m !== s.m;
  return {
    correct: !hourWrong && !minuteWrong,
    hourWrong,
    minuteWrong,
  };
}

function shuffle(arr, rnd = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rnd())) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Build 6 mixed questions (Set, Match, Set, Match, Set, Match) for the chosen grade. */
export function getTowerQuestions(grade, rnd = Math.random) {
  if (grade === 'grade1') {
    const setPool = [
      { time: '4:00', label: "4 o'clock" },
      { time: '9:00', label: "9 o'clock" },
      { time: '2:00', label: "2 o'clock" },
    ];
    const matchPool = [
      [{ time: '1:00', label: "1 o'clock" }, { time: '6:00', label: "6 o'clock" }, { time: '10:00', label: "10 o'clock" }],
      [{ time: '3:00', label: "3 o'clock" }, { time: '7:00', label: "7 o'clock" }, { time: '11:00', label: "11 o'clock" }],
      [{ time: '5:00', label: "5 o'clock" }, { time: '8:00', label: "8 o'clock" }, { time: '12:00', label: "12 o'clock" }],
    ];
    return [
      { type: 'set', ...setPool[0], minutes: parseTime(setPool[0].time) },
      { type: 'match', pairs: shuffle(matchPool[0], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
      { type: 'set', ...setPool[1], minutes: parseTime(setPool[1].time) },
      { type: 'match', pairs: shuffle(matchPool[1], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
      { type: 'set', ...setPool[2], minutes: parseTime(setPool[2].time) },
      { type: 'match', pairs: shuffle(matchPool[2], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
    ];
  }

  if (grade === 'grade2') {
    const setPool = [
      { time: '2:30', label: 'half past 2' },
      { time: '7:00', label: "7 o'clock" },
      { time: '10:30', label: '10:30' },
    ];
    const matchPool = [
      [{ time: '3:30', label: 'half past 3' }, { time: '8:00', label: "8 o'clock" }, { time: '11:30', label: '11:30' }],
      [{ time: '1:30', label: '1:30' }, { time: '5:00', label: "5 o'clock" }, { time: '9:30', label: 'half past 9' }],
      [{ time: '4:30', label: 'half past 4' }, { time: '6:30', label: '6:30' }, { time: '12:00', label: "12 o'clock" }],
    ];
    return [
      { type: 'set', ...setPool[0], minutes: parseTime(setPool[0].time) },
      { type: 'match', pairs: shuffle(matchPool[0], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
      { type: 'set', ...setPool[1], minutes: parseTime(setPool[1].time) },
      { type: 'match', pairs: shuffle(matchPool[1], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
      { type: 'set', ...setPool[2], minutes: parseTime(setPool[2].time) },
      { type: 'match', pairs: shuffle(matchPool[2], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
    ];
  }

  // Grade 3: 5-minute times, mixed wording
  const setPool = [
    { time: '6:10', label: '10 past 6' },
    { time: '8:45', label: 'quarter to 9' },
    { time: '7:45', label: '7:45' },
  ];
  const matchPool = [
    [{ time: '3:15', label: 'quarter past 3' }, { time: '5:20', label: '5:20' }, { time: '10:50', label: '10 to 11' }],
    [{ time: '2:05', label: '5 past 2' }, { time: '7:35', label: '7:35' }, { time: '11:45', label: 'quarter to 12' }],
    [{ time: '4:25', label: '4:25' }, { time: '9:10', label: '10 past 9' }, { time: '1:55', label: '5 to 2' }],
  ];
  return [
    { type: 'set', ...setPool[0], minutes: parseTime(setPool[0].time) },
    { type: 'match', pairs: shuffle(matchPool[0], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
    { type: 'set', ...setPool[1], minutes: parseTime(setPool[1].time) },
    { type: 'match', pairs: shuffle(matchPool[1], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
    { type: 'set', ...setPool[2], minutes: parseTime(setPool[2].time) },
    { type: 'match', pairs: shuffle(matchPool[2], rnd).map((p) => ({ ...p, minutes: parseTime(p.time) })) },
  ];
}

export function computeTowerStars(mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m === 0) return 3;
  if (m <= 2) return 2;
  return 1;
}
