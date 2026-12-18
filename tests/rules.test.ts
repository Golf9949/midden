import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { install } from '../src/sealed/index.ts';
import { act, createGame, tick } from '../src/sim/game.ts';
import { directorStep } from '../src/director/director.ts';
import { STRATEGIES } from '../src/bot/strategies.ts';
import { runOne } from '../src/bot/run.ts';
import * as TEXT from '../src/text/era1.ts';
import { M } from '../src/sim/types.ts';
import { idx } from '../src/sim/world.ts';
import { C } from '../src/config/era1.ts';
import { serialise, deserialise } from '../src/ui/persist.ts';

install();

function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => strings(y, out));
  else if (x && typeof x === 'object') Object.values(x).forEach((y) => strings(y, out));
  return out;
}
const ALL = [...strings(TEXT), ...TEXT.ROLES.map((r) => TEXT.deathLine(r, 0)), ...TEXT.ROLES.map((r) => TEXT.deathLine(r, 1))];
const BANNED = ['ancient', 'mysterious', 'suddenly', 'you feel', 'it seems', 'a sense of', 'journey', 'echoes', 'whispers'];

describe('text rules', () => {
  it('has no exclamation marks', () => {
    for (const s of ALL) expect(s, s).not.toContain('!');
  });
  it('has no digits', () => {
    for (const s of ALL) expect(/[0-9]|\p{Nd}/u.test(s), s).toBe(false);
  });
  it('has no banned words', () => {
    for (const s of ALL) for (const w of BANNED) expect(s.toLowerCase(), s).not.toContain(w);
  });
  it('is lowercase', () => {
    for (const s of ALL) expect(s, s).toBe(s.toLowerCase());
  });
  it('has a death line for every role', () => {
    for (const r of [...TEXT.ROLES, ...TEXT.ROLES_LATER]) expect(TEXT.deathLine(r, 0)).not.toContain(r + ' is in the ground now. so is what they held.');
  });
  it('keeps every player-facing string in text/ (no lowercase sentences in ui or sim)', () => {
    for (const dir of ['src/ui', 'src/sim']) {
      for (const f of readdirSync(dir)) {
        const src = readFileSync(`${dir}/${f}`, 'utf8');
        const lits = src.match(/'[a-z][a-z ,.]{12,}\.'/g) ?? [];
        expect(lits, f).toEqual([]);
      }
    }
  });
});

describe('determinism and replay', () => {
  it('same seed and inputs give the same run', () => {
    const play = () => {
      const s = createGame(7);
      const bot = STRATEGIES.careful(7);
      for (let k = 0; k < 1500; k++) {
        directorStep(s);
        tick(s);
        if (s.t % 2 === 0) {
          const a = bot.decide(s);
          if (a) act(s, a);
        }
        s.fx.length = 0;
      }
      return s;
    };
    const a = play(), b = play();
    expect(serialise(a)).toEqual(serialise(b));
  });
  it('replays recorded inputs to the same state', () => {
    const s = createGame(11);
    const bot = STRATEGIES.careful(11);
    for (let k = 0; k < 1200; k++) {
      directorStep(s);
      tick(s);
      if (s.t % 2 === 0) {
        const a = bot.decide(s);
        if (a) act(s, a);
      }
    }
    const r = createGame(11);
    let i = 0;
    const inputs = s.inputs;
    for (let k = 0; k < 1200; k++) {
      directorStep(r);
      tick(r);
      while (i < inputs.length && inputs[i][0] === r.n) act(r, inputs[i++][1]);
    }
    expect(r.g.mat).toEqual(s.g.mat);
    expect(r.items.map((x) => x.spell)).toEqual(s.items.map((x) => x.spell));
  });
  it('round-trips through the save format', () => {
    const s = createGame(5);
    for (let k = 0; k < 300; k++) tick(s);
    const back = deserialise(serialise(s))!;
    expect(back.g.mat).toEqual(s.g.mat);
    expect(back.g.sT).toEqual(s.g.sT);
    expect(back.seed).toBe(5);
    tick(back);
  });
});

