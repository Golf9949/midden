import { C, type QtyKey } from '../config/era1.ts';
import { act, hearth, isNight } from '../sim/game.ts';
import { patchCols, usable } from '../sim/hyp.ts';
import { visible } from '../sim/mind.ts';
import { int } from '../sim/rng.ts';
import { M, type Action, type Item, type Ref, type State } from '../sim/types.ts';
import { cutRows, idx, RIVER_COL } from '../sim/world.ts';

// Bots act through act() only, at a human pace. They may read what a player could see.

export interface Bot {
  name: string;
  decide(s: State): Action | null;
}

const H = C.HEARTH_COL;
const rnd = (b: { rng: number }, n: number) => int(b, n);

const ITEM = (s: State, tag: string) => s.items.find((it) => it.tag === tag && it.kind !== 'verb');
const VERB = (s: State, key: string) => s.items.find((it) => it.kind === 'verb' && it.verb === key);

function takeable(s: State, want: (m: number) => boolean, leaveHot = false): Action | null {
  const c = s.cut;
  if (!c) return null;
  const rows = cutRows(s);
  for (let r = 0; r <= rows; r++) {
    const m = s.g.mat[idx(c.col, r)];
    if (leaveHot && m === M.BARK && s.g.heat[idx(c.col, r)] >= 2) continue;
    if (want(m)) return { a: 'take', col: c.col, row: r };
  }
  return null;
}
const USEFUL = (m: number) =>
  m === M.MARK || m === M.TAR || m === M.CHAR || m === M.SPROUT || m === M.FALLEN || m === M.ROOT || m === M.BARK || m === M.FLINT;
const NEW_ONLY = (s: State) => (m: number) =>
  (m === M.TAR && !ITEM(s, 'black')) || (m === M.CHAR && !ITEM(s, 'coldwood')) || (m === M.SPROUT && !ITEM(s, 'green')) ||
  m === M.MARK || m === M.FALLEN || m === M.ROOT || m === M.BARK || m === M.FLINT;

function nightOk(s: State, col: number): boolean {
  return !isNight(s) || s.fires.some((f) => f.lit && Math.abs(f.col - col) <= C.NIGHT_CUT_REACH);
}

// ---------- random

export function randomBot(seed: number): Bot {
  const b = { rng: seed ^ 0xabc };
  return {
    name: 'random',
    decide(s) {
      if (rnd(b, 2)) return null;
      const items = s.items;
      const anyItem = () => (items.length ? items[rnd(b, items.length)].id : 0);
      const col = rnd(b, C.COLS);
      const refs = (): Ref => {
        const k = rnd(b, 4);
        if (k === 0 && items.length) return { k: 'item', id: anyItem() };
        if (k === 1) return { k: 'supply', q: (['food', 'bark', 'flint'] as const)[rnd(b, 3)] };
        if (k === 2) return { k: 'cell', col, row: rnd(b, 4) };
        return { k: 'sky' };
      };
      const opts: (() => Action)[] = [
        () => ({ a: 'cut', col }),
        () => ({ a: 'cut', col }),
        () => ({ a: 'take', col: s.cut?.col ?? col, row: rnd(b, 4) }),
        () => ({ a: 'take', col: s.cut?.col ?? col, row: rnd(b, 4) }),
        () => ({ a: 'waste', dest: (['pit', 'bury', 'fire', 'river'] as const)[rnd(b, 4)], col }),
        () => ({ a: 'sky', col }),
        () => ({ a: 'air', col }),
        () => ({ a: 'qty', q: (['food', 'bark', 'flint', 'band'] as QtyKey[])[rnd(b, 4)] }),
        () => ({ a: 'note', id: anyItem() }),
        () => ({ a: 'link', refs: [refs(), refs()] }),
        () => ({ a: (['adopt', 'test', 'drop'] as const)[rnd(b, 3)] }),
        () => ({ a: 'fence', col }),
        () => ({ a: 'arrange', what: (['bark', 'scraps', 'water', 'cover'] as const)[rnd(b, 4)] }),
        () => ({ a: 'run' }),
        () => ({ a: 'cutpatch', which: rnd(b, 2) ? 'test' : 'ctrl' }),
        () => ({ a: 'judge', same: !!rnd(b, 2), col, row: rnd(b, 4) }),
        () => ({ a: 'use', id: anyItem(), col }),
        () => ({ a: 'pin', id: anyItem() }),
        () => ({ a: 'teach', id: anyItem(), person: rnd(b, 12) }),
        () => ({ a: 'relight' }),
      ];
      return opts[rnd(b, opts.length)]();
    },
  };
}

