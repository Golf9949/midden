import { describe, expect, it } from 'vitest';
import { install, deepFlag } from './index.ts';
import { d } from './t.ts';
import { act, createGame, tick } from '../sim/game.ts';
import { idx } from '../sim/world.ts';
import { C } from '../config/era1.ts';
import { M } from '../sim/types.ts';
import { deserialise, serialise } from '../ui/persist.ts';
import { appear, kill, newItem } from '../sim/mind.ts';

install();
const Q = 40;
const cells = (s: ReturnType<typeof createGame>) => s.g.mat.map((m, i) => [m, i] as const).filter(([m]) => m === Q).map(([, i]) => i);

describe('h1', () => {
  it('placed, far side, deep, persists, unreachable', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = createGame(seed);
      const cs = cells(s);
      expect(cs.length).toBeGreaterThanOrEqual(5);
      expect(cs.length).toBeLessThanOrEqual(7);
      for (const i of cs) {
        expect(Math.floor(i / C.COLS)).toBeGreaterThanOrEqual(12);
        expect(i % C.COLS).toBeLessThan(C.COLS / 2);
      }
      const back = deserialise(serialise(s))!;
      expect(cells(back)).toEqual(cs);
    }
    const s = createGame(3);
    for (let k = 0; k < 3000; k++) {
      tick(s);
      if (k % 7 === 0) act(s, { a: 'cut', col: k % 6, deep: true });
    }
    expect(cells(s).length).toBeGreaterThanOrEqual(5);
  });
  it('dev flag dig returns the line', () => {
    const s = createGame(4);
    deepFlag(s);
    act(s, { a: 'cut', col: cells(s)[0] % C.COLS });
    for (let k = 0; k < 30; k++) tick(s);
    const i = cells(s)[0];
    act(s, { a: 'take', col: i % C.COLS, row: Math.floor(i / C.COLS) });
    expect(s.fx.some((e) => e.text === d('k1'))).toBe(true);
  });
});

describe('h2', () => {
  it('first death name returns whole to the next band', () => {
    const s = createGame(8);
    for (let k = 0; k < 10; k++) tick(s);
    const first = s.people[3];
    first.col = 9;
    for (const p of [first, ...s.people.filter((q) => q !== first)]) {
      kill(s, p, 'test', s.t - 100);
      s.still = 0;
    }
    expect(s.extinct).toBe(true);
    while (s.band === 0) tick(s);
    for (let k = 0; k < 4; k++) tick(s);
    act(s, { a: 'cut', col: 9 });
    for (let k = 0; k < 12; k++) tick(s);
    act(s, { a: 'take', col: 9, row: 2 });
    const got = s.items.find((x) => x.tag === 'name');
    expect(got?.spell).toBe(first.role);
  });
});

describe('h4 h5', () => {
  it('stores accounts silently', () => {
    const s = createGame(12);
    s.kept = 5;
    for (let k = 0; k < 90; k++) tick(s);
    act(s, { a: 'cut', col: 9 });
    expect((s.sealed as { f1?: number }).f1).toBe(9);
    act(s, { a: 'waste', dest: 'river', col: 16 });
    expect((s.sealed as { f2?: string }).f2).toBe('river');
    const rd = (s.sealed as { rd?: Record<string, number> }).rd!;
    expect(Object.values(rd)[0]).toBeGreaterThan(0);
  });
});

describe('h3', () => {
  it('widens at night only after dusk feeding', async () => {
    const { reachOf } = await import('../sim/game.ts');
    const s = createGame(13);
    while (s.t % C.DAY !== C.DAY - C.NIGHT - 2) tick(s);
    const h = s.fires[0];
    const base = (() => { s.t += 4; const r = reachOf(s, h); s.t -= 4; return r; })();
    h.fed = s.t;
    s.t += 4;
    expect(reachOf(s, h)).toBe(base + 2);
  });
});

describe('h6', () => {
  it('sky point, link, description', () => {
    const s = createGame(14);
    while (s.t % C.DAY < C.DAY - C.NIGHT + 2) tick(s);
    const z = s.sealed as { wc: number };
    const col = (z.wc + Math.floor(Math.floor(s.t / C.DAY) / 3)) % C.COLS;
    act(s, { a: 'sky', col });
    const w = s.items.find((x) => x.tag === 'walker');
    expect(w).toBeTruthy();
    appear(s, s.people[2]);
    const bone = s.items.find((x) => x.tag === 'cutbone')!;
    act(s, { a: 'link', refs: [{ k: 'item', id: bone.id }, { k: 'item', id: w!.id }] });
    expect((s.sealed as { w?: boolean }).w).toBe(true);
    expect(s.hyp).toBeNull();
  });
});

describe('h7b', () => {
  it('assembling in order makes a name that costs glyphs and holds nothing', () => {
    const s = createGame(16);
    const word = d('k7').replace(/ /g, '');
    const parts = [word.slice(0, 8), word.slice(8, 16), word.slice(16)];
    const ids = parts.map((sp, k) => newItem(s, 'entry', sp, 'marks', { cut: k + 1 }).id);
    for (const id of ids) act(s, { a: 'note', id });
    const p = s.items.find((x) => x.kind === 'person' && x.spell === d('k7'));
    expect(p).toBeTruthy();
    expect(p!.holder).toBe(-1);
    expect(s.items.some((x) => ids.includes(x.id))).toBe(false);
  });
});

describe('h7', () => {
  it('letters for the name are in the top rows', () => {
    const s = createGame(15);
    let found = '';
    for (let c = 0; c < C.COLS; c++) for (let r = 0; r < 3; r++) if (s.g.mat[idx(c, r)] === M.MARK) found += String.fromCharCode(s.g.ch[idx(c, r)]);
    expect(found).toContain(d('k7').replace(/ /g, '').slice(0, 6));
  });
});
