// mulberry32. The state lives inside the game state so runs replay exactly.
export function next(s: { rng: number }): number {
  let a = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}
export function int(s: { rng: number }, n: number): number {
  return Math.floor(next(s) * n);
}
export function chance(s: { rng: number }, p: number): boolean {
  return next(s) < p;
}
export function pick<T>(s: { rng: number }, xs: readonly T[]): T {
  return xs[int(s, xs.length)];
}
// A second stream for the director, so switching it off does not shift the world's dice.
export function dnext(s: { drng: number }): number {
  const box = { rng: s.drng };
  const v = next(box);
  s.drng = box.rng;
  return v;
}