// ---------- careless: cuts a lot, takes things, ignores waste, never tests

export function carelessBot(seed: number): Bot {
  const b = { rng: seed ^ 0xdef };
  return {
    name: 'careless',
    decide(s) {
      const t = takeable(s, USEFUL);
      if (t && rnd(b, 3)) return t;
      if (s.cut && s.t - s.cut.opened < C.CUT_TIME + 2) return null;
      return { a: 'cut', col: rnd(b, RIVER_COL) };
    },
  };
}

// ---------- careful: the intended clean play

interface Plan {
  explore: number[];
  pit: number;
  tried: Set<string>;
  qtyBand: boolean;
  think: number;
}

function survival(s: State, p: Plan, pitFar: boolean): Action | null {
  if (s.pile) {
    if (s.pile.dusk || isNight(s)) return { a: 'waste', dest: 'fire', col: H };
    const pits = [14, 12, 15, 13];
    p.pit = pits[Math.floor(s.t / C.DAY) % pits.length];
    return { a: 'waste', dest: 'pit', col: pitFar ? p.pit : H + 3 };
  }
  const h = hearth(s);
  if (!h.lit && h.seen && s.supply.flint > 0 && s.supply.bark > 0 && !s.people.some((q) => q.task?.kind === 'relight')) return { a: 'relight' };
  return null;
}

function pickCut(s: State, p: Plan, b: { rng: number }): number {
  // roots or bark seen near the surface, not too recently cut
  const want = s.supply.food < 9 ? M.ROOT : s.supply.bark < 6 ? M.BARK : -1;
  if (want >= 0) {
    const cands: number[] = [];
    for (let c = 0; c < RIVER_COL; c++) {
      if (!nightOk(s, c) || s.cut?.col === c) continue;
      for (let r = 0; r < C.CUT_DEPTH; r++) if (s.g.sMat[idx(c, r)] === want && s.g.mat[idx(c, r)] === want) cands.push(c);
    }
    if (cands.length) return cands[rnd(b, cands.length)];
  }
  for (let k = 0; k < p.explore.length; k++) {
    const c = p.explore.shift()!;
    p.explore.push(c);
    if (nightOk(s, c) && s.cut?.col !== c) return c;
  }
  return H + 1;
}

function testFlow(s: State, b: { rng: number }): Action | null {
  const t = s.test;
  if (!t) return null;
  const key = t.hyp.key;
  if (t.phase === 'fence') {
    if (t.test < 0) return { a: 'fence', col: key === 'sow' ? 10 : H + 1 };
    return { a: 'fence', col: key === 'sow' ? 2 : 12 };
  }
  if (t.phase === 'arrange') {
    // a planned experiment: everything the same in both patches except the thing believed
    const tt = t as unknown as { plan?: Action[] };
    if (!tt.plan) {
      const tc = [t.test - 1, t.test, t.test + 1], cc = [t.ctrl - 1, t.ctrl, t.ctrl + 1];
      const plan: Action[] = [];
      if (key === 'sow') {
        for (const c of tc) plan.push({ a: 'lay', q: 'food', col: c });
        for (const c of [...tc, ...cc]) plan.push({ a: 'water', col: c });
        for (const c of [...tc, ...cc]) plan.push({ a: 'lay', q: 'soil', col: c });
      } else {
        for (const c of tc) plan.push({ a: 'lay', q: 'bark', col: c });
        const covers = key === 'carry' ? 2 : 1;
        for (let k = 0; k < covers; k++) for (const c of [...tc, ...cc]) plan.push({ a: 'lay', q: 'soil', col: c });
      }
      plan.push({ a: 'run' });
      tt.plan = plan;
    }
    const busy = s.people.every((q) => !q.alive || q.task);
    if (busy) return null;
    return tt.plan.shift() ?? { a: 'run' };
  }
  if (t.phase === 'cut') return { a: 'cutpatch', which: t.cutT ? 'ctrl' : 'test' };
  if (t.phase === 'judge') {
    const eff = key === 'glue' ? M.TAR : key === 'carry' ? M.CHAR : key === 'sow' ? M.SPROUT : -1;
    const pre = new Set(t.pre ?? []);
    for (const c of patchCols(t.test))
      for (let r = 0; r < C.PATCH_ROWS; r++) if (s.g.sMat[idx(c, r)] === eff && !pre.has(idx(c, r) * 64 + eff)) {
        let inCtrl = false;
        for (const x of patchCols(t.ctrl)) for (let rr = 0; rr < C.PATCH_ROWS; rr++) if (s.g.sMat[idx(x, rr)] === eff && !pre.has(idx(x, rr) * 64 + eff)) inCtrl = true;
        return inCtrl ? { a: 'judge', same: true } : { a: 'judge', same: false, col: c, row: r };
      }
    void b;
    return { a: 'judge', same: true };
  }
  return null;
}

