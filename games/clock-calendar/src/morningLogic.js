// Pure rules for Morning Mayhem: no Phaser, DOM, or platform APIs.
export const ROUTINE_ORDER = Object.freeze(['wake', 'dress', 'breakfast', 'brush']);
// Routines vary by family; accept the common tooth-brushing / breakfast swaps too.
export const VALID_ROUTINES = Object.freeze([
  ROUTINE_ORDER,
  Object.freeze(['wake', 'dress', 'brush', 'breakfast']),
  Object.freeze(['wake', 'brush', 'dress', 'breakfast']),
]);
export const DAY_PARTS = Object.freeze(['morning', 'afternoon', 'evening', 'night']);

export function shuffleRoutine(rnd = Math.random) {
  const items = [...ROUTINE_ORDER];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rnd())) * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  // Keep the initial tray scrambled even when a random permutation is a valid routine.
  if (isRoutineComplete(items)) items.push(items.shift());
  return items;
}

export function isRoutineComplete(slots) {
  return Array.isArray(slots) && slots.length === ROUTINE_ORDER.length &&
    VALID_ROUTINES.some((routine) => routine.every((item, index) => slots[index] === item));
}

export function filledRoutineSlots(slots) {
  return Array.isArray(slots) ? slots.filter(Boolean).length : 0;
}

export function clampSkyLevel(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

export function dayPart(value) {
  const p = clampSkyLevel(value);
  return DAY_PARTS[Math.min(3, Math.floor(p * 4))];
}

export function skyLevelFromX(x, left = 120, right = 600) {
  if (right <= left) return 0;
  return clampSkyLevel((x - left) / (right - left));
}
