import { describe, expect, it } from 'vitest';
import { C } from '../src/config/era1.ts';
import { act, createGame, tick } from '../src/sim/game.ts';
import { patchCols } from '../src/sim/hyp.ts';
import { M, type Ref, type State } from '../src/sim/types.ts';
import { idx } from '../src/sim/world.ts';
import { GOAL, verdictLine } from '../src/text/era1.ts';
import { goal, type Hand } from '../src/ui/goal.ts';

const H = C.HEARTH_COL;
const idle = (): Hand => ({ mode: 'idle', refs: [], carry: null, sel: -1 });

/** A player who has found black by the fire, then does only what the goal line asks. */
function guidedRun(seed: number): { s: State; keys: string[] } {
  const s = createGame(seed, false);
  const keys: string[] = [];
  const see = (h: Hand = idle()) => {
    const g = goal(s, h);
    if (keys[keys.length - 1] !== g.key) keys.push(g.key);
    return g;
  };
  see();
  for (const c of [H, H + 1, H - 1, 9]) {
    act(s, { a: 'cut', col: c });
    for (let k = 0; k < 40; k++) tick(s);
    for (let r = 0; r < 4; r++) act(s, { a: 'take', col: c, row: r });
    see();
  }
  for (let k = 0; k < (seed % 3) * 80; k++) tick(s);
  if (!s.items.some((it) => it.tag === 'black'))
    s.items.push({ id: 900, kind: 'entry', spell: 'black', lost: 0, tag: 'black', holder: -1, pinned: false, used: 0, links: 0, born: 0 });
  s.supply.bark = Math.max(s.supply.bark, 4);
  const black = s.items.find((it) => it.tag === 'black')!;
  expect(see().key).toBe('link');
  const refs: Ref[] = [];
  expect(see({ mode: 'link', refs, carry: null, sel: -1 }).key).toBe('tapFirst');
  refs.push({ k: 'item', id: black.id });
  expect(see({ mode: 'link', refs, carry: null, sel: -1 }).key).toBe('tapSecond');
  act(s, { a: 'link', refs: [refs[0], { k: 'supply', q: 'bark' }] });
  expect(see().key).toBe('tryIt');
  act(s, { a: 'test' });
  for (let n = 0; n < 12 && s.test && s.test.phase !== 'run'; n++) {
    const g = see();
    if (g.fence) act(s, { a: 'fence', col: g.beckon[0].k === 'cell' ? g.beckon[0].col : g.fence[0] });
    else if (g.lay?.length) act(s, { a: 'lay', q: g.lay[0].q, col: g.lay[0].col });
    else if (g.key === 'wait') act(s, { a: 'run' });
    for (let k = 0; k < 3; k++) tick(s);
  }
  expect(s.test?.phase, `${seed} ${keys.join(",")} bark ${s.supply.bark} laid ${JSON.stringify(s.test?.laid)}`).toBe("run");
  see();
  while (s.test?.phase === 'run') tick(s);
  see();
  act(s, { a: 'cutpatch', which: 'test' });
  act(s, { a: 'cutpatch', which: 'ctrl' });
  expect(see().key).toBe('point');
  // point at the newest black in the test patch
  const pre = new Set(s.test!.pre ?? []);
  let at: [number, number] | null = null;
  for (const x of patchCols(s.test!.test)) for (let r = 0; r < C.PATCH_ROWS; r++) if (s.g.mat[idx(x, r)] === M.TAR && !pre.has(idx(x, r) * 64 + M.TAR)) at = [x, r];
  act(s, { a: 'judge', same: false, col: at?.[0], row: at?.[1] });
  see();
  return { s, keys };
}

describe('the goal line', () => {
  it('opens on the warm ground, then asks to keep what is found', () => {
    const s = createGame(5, false);
    expect(goal(s, idle()).key).toBe('start');
    act(s, { a: 'cut', col: H });
    expect(['keep', 'takeBlack']).toContain(goal(s, idle()).key);
  });
  it('every line is lowercase, without digits or !', () => {
    for (const line of Object.values(GOAL)) {
      expect(line).toBe(line.toLowerCase());
      expect(line).not.toMatch(/[0-9!]/);
    }
  });
  it('following the guided first experiment proves make glue in nearly every seed', () => {
    let proven = 0;
    const reasons: Record<string, number> = {};
    for (let seed = 1; seed <= 60; seed++) {
      const { s } = guidedRun(seed);
      const v = s.verdict!;
      reasons[v.reason + (v.cause ? ":" + v.cause : "")] = (reasons[v.reason + (v.cause ? ":" + v.cause : "")] ?? 0) + 1;
      if (v.ok) proven++;
      const line = verdictLine(v);
      expect(line).not.toMatch(/[0-9!]/);
      if (v.ok) expect(s.items.some((it) => it.verb === 'glue' && it.truth)).toBe(true);
      else expect(s.hyp).not.toBeNull(); // try again, no penalty
    }
    expect(proven, JSON.stringify(reasons)).toBeGreaterThanOrEqual(58);
    if (process.env.SHOW) console.log(reasons);
  });
  it('after make glue, the line points at the deeper ground', () => {
    const { s } = guidedRun(4);
    if (!s.verdict!.ok) return;
    expect(goal(s, idle()).key).toBe('useGlue');
  });
});

describe('verdicts say why', () => {
  const base = { product: 'black', verb: '', other: 'bark', cause: '', why: '', text: 'black near bark' };
  it('names each reason plainly', () => {
    expect(verdictLine({ ...base, reason: 'proven', verb: 'make glue' })).toBe('it is true. bark, buried by the fire, turns black. the band can make glue now.');
    expect(verdictLine({ ...base, reason: 'confound', cause: 'heat', verb: 'make glue by fire' })).toContain('the fire was different too');
    expect(verdictLine({ ...base, reason: 'none', why: 'cold' })).toContain('warm enough');
    expect(verdictLine({ ...base, reason: 'both' })).toContain('change only one thing');
    expect(verdictLine({ ...base, reason: 'wrongCell' })).toBe('that was there before. look for what is new.');
    expect(verdictLine({ ...base, reason: 'notCause', other: 'bone', text: 'black near bone' })).toBe('black near bone. the bone made no difference.');
  });
});
