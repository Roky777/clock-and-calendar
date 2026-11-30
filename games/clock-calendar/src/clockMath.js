// Pure clock & timing math — no DOM, no Phaser, no lib. Unit-tested in tests/.
// Time is kept as "dial minutes": 0..719 on a 12-hour face (0 = 12:00).

export const DIAL = 720;
const TAU = Math.PI * 2;

export const SNAP_STEPS = { hour: 60, half: 30, quarter: 15, five: 5, minute: 1 };

export function wrapDial(m) {
  return ((m % DIAL) + DIAL) % DIAL;
}

/** Hand angles in radians, clockwise from 12 o'clock. Hour hand moves gradually. */
export function handAngles(totalMinutes) {
  const m = wrapDial(totalMinutes);
  return {
    minute: ((m % 60) / 60) * TAU,
    hour: (m / DIAL) * TAU,
  };
}

/** Angle of a point (dx, dy) relative to the clock centre, clockwise from 12, in [0, 2π). */
export function pointerAngle(dx, dy) {
  const a = Math.atan2(dx, -dy);
  return a < 0 ? a + TAU : a;
}

/** Smallest signed difference b - a, in (-π, π]. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/**
 * Advance time by dragging a hand from angle `from` to angle `to`.
 * Minute hand: one full turn = 60 min. Hour hand: one full turn = 720 min.
 */
export function dragTime(totalMinutes, hand, from, to) {
  const perTurn = hand === 'hour' ? DIAL : 60;
  return wrapDial(totalMinutes + (angleDelta(from, to) / TAU) * perTurn);
}

export function snapTime(totalMinutes, mode = 'five') {
  const step = SNAP_STEPS[mode] || 5;
  return wrapDial(Math.round(totalMinutes / step) * step);
}

/** { h: 1..12, m: 0..59 } */
export function toHM(totalMinutes) {
  const t = Math.round(wrapDial(totalMinutes)) % DIAL;
  const h = Math.floor(t / 60);
  return { h: h === 0 ? 12 : h, m: t % 60 };
}

export function formatDigital(totalMinutes) {
  const { h, m } = toHM(totalMinutes);
  return `${h}:${String(m).padStart(2, '0')}`;
}

/** Parse "3:30" / "12:05" into dial minutes. */
export function parseTime(str) {
  const [h, m] = String(str).split(':').map(Number);
  return wrapDial((h % 12) * 60 + (m || 0));
}

/** Signed shortest difference set - target on the 12-hour dial, in (-360, 360]. */
export function dialDiff(target, set) {
  let d = wrapDial(set - target);
  if (d > DIAL / 2) d -= DIAL;
  return d;
}

/**
 * Bake result for the oven clock. Earlier than target = under-baked (small),
 * later = over-baked (giant). Returns a kind and a visual scale for the cupcake.
 */
/** Retry grace: exact on the first try, then +5 minutes per miss, capped at 15. */
export function retryTolerance(failedAttempts) {
  return Math.min(15, Math.max(0, Math.floor(Number(failedAttempts) || 0)) * 5);
}

export function bakeOutcome(target, set, tolerance = 0) {
  const diff = dialDiff(target, set);
  if (Math.abs(diff) <= Math.max(0, tolerance)) return { kind: 'perfect', diff, scale: 1 };
  const mag = Math.min(Math.abs(diff), 180) / 180; // 0..1
  if (diff < 0) return { kind: 'tiny', diff, scale: 0.55 - 0.3 * mag };
  return { kind: 'giant', diff, scale: 1.45 + 0.9 * mag };
}

/** Pick the next target from a list, avoiding an immediate repeat. rnd: () => [0,1). */
export function nextTarget(list, prev, rnd = Math.random) {
  if (!list.length) return parseTime('3:00');
  const pool = list.length > 1 ? list.filter((t) => parseTime(t) !== prev) : list;
  return parseTime(pool[Math.floor(rnd() * pool.length) % pool.length]);
}