function linkFor(s: State, p: Plan, linker: boolean): Action | null {
  const bone = ITEM(s, 'cutbone'), night = ITEM(s, 'night');
  if (bone && night && !VERB(s, 'count')) return { a: 'link', refs: [{ k: 'item', id: bone.id }, { k: 'item', id: night.id }] };
  const count = VERB(s, 'count');
  if (count) {
    const band = ITEM(s, 'qty:band');
    if (!band && !p.qtyBand) {
      p.qtyBand = true;
      return { a: 'qty', q: 'band' };
    }
    if (band && !s.tallied.band) return { a: 'link', refs: [{ k: 'item', id: count.id }, { k: 'item', id: band.id }] };
    if (band && s.tallied.band && !VERB(s, 'hands') && !p.tried.has('hands')) {
      p.tried.add('hands');
      return { a: 'link', refs: [{ k: 'item', id: count.id }, { k: 'item', id: band.id }] };
    }
  }
  if (linker) return null;
  // a person needs time to wonder about a thing before trying it
  const ripe = (it: Item | undefined) => !!it && s.t - it.born >= p.think;
  const black = ripe(ITEM(s, 'black')) ? ITEM(s, 'black') : undefined;
  const tries = (k: string) => [...p.tried].filter((x) => x.startsWith(k)).length;
  if (black && !s.items.some((it) => it.verb === 'glue' && it.truth) && tries('glue') < 3 && s.supply.bark >= 4 && !isNight(s)) {
    p.tried.add('glue' + s.t);
    return { a: 'link', refs: [{ k: 'item', id: black.id }, { k: 'supply', q: 'bark' }] };
  }
  const cw = ripe(ITEM(s, 'coldwood')) ? ITEM(s, 'coldwood') : undefined;
  if (cw && !s.items.some((it) => it.verb === 'carry' && it.truth) && tries('carry') < 3 && s.supply.bark >= 4 && hearth(s).lit) {
    p.tried.add('carry' + s.t);
    return { a: 'link', refs: [{ k: 'item', id: cw.id }, { k: 'fire', col: H }] };
  }
  const green = ripe(ITEM(s, 'green')) ? ITEM(s, 'green') : undefined;
  if (green && tries('sow') < 4 && s.supply.food >= 3 + C.MEAL_FOOD) {
    p.tried.add('sow' + s.t);
    return { a: 'link', refs: [{ k: 'item', id: green.id }, { k: 'supply', q: 'food' }] };
  }
  return null;
}

