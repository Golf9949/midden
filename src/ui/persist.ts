import { VERSION } from '../sim/game.ts';
import type { State } from '../sim/types.ts';

const KEY = 'midden:save';

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
// index n migrates a version n save to version n + 1
const MIGRATIONS: Migration[] = [(raw) => raw];

export function serialise(s: State): string {
  const out = { ...s, fx: [], log: s.log.slice(-400), inputs: s.inputs.slice(-5000) };
  return JSON.stringify(out);
}

export function deserialise(text: string): State | null {
  let raw = JSON.parse(text) as Record<string, unknown>;
  let v = Number(raw.v ?? 0);
  while (v < VERSION && MIGRATIONS[v]) raw = { ...MIGRATIONS[v](raw), v: ++v };
  if (v !== VERSION) return null;
  return raw as unknown as State;
}

export function save(s: State): void {
  try {
    localStorage.setItem(KEY, serialise(s));
  } catch {
    /* storage full or blocked: play on */
  }
}

export function load(): State | null {
  try {
    const text = localStorage.getItem(KEY);
    return text ? deserialise(text) : null;
  } catch {
    return null;
  }
}

export function wipe(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('midden:')) localStorage.removeItem(k);
  } catch {
    /* nothing to wipe */
  }
}
