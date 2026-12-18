import { C } from '../config/era1.ts';
import { register } from '../sim/hooks.ts';
import { isNight } from '../sim/hyp.ts';
import { addEntry, bestVerb, log, newItem, say, visible } from '../sim/mind.ts';
import { int } from '../sim/rng.ts';
import { M, type Fire, type Item, type Ref, type State } from '../sim/types.ts';
import { idx, RIVER_COL, setCell } from '../sim/world.ts';
import { d } from './t.ts';

const Q = 40;
type Z = {
  a?: { r: string; c: number; b: number };
  u?: boolean;
  w?: boolean;
  wc?: number;
  rd?: Record<string, number>;
  f1?: number;
  f2?: string;
  f3?: number;
  seq?: number[];
  dg?: boolean;
};
const z = (s: State): Z => s.sealed as Z;

function gen(s: State): void {
  const n = 5 + int(s, 3);
  const top = n > 6 ? 2 : 1;
  let k = 0;
  for (let r = 12; r < 12 + top && k < n; r++) for (let c = 0; c < 6 && k < n; c++, k++) setCell(s.g, idx(c, r), Q, -C.DAY * 400, { wet: 0 });
  const word = d('k7').replace(/ /g, '');
  let li = 0;
  const first = RIVER_COL - 10;
  for (let c = first; c < RIVER_COL && li < word.length; c++) {
    const left = word.length - li;
    const run = Math.min(left, c === RIVER_COL - 1 ? left : 2 + int(s, 2));
    for (let r = 0; r < 3; r++) {
      const i = idx(c, r);
      if (s.g.mat[i] === M.MARK) setCell(s.g, i, M.SOIL, s.g.born[i], { wet: 1 });
    }
    for (let r = 0; r < run && r < 3; r++) setCell(s.g, idx(c, r), M.MARK, -C.DAY * 40, { ch: word.charCodeAt(li++), wet: 1 });
  }
  z(s).wc = int(s, 6);
}

function wk(s: State): number {
  const nights = Math.floor(s.t / C.DAY);
  return (z(s).wc! + Math.floor(nights / 3)) % C.COLS;
}

function sky(s: State, col: number): boolean {
  if (!isNight(s) || col !== wk(s)) return false;
  addEntry(s, 'walker', d('k5'));
  return true;
}

function describe(s: State, it: Item): string | null {
  if (it.tag === 'walker') return d('k6');
  if (it.tag !== 'cutbone') return null;
  const base = 'a bone with cuts. some old, some new.';
  if (z(s).w) return `${base} ${d('k4')}`;
  if (bestVerb(s, 'count')) return `${base} ${d('k3')}`;
  return null;
}

function link(s: State, a: Ref, b: Ref): boolean {
  const tags = [a, b].map((r) => (r.k === 'item' ? s.items.find((x) => x.id === r.id)?.tag : ''));
  if (tags.includes('cutbone') && tags.includes('walker')) {
    z(s).w = true;
    const bone = s.items.find((x) => x.tag === 'cutbone');
    if (bone) say(s, describe(s, bone)!);
    return true;
  }
  return false;
}

function reach(s: State, f: Fire, base: number): number {
  if (f.kind !== 'hearth' || !isNight(s)) return base;
  const nightStart = s.t - (s.t % C.DAY) + (C.DAY - C.NIGHT);
  return f.fed >= nightStart - 10 ? base + 2 : base;
}

function death(s: State, p: { role: string }, col: number): void {
  if (!z(s).a) z(s).a = { r: p.role, c: col, b: s.band };
}

function take(s: State, col: number, row: number): boolean {
  const g = s.g;
  const m = g.mat[idx(col, row)];
  const zz = z(s);
  if (zz.f3 === undefined) zz.f3 = col;
  if (m === Q) {
    say(s, d('k1'));
    return true;
  }
  if (zz.a && !zz.u && s.band > zz.a.b && col === zz.a.c) {
    zz.u = true;
    const it = addEntry(s, 'name', zz.a.r);
    it.spell = zz.a.r;
    say(s, d('k2'));
    return true;
  }
  return false;
}

function waste(s: State, dest: string, _col: number, units: number): void {
  const zz = z(s);
  if (zz.f2 === undefined) zz.f2 = dest;
  if (dest !== 'river') return;
  zz.rd ??= {};
  const day = String(Math.floor(s.t / C.DAY));
  zz.rd[day] = (zz.rd[day] ?? 0) + units;
}

function cut(s: State, col: number): void {
  if (z(s).f1 === undefined) z(s).f1 = col;
}

function note(s: State, it: Item): void {
  const zz = z(s);
  if (it.tag !== 'marks') {
    zz.seq = [];
    return;
  }
  zz.seq = [...(zz.seq ?? []), it.id].slice(-12);
  const want = d('k7').replace(/ /g, '');
  for (let k = 3; k <= zz.seq.length; k++) {
    const ids = zz.seq.slice(-k);
    const items = ids.map((id) => s.items.find((x) => x.id === id));
    if (items.some((x) => !x) || new Set(ids).size !== ids.length) continue;
    const cuts = new Set(items.map((x) => x!.cut));
    if (cuts.size < 3) continue;
    if (items.map((x) => visible(x!)).join('') === want) {
      for (const x of items) s.items = s.items.filter((y) => y !== x);
      const p = newItem(s, 'person', d('k7'), 'person', { holder: -1 });
      s.fx.push({ t: s.t, k: 'new', id: p.id });
      log(s, 'assembled');
      zz.seq = [];
      return;
    }
  }
}

function maxDepth(s: State, _col: number, depth: number): number {
  return z(s).dg ? 13 : depth;
}

function glyph(mat: number): string | null {
  return mat === Q ? d('k0') : null;
}

function skyMarks(s: State): { col: number; ch: string }[] {
  return isNight(s) ? [{ col: wk(s), ch: '.' }] : [];
}

export function install(): void {
  register({ gen, sky, describe, link, reach, death, take, waste, cut, note, maxDepth, glyph, skyMarks, familiar: (m) => m !== Q });
}
export function deepFlag(s: State): void {
  z(s).dg = true;
}