export function carefulBot(seed: number): Bot {
  const b = { rng: seed ^ 0x123 };
  const p: Plan = {
    explore: [H, 9, 3, H + 1, H - 1, 11, 1, H + 2, 13, 7, 15, 8, 0, 12, 10, 14, 2, 4, 6, 16],
    pit: 14,
    tried: new Set(),
    qtyBand: false,
    think: 90 + rnd(b, 90),
  };
  return {
    name: 'careful',
    decide(s) {
      if (rnd(b, 3) === 0) return null; // human pace
      const tf = testFlow(s, b);
      if (tf) return tf;
      if (s.hyp) return { a: s.hyp.key ? 'test' : 'drop' };
      const sv = survival(s, p, true);
      if (sv) return sv;
      const t = takeable(s, NEW_ONLY(s), true);
      if (t) return t;
      if (isNight(s) && !ITEM(s, 'night')) return { a: 'sky', col: rnd(b, C.COLS) };
      const l = linkFor(s, p, false);
      if (l) return l;
      // sow on purpose, then dig where it was sown
      const sowV = s.items.find((it) => it.verb === 'sow' && it.truth && usable(it));
      const sown = s.log.find((e) => e.k === 'sow');
      if (sowV && !sown && s.supply.food > 1) return { a: 'use', id: sowV.id, col: 2 };
      if (sown && s.t - sown.t > C.SOW_GROW + 4 && s.cut?.col !== Number(sown.col)) return { a: 'cut', col: Number(sown.col) };
      if (sown && s.cut?.col === Number(sown.col)) {
        const t2 = takeable(s, (m) => m === M.ROOT);
        if (t2) return t2;
      }
      // teach verbs so they outlive their holders
      for (const it of s.items) {
        if (it.kind !== 'verb' || !it.truth || it.writing !== undefined) continue;
        const copies = s.items.filter((x) => x.verb === it.verb).length;
        if (copies >= 2) continue;
        const free = s.people.find((q) => q.alive && q.appeared && !q.task && q.id !== it.holder && s.items.filter((x) => x.holder === q.id && x.kind !== 'person').length < 2);
        if (free) return { a: 'teach', id: it.id, person: free.id };
      }
      // look in the old pit for green after a few days
      const day = Math.floor(s.t / C.DAY);
      const glueV = s.items.find((it) => it.verb === 'glue' && it.truth && usable(it));
      const pits = [14, 12, 15, 13];
      const old = pits[(day + 3 + (Math.floor(s.t / 60) % 2)) % pits.length];
      if (!ITEM(s, 'green') && day >= 1 && s.t % 60 < 4 && nightOk(s, old) && s.cut?.col !== old) {
        const col = old;
        return glueV ? { a: 'use', id: glueV.id, col } : { a: 'cut', col };
      }
      for (const tag of ['green', 'coldwood', 'black']) {
        const it = ITEM(s, tag);
        if (it && !it.pinned && s.pinsLeft > 0) return { a: 'pin', id: it.id };
      }
      // look for cold wood beside the hearth with deep cuts
      const glue = s.items.find((it) => it.verb === 'glue' && it.truth && usable(it));
      if (glue && !ITEM(s, 'coldwood') && s.t % 40 < 4) return { a: 'use', id: glue.id, col: s.cut?.col === H + 1 ? H - 1 : H + 1 };
      if (s.cut && s.t - s.cut.opened < C.CUT_TIME + 4) return null;
      return { a: 'cut', col: pickCut(s, p, b) };
    },
  };
}

// ---------- greedy linker: links every new entry with everything, adopts without testing

export function greedyBot(seed: number): Bot {
  const b = { rng: seed ^ 0x777 };
  const p: Plan = { explore: [H + 2, H + 1, H - 2, H - 1, 9, 3, 11, 1, 13, 7, 15, 8, 0, 12, 10, 14], pit: 13, tried: new Set(), qtyBand: false, think: 0 };
  const linked = new Set<string>();
  return {
    name: 'greedy-linker',
    decide(s) {
      if (rnd(b, 3) === 0) return null;
      if (s.hyp) return { a: 'adopt' };
      const sv = survival(s, p, false);
      if (sv) return sv;
      const t = takeable(s, NEW_ONLY(s));
      if (t) return t;
      if (isNight(s) && !ITEM(s, 'night')) return { a: 'sky', col: 3 };
      const l = linkFor(s, p, true);
      if (l) return l;
      const ents = s.items.filter((it: Item) => it.kind === 'entry');
      for (const a of ents)
        for (const c of ents) {
          if (a.id >= c.id) continue;
          const k = `${a.id}:${c.id}`;
          if (linked.has(k)) continue;
          linked.add(k);
          return { a: 'link', refs: [{ k: 'item', id: a.id }, { k: 'item', id: c.id }] };
        }
      if (s.cut && s.t - s.cut.opened < C.CUT_TIME + 4) return null;
      return { a: 'cut', col: pickCut(s, p, b) };
    },
  };
}

// ---------- naive: sees only what a player sees, links at random, judges by visible difference

