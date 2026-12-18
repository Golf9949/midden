import { VERSION } from '../sim/game.ts';
import type { State } from '../sim/types.ts';

const KEY = 'midden:save';

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
// index n migrates a version n save to version n + 1
const MIGRATIONS: Migration[] = [
  (raw) => raw,
  // v2: tests remember how many were judged and what the last one showed
  (raw) => ({ ...raw, judged: raw.judged ?? 0, verdict: null }),
];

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

const STEP = 'midden:step';

/** The step count of the newest save, from any tab. */
export function storedStep(): number {
  try {
    return Number(localStorage.getItem(STEP) ?? -1);
  } catch {
    return -1;
  }
}

/** Save, unless another tab (or an older copy of this page) is behind the newest save: that would be an undo. */
export function save(s: State): boolean {
  try {
    if (storedStep() > s.n) return false;
    localStorage.setItem(KEY, serialise(s));
    localStorage.setItem(STEP, String(s.n));
    return true;
  } catch {
    return true; // storage full or blocked: play on
  }
}

export function load(): State | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    return text ? deserialise(text) ?? keepAside(text) : null;
  } catch {
    if (text) keepAside(text);
    return null;
  }
}

// a save that cannot be read is kept, never overwritten
function keepAside(text: string): null {
  try {
    localStorage.setItem(`midden:unreadable:${Date.now().toString(36)}`, text);
  } catch {
    /* nothing more to do */
  }
  return null;
}

export function wipe(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('midden:')) localStorage.removeItem(k);
  } catch {
    /* nothing to wipe */
  }
}