describe('the player notices first', () => {
  it('nothing enters memory without a player action, except people who act and the bone they carry', () => {
    const s = createGame(3);
    for (let k = 0; k < 2400; k++) tick(s);
    expect(s.items.filter((it) => it.kind !== 'person')).toEqual([]);
  });
  it('the opening shows nothing but warmth', () => {
    const s = createGame(3);
    expect(s.g.sT.every((x) => x < 0)).toBe(true);
    expect(s.g.heat[idx(C.HEARTH_COL, 0)]).toBeGreaterThanOrEqual(2);
  });
});

describe('danger is visible before it kills', () => {
  it('every death has at least 30 s of warning, across strategies', () => {
    for (const st of Object.keys(STRATEGIES))
      for (let seed = 1; seed <= 25; seed++) {
        const r = runOne(st, seed, true);
        expect(r.warnFail, `${st} ${seed}`).toBe(0);
      }
  });
});

describe('the slice can end', () => {
  it('a sow test can pass: seeds survive in a pit, wet holds, control differs', () => {
    const s = createGame(21);
    s.items.push({ id: 900, kind: 'entry', spell: 'green', lost: 0, tag: 'green', holder: -1, pinned: false, used: 0, links: 0, born: 0 });
    s.supply.food = 10;
    act(s, { a: 'link', refs: [{ k: 'item', id: 900 }, { k: 'supply', q: 'food' }] });
    expect(s.hyp?.key).toBe('sow');
    act(s, { a: 'test' });
    act(s, { a: 'fence', col: 10 });
    act(s, { a: 'fence', col: 3 });
    for (let k = 0; k < 3; k++) act(s, { a: 'arrange', what: 'scraps' });
    act(s, { a: 'arrange', what: 'water' });
    act(s, { a: 'arrange', what: 'cover' });
    act(s, { a: 'run' });
    while (s.test?.phase === 'run') tick(s);
    act(s, { a: 'cutpatch', which: 'test' });
    act(s, { a: 'cutpatch', which: 'ctrl' });
    let at: [number, number] | null = null;
    for (const c of [9, 10, 11]) for (let r = 0; r < C.PATCH_ROWS; r++) if (s.g.mat[idx(c, r)] === M.SPROUT) at = [c, r];
    expect(at).not.toBeNull();
    act(s, { a: 'judge', same: false, col: at![0], row: at![1] });
    const sow = s.items.find((x) => x.verb === 'sow');
    expect(sow?.truth).toBe(true);
    expect(s.ended).toBe(-1); // the slice ends on food grown on purpose, not on the word
    act(s, { a: 'use', id: sow!.id, col: 14 });
    for (let k = 0; k < C.SOW_GROW + 30; k++) tick(s);
    act(s, { a: 'cut', col: 14 });
    for (let k = 0; k < 14; k++) tick(s);
    for (let r = 0; r <= 3 && s.ended < 0; r++) act(s, { a: 'take', col: 14, row: r });
    expect(s.ended).toBeGreaterThan(0);
  });
  it('extinction brings a new band to the same ground', () => {
    const s = createGame(9);
    for (const p of s.people) {
      p.alive = false;
    }
    s.extinct = true;
    const ground = [...s.g.mat];
    while (s.t % C.DAY !== 0 || s.t === 0) tick(s);
    expect(s.band).toBe(1);
    expect(s.people.every((p) => p.alive)).toBe(true);
    expect(s.people[0].role).toBe(TEXT.ROLES_LATER[0]);
    expect(s.g.mat.length).toBe(ground.length);
  });
  it('careful finishes in most seeds within thirty minutes', () => {
    let ended = 0;
    for (let seed = 100; seed < 140; seed++) if (runOne('careful', seed, true).end > 0) ended++;
    expect(ended).toBeGreaterThanOrEqual(36);
  });
});

describe('teaching never spells something ugly', () => {
  it('mutations avoid banned substrings', async () => {
    const { randomLetterMutation, clean } = await import('../src/sim/mind.ts');
    const s = createGame(1);
    for (let k = 0; k < 3000; k++) {
      const out = randomLetterMutation(s, 'keep the count', k % 2 ? 1 : -1);
      expect(clean(out), out).toBe(true);
    }
  });
});
