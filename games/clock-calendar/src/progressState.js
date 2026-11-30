// Pure progression, grade presets, and My Day adventure routing — no DOM or Phaser required.
export const GRADES = Object.freeze(['grade1', 'grade2', 'grade3']);
export const PLACES = Object.freeze(['home', 'tower', 'school', 'bakery']);
export const MY_DAY_ORDER = Object.freeze([
  { id: 'home', scene: 'MorningMayhem', label: 'Home' },
  { id: 'school', scene: 'School', label: 'School' },
  { id: 'tower', scene: 'ClockTower', label: 'Clock Tower' },
  { id: 'bakery', scene: 'Bakery', label: "Coco's Bakery" },
]);

export const GRADE_SETTINGS = Object.freeze({
  grade1: {
    label: 'Grade 1',
    snapMode: 'hour',
    bakeryRecipes: ['8:00', '3:00', '3:30', '6:00', '9:30', '12:00', '1:30', '11:00'],
    towerTargets: [
      { target: '3:00', prompt: 'Set the tower clock to 3:00!' },
      { target: '7:30', prompt: 'Set the tower clock to 7:30!' },
      { target: '10:00', prompt: 'Set the tower clock to 10:00!' },
      { target: '12:30', prompt: 'Set the tower clock to 12:30!' },
    ],
  },
  grade2: {
    label: 'Grade 2',
    snapMode: 'half',
    bakeryRecipes: ['8:15', '3:45', '6:30', '9:15', '10:45', '1:20', '4:35', '11:50'],
    towerTargets: [
      { target: '9:15', prompt: 'Set the tower clock to 9:15!' },
      { target: '4:45', prompt: 'Set the tower clock to 4:45!' },
      { target: '6:20', prompt: 'Set the tower clock to 6:20!' },
      { target: '11:40', prompt: 'Set the tower clock to 11:40!' },
    ],
  },
  grade3: {
    label: 'Grade 3',
    snapMode: 'five',
    bakeryRecipes: ['8:25', '3:55', '6:40', '9:05', '10:35', '1:50', '4:15', '11:45'],
    towerTargets: [
      { target: '2:45', prompt: 'It is 2:15. Show 30 mins later!' },
      { target: '5:20', prompt: 'It is 5:00. Show 20 mins later!' },
      { target: '8:50', prompt: 'It is 9:05. Show 15 mins earlier!' },
      { target: '12:10', prompt: 'It is 11:55. Show 15 mins later!' },
    ],
  },
});

export function createInitialProgress() {
  return {
    grade: null,
    stars: { home: 0, tower: 0, school: 0, bakery: 0 },
    stickers: [],
  };
}

export function normalizeProgress(raw) {
  const base = createInitialProgress();
  if (!raw || typeof raw !== 'object') return base;
  if (GRADES.includes(raw.grade)) base.grade = raw.grade;
  if (raw.stars && typeof raw.stars === 'object') {
    for (const p of PLACES) {
      const v = Number(raw.stars[p]);
      if (Number.isFinite(v)) base.stars[p] = Math.max(0, Math.min(3, Math.round(v)));
    }
  }
  if (Array.isArray(raw.stickers)) {
    base.stickers = [...new Set(raw.stickers.filter((s) => typeof s === 'string'))];
  }
  return base;
}

export function setGrade(progress, grade) {
  const next = normalizeProgress(progress);
  if (GRADES.includes(grade)) next.grade = grade;
  return next;
}

export function awardStars(progress, place, earned) {
  const next = normalizeProgress(progress);
  if (!PLACES.includes(place)) return next;
  const clamped = Math.max(0, Math.min(3, Math.round(Number(earned) || 0)));
  next.stars[place] = Math.max(next.stars[place], clamped);
  return next;
}

export function totalStars(progress) {
  const p = normalizeProgress(progress);
  return PLACES.reduce((sum, key) => sum + p.stars[key], 0);
}

export function getGradePreset(grade) {
  return GRADE_SETTINGS[GRADES.includes(grade) ? grade : 'grade1'];
}

export function nextMyDayStep(currentPlaceId) {
  const idx = MY_DAY_ORDER.findIndex((s) => s.id === currentPlaceId);
  if (idx < 0 || idx + 1 >= MY_DAY_ORDER.length) return null;
  return MY_DAY_ORDER[idx + 1];
}

export function resolveSnapMode(configSnapMode, grade) {
  if (configSnapMode && configSnapMode !== 'auto') return configSnapMode;
  return getGradePreset(grade).snapMode;
}

export function resolveQuestionsPerRound(config) {
  const n = Number(config?.round?.questionsPerRound);
  return n === 3 || n === 5 || n === 8 ? n : 5;
}

/** Trim or cycle a question list to exactly `count` items. */
export function fitQuestionCount(list, count) {
  if (!Array.isArray(list) || !list.length) return [];
  const n = Math.max(1, Math.floor(Number(count) || list.length));
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[i % list.length]);
  return out;
}