const STRANGE: number[] = [M.MARK, M.TAR, M.CHAR, M.SPROUT, M.FALLEN];
export function naiveBot(seed: number): Bot {
  const b = { rng: seed ^ 0x5151 };
  const stage = { laid: 0, cuts: 0 };
  return {
    name: 'naive',
    decide(s) {
      if (rnd(b, 2) === 0) return null; // slower than the others
      const t = s.test;
      if (t) {
        if (t.phase === 'fence') return { a: 'fence', col: 1 + rnd(b, 14) };
        if (t.phase === 'arrange') {
          const k = rnd(b, 6);
          const cols = [t.test - 1, t.test, t.test + 1];
          if (k < 2 && stage.laid < 4) {
            stage.laid++;
            return { a: 'lay', q: rnd(b, 2) ? 'bark' : 'food', col: cols[rnd(b, 3)] };
          }
          if (k === 2 && stage.cuts < 2) {
            stage.cuts++;
            return { a: 'cut', col: t.test + (rnd(b, 2) ? 2 : -2) };
          }
          if (k === 3) return { a: 'water', col: cols[rnd(b, 3)] };
          stage.laid = 0;
          stage.cuts = 0;
          return { a: 'run' };
        }
        if (t.phase === 'cut') return { a: 'cutpatch', which: t.cutT ? 'ctrl' : 'test' };
        if (t.phase === 'judge') {
          const strange = (c: number) => {
            const out: [number, number, number][] = [];
            for (const x of [c - 1, c, c + 1]) for (let r = 0; r < C.PATCH_ROWS; r++) {
              const m = s.g.sMat[idx(x, r)];
              if (STRANGE.includes(m)) out.push([x, r, m]);
            }
            return out;
          };
          const inT = strange(t.test), inC = strange(t.ctrl).map((x) => x[2]);
          const diff = inT.find((x) => !inC.includes(x[2]));
          return diff ? { a: 'judge', same: false, col: diff[0], row: diff[1] } : { a: 'judge', same: true };
        }
        return null;
      }
      if (s.hyp) return { a: rnd(b, 4) === 0 ? 'adopt' : rnd(b, 3) ? 'test' : 'drop' } as Action;
      if (s.pile) return rnd(b, 2) ? { a: 'waste', dest: 'fire', col: H } : { a: 'waste', dest: 'pit', col: 8 + rnd(b, 8) };
      const h = hearth(s);
      if (!h.lit && h.seen && s.supply.flint > 0 && s.supply.bark > 0) return { a: 'relight' };
      // take whatever is visible in the cut
      const c = s.cut;
      if (c) {
        const rows = cutRows(s);
        for (let r = 0; r <= rows; r++) {
          const m = s.g.sMat[idx(c.col, r)];
          if (m === M.ROOT || m === M.BARK || m === M.FLINT || STRANGE.includes(m)) {
            if ((m === M.TAR && ITEM(s, 'black')) || (m === M.CHAR && ITEM(s, 'coldwood')) || (m === M.SPROUT && ITEM(s, 'green'))) continue;
            return { a: 'take', col: c.col, row: r };
          }
        }
      }
      if (isNight(s) && rnd(b, 6) === 0) return { a: 'sky', col: rnd(b, C.COLS) };
      if (rnd(b, 25) === 0) return { a: 'qty', q: (['food', 'bark', 'band'] as QtyKey[])[rnd(b, 3)] };
      const ents = s.items.filter((it) => it.kind !== 'person');
      if (ents.length >= 2 && rnd(b, 12) === 0) {
        const pickRef = (): Ref => {
          const k = rnd(b, 4);
          if (k <= 1) return { k: 'item', id: ents[rnd(b, ents.length)].id };
          if (k === 2) return { k: 'supply', q: (['food', 'bark'] as const)[rnd(b, 2)] };
          return { k: 'fire', col: H };
        };
        return { a: 'link', refs: [pickRef(), pickRef()] };
      }
      const usableVerb = s.items.find((it) => usable(it) && it.verb === 'glue');
      if (s.cut && s.t - s.cut.opened < C.CUT_TIME + 6) return null;
      const col = rnd(b, RIVER_COL);
      return usableVerb && rnd(b, 2) ? { a: 'use', id: usableVerb.id, col } : { a: 'cut', col };
    },
  };
}

export const STRATEGIES: Record<string, (seed: number) => Bot> = {
  naive: naiveBot,
  random: randomBot,
  careless: carelessBot,
  careful: carefulBot,
  'greedy-linker': greedyBot,
};

export { act, visible };
