// Pure adaptive difficulty & 2-strike gentle reveal helpers — no DOM, no Phaser.

export function createAdaptiveState() {
  return { difficultyOffset: 0 }; // -1 = easier, 0 = normal, 1 = harder
}

export function normalizeAdaptive(raw) {
  const d = Number(raw?.difficultyOffset);
  if (d <= -1) return { difficultyOffset: -1 };
  if (d >= 1) return { difficultyOffset: 1 };
  return { difficultyOffset: 0 };
}

/**
 * Update adaptive difficulty after a round:
 * - 2+ mistakes -> easier (-1)
 * - 0 mistakes -> a little harder (+1)
 * - 1 mistake -> normal (0)
 */
export function recordRoundMistakes(adaptive, mistakes) {
  const m = Math.max(0, Math.floor(Number(mistakes) || 0));
  if (m >= 2) return { difficultyOffset: -1 };
  if (m === 0) return { difficultyOffset: 1 };
  return { difficultyOffset: 0 };
}

/** True when the player has made 2 wrong tries on the current question. */
export function shouldRevealAnswer(questionMistakes) {
  return (Number(questionMistakes) || 0) >= 2;
}

/** Filter choices down to 2 (correct + 1 distractor) when adaptive mode is easier (-1). */
export function adaptChoices(choices, answer, difficultyOffset) {
  if (!Array.isArray(choices) || choices.length <= 2 || difficultyOffset > -1) {
    return choices;
  }
  const distractor = choices.find((c) => c !== answer);
  const pair = distractor !== undefined ? [answer, distractor] : choices.slice(0, 2);
  // Preserve original relative order so the answer isn't always first.
  return choices.filter((c) => pair.includes(c));
}
