import { describe, expect, it } from 'vitest';
import { createGame, tick, act } from '../src/sim/game.ts';
import { M } from '../src/sim/types.ts';
import { idx, RIVER_COL } from '../src/sim/world.ts';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as unknown as Storage;

describe('saves never go backwards', () => {
  it('a tab that is behind cannot overwrite a newer save', async () => {
    const { save, load } = await import('../src/ui/persist.ts');
    const a = createGame(1);
    const stale = createGame(1);
    for (let k = 0; k < 50; k++) tick(a);
    expect(save(a)).toBe(true);
    for (let k = 0; k < 10; k++) tick(stale);
    expect(save(stale)).toBe(false);
    expect(load()!.n).toBe(a.n);
  });
  it('an unreadable save is kept aside, not lost', async () => {
    const { load } = await import('../src/ui/persist.ts');
    store.set('midden:save', '{not json');
    expect(load()).toBeNull();
    expect([...store.keys()].some((k) => k.startsWith('midden:unreadable:'))).toBe(true);
  });
});

describe('the river gives back', () => {
  it('waste thrown in the river washes up on the bank at the next rain', () => {
    const s = createGame(31);
    s.kept = 5;
    for (let k = 0; k < C_MEAL(); k++) tick(s);
    expect(s.pile).not.toBeNull();
    act(s, { a: 'waste', dest: 'river', col: RIVER_COL });
    expect(s.drift.length).toBeGreaterThan(0);
    while (s.drift.length && s.t < 3000) tick(s);
    expect(s.drift.length).toBe(0);
    expect([0, 1, 2, 3].some((r) => s.g.mat[idx(RIVER_COL - 1, r)] === M.ROT)).toBe(true);
  });
});
function C_MEAL(): number {
  return 81;
}

describe('save migration', () => {
  it('a version one save loads as version two', async () => {
    const { deserialise, serialise } = await import('../src/ui/persist.ts');
    const { createGame, VERSION } = await import('../src/sim/game.ts');
    const s = createGame(3);
    const raw = JSON.parse(serialise(s));
    delete raw.judged;
    delete raw.verdict;
    raw.v = 1;
    const back = deserialise(JSON.stringify(raw))!;
    expect(back.v).toBe(VERSION);
    expect(back.judged).toBe(0);
    expect(back.verdict).toBeNull();
  });
});
