// Pure logic for the "Home" (My Routine) chapter across Grades 1, 2, and 3.
// No DOM, no Phaser, no lib.

export function shuffleCards(items, rnd = Math.random) {
  const arr = items.map((item) => ({ ...item }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rnd())) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Never start already in the exact target order.
  if (arr.length > 1 && arr.every((c, idx) => c.id === items[idx].id)) {
    arr.push(arr.shift());
  }
  return arr;
}

/**
 * Evaluate filled routine slots against expected card IDs.
 * Returns { allCorrect, results: boolean[], wrongIndices: number[] }.
 */
export function evaluateRoutineSlots(placedIds, expectedIds) {
  const results = expectedIds.map((id, idx) => placedIds[idx] === id);
  const wrongIndices = [];
  results.forEach((ok, idx) => {
    if (!ok) wrongIndices.push(idx);
  });
  return {
    allCorrect: wrongIndices.length === 0,
    results,
    wrongIndices,
  };
}

/** 3 stars for 0 mistakes, 2 stars for 1-2 mistakes, 1 star otherwise. */
export function computeHomeStars(mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m === 0) return 3;
  if (m <= 2) return 2;
  return 1;
}

/** Build 5 questions for the chosen grade. */
export function getHomeQuestions(grade) {
  if (grade === 'grade2') {
    return [
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '7:00', image: 'routine_wake' },
          { id: 'brush', label: '7:30', image: 'routine_brush' },
          { id: 'eat', label: '8:00', image: 'routine_breakfast' },
          { id: 'dress', label: '8:30', image: 'routine_dress' },
          { id: 'school', label: '9:00', image: 'routine_school' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'school', label: '3:00', image: 'routine_school' },
          { id: 'shoes', label: '3:30', image: 'routine_shoes' },
          { id: 'dinner', label: '6:00', image: 'routine_dinner' },
          { id: 'bath', label: '7:30', image: 'routine_bath' },
          { id: 'sleep', label: '8:30', image: 'routine_sleep' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '6:30', image: 'routine_wake' },
          { id: 'socks', label: '7:00', image: 'routine_socks' },
          { id: 'shoes', label: '7:30', image: 'routine_shoes' },
          { id: 'eat', label: '8:00', image: 'routine_breakfast' },
          { id: 'brush', label: '8:30', image: 'routine_brush' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'dinner', label: '5:30', image: 'routine_dinner' },
          { id: 'bath', label: '6:30', image: 'routine_bath' },
          { id: 'dress', label: '7:00', image: 'routine_dress' },
          { id: 'brush', label: '7:30', image: 'routine_brush' },
          { id: 'sleep', label: '8:00', image: 'routine_sleep' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '8:00', image: 'routine_wake' },
          { id: 'eat', label: '8:30', image: 'routine_breakfast' },
          { id: 'dress', label: '9:00', image: 'routine_dress' },
          { id: 'dinner', label: '12:30', image: 'routine_dinner' },
          { id: 'sleep', label: '9:00', image: 'routine_sleep' },
        ].map((c, i) => (i === 4 ? { ...c, label: '9:30' } : c)),
      },
    ];
  }

  if (grade === 'grade3') {
    return [
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '7:05', image: 'routine_wake' },
          { id: 'brush', label: '7:15', image: 'routine_brush' },
          { id: 'dress', label: '7:30', image: 'routine_dress' },
          { id: 'eat', label: '7:45', image: 'routine_breakfast' },
          { id: 'school', label: '8:10', image: 'routine_school' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '6:50', image: 'routine_wake' },
          { id: 'socks', label: '7:05', image: 'routine_socks' },
          { id: 'shoes', label: '7:15', image: 'routine_shoes' },
          { id: 'eat', label: '7:35', image: 'routine_breakfast' },
          { id: 'brush', label: '7:55', image: 'routine_brush' },
          { id: 'school', label: '8:20', image: 'routine_school' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'dinner', label: '6:15', image: 'routine_dinner' },
          { id: 'bath', label: '6:55', image: 'routine_bath' },
          { id: 'dress', label: '7:20', image: 'routine_dress' },
          { id: 'brush', label: '7:40', image: 'routine_brush' },
          { id: 'sleep', label: '8:05', image: 'routine_sleep' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'wake', label: '7:10', image: 'routine_wake' },
          { id: 'eat', label: '7:25', image: 'routine_breakfast' },
          { id: 'socks', label: '7:40', image: 'routine_socks' },
          { id: 'shoes', label: '7:50', image: 'routine_shoes' },
          { id: 'brush', label: '8:05', image: 'routine_brush' },
          { id: 'school', label: '8:30', image: 'routine_school' },
        ],
      },
      {
        type: 'order',
        cards: [
          { id: 'school', label: '3:15', image: 'routine_school' },
          { id: 'dinner', label: '5:45', image: 'routine_dinner' },
          { id: 'bath', label: '6:35', image: 'routine_bath' },
          { id: 'brush', label: '7:15', image: 'routine_brush' },
          { id: 'sleep', label: '7:55', image: 'routine_sleep' },
        ],
      },
    ];
  }

  // Grade 1: Morning routine, Morning/Night basket, Before/After tap, Morning/Night basket, Night routine
  return [
    {
      type: 'order',
      cards: [
        { id: 'wake', label: 'Wake', image: 'routine_wake' },
        { id: 'brush', label: 'Brush', image: 'routine_brush' },
        { id: 'eat', label: 'Breakfast', image: 'routine_breakfast' },
        { id: 'school', label: 'School', image: 'routine_school' },
      ],
    },
    {
      type: 'basket',
      card: { id: 'eat', label: 'Breakfast', image: 'routine_breakfast' },
      answer: 'sun',
    },
    {
      type: 'beforeAfter',
      question: 'BEFORE?',
      left: { id: 'socks', label: 'Socks', image: 'routine_socks' },
      right: { id: 'shoes', label: 'Shoes', image: 'routine_shoes' },
      answer: 'socks',
    },
    {
      type: 'basket',
      card: { id: 'sleep', label: 'Sleep', image: 'routine_sleep' },
      answer: 'moon',
    },
    {
      type: 'order',
      cards: [
        { id: 'dinner', label: 'Dinner', image: 'routine_dinner' },
        { id: 'bath', label: 'Bath', image: 'routine_bath' },
        { id: 'dress', label: 'Pajamas', image: 'routine_dress' },
        { id: 'sleep', label: 'Sleep', image: 'routine_sleep' },
      ],
    },
  ];
}
