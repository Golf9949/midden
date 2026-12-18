import { C, type QtyKey } from '../config/era1.ts';
import { FALSE_VERB, HABIT, LINES, NOUN, RITE_LINES, VERB_NAME, vary } from '../text/era1.ts';
import { hooks } from './hooks.ts';
import {
  addEntry, appear, assign, describe, freePerson, freeSlotPerson, log, newItem, qtyValue, say, sink, strength, visible,
} from './mind.ts';
import { chance } from './rng.ts';
import { M, type Hyp, type Item, type Ref, type State } from './types.ts';
import { idx, isLand, pushDown, RIVER_COL } from './world.ts';

export const isNight = (s: State): boolean => s.t % C.DAY >= C.DAY - C.NIGHT;

const MAT_TAG: Record<number, string> = {
  [M.SOIL]: 'soil', [M.OLD]: 'soil', [M.STONE]: 'stone', [M.FLINT]: 'flint', [M.BARK]: 'bark', [M.BONE]: 'bone',
  [M.ROT]: 'rot', [M.ASH]: 'ash', [M.ROOT]: 'roots', [M.RIVER]: 'river', [M.MARK]: 'marks', [M.TAR]: 'black',
  [M.CHAR]: 'coldwood', [M.SPROUT]: 'green', [M.FALLEN]: 'marks',
};

export function refTag(s: State, r: Ref): string {
  switch (r.k) {
    case 'item': {
      const it = s.items.find((x) => x.id === r.id);
      if (!it) return '';
      if (it.kind === 'verb') return `verb:${it.verb ?? ''}`;
      if (it.kind === 'rite') return 'rite';
      return it.tag;
    }
    case 'supply':
      return r.q === 'food' ? 'roots' : r.q;
    case 'cell': {
      const m = s.g.sMat[idx(r.col, r.row)];
      return MAT_TAG[m] ?? '';
    }
    case 'fire':
      return 'fire';
    case 'sky':
      return isNight(s) ? 'night' : 'sky';
  }
}

export function refName(s: State, r: Ref): string {
  if (r.k === 'item') {
    const it = s.items.find((x) => x.id === r.id);
    return it ? visible(it) : '';
  }
  return NOUN[refTag(s, r)] ?? refTag(s, r);
}

const has = (tags: string[], xs: string[]) => tags.some((t) => xs.includes(t));
const pair = (tags: [string, string], a: string[], b: string[]) =>
  (a.includes(tags[0]) && b.includes(tags[1])) || (a.includes(tags[1]) && b.includes(tags[0]));

export function trueKey(tags: [string, string]): string {
  if (pair(tags, ['black'], ['bark', 'coldwood'])) return 'glue';
  if (pair(tags, ['coldwood'], ['fire', 'ash'])) return 'carry';
  if (pair(tags, ['cutbone'], ['night'])) return 'count';
  if (tags.includes('verb:count') && tags.some((t) => t.startsWith('qty:'))) return 'tally';
  if (pair(tags, ['green'], ['rot', 'roots', 'ash'])) return 'sow';
  return '';
}

function relation(tags: string[]): string {
  if (has(tags, ['night', 'rain', 'sky'])) return 'before';
  if (has(tags, ['fire', 'ash', 'coldwood', 'black', 'bark', 'river'])) return 'near';
  return 'with';
}

function giveVerb(s: State, key: string, name: string, truth: boolean, prefer: number): Item {
  const p = freeSlotPerson(s, prefer);
  const it = newItem(s, 'verb', name, `verb:${key}`, { verb: key, truth, canon: name, holder: p ? p.id : -1 });
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  s.lastNew = s.t;
  log(s, 'verb', { key, truth });
  return it;
}

export function link(s: State, refs: [Ref, Ref]): void {
  if (s.test || s.hyp) return;
  if (JSON.stringify(refs[0]) === JSON.stringify(refs[1])) return;
  const tags: [string, string] = [refTag(s, refs[0]), refTag(s, refs[1])];
  if (!tags[0] || !tags[1]) return;
  const items = refs.flatMap((r) => (r.k === 'item' ? [r.id] : []));
  for (const id of items) {
    const it = s.items.find((x) => x.id === id);
    if (it) {
      it.links++;
      it.used = s.t;
    }
  }
  for (const h of hooks()) if (h.link?.(s, refs[0], refs[1])) return;
  const key = trueKey(tags);
  log(s, 'link', { tags, key });
  if (key === 'count') {
    if (!s.items.some((it) => it.verb === 'count')) {
      const keeper = s.items.find((it) => it.tag === 'cutbone')?.holder ?? -1;
      giveVerb(s, 'count', VERB_NAME.count, true, keeper);
    }
    return;
  }
  if (key === 'tally') {
    const qi = items.map((id) => s.items.find((x) => x.id === id)).find((it) => it?.tag.startsWith('qty:'));
    if (!qi) return;
    const q = qi.tag.slice(4) as QtyKey;
    if (!s.tallied[q]) {
      s.tallied[q] = true;
      log(s, 'tally', { q });
    } else if (qtyValue(s, q) > 10 && !s.items.some((it) => it.verb === 'hands')) {
      giveVerb(s, 'hands', VERB_NAME.hands, true, -1);
      s.fx.push({ t: s.t, k: 'breathe' });
    }
    return;
  }
  const names = [refName(s, refs[0]), refName(s, refs[1])];
  const text = `${names[0]} ${relation(tags)} ${names[1]}`;
  s.hyp = { text, key, tags, refs, items };
  s.fx.push({ t: s.t, k: 'hyp' });
}

export function dropHyp(s: State): void {
  s.hyp = null;
}

export function adopt(s: State): void {
  const h = s.hyp;
  if (!h) return;
  s.hyp = null;
  const it = newItem(s, 'rite', h.text, 'rite', { rite: `adopt:${h.tags.join('+')}`, canon: h.text });
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  log(s, 'rite', { key: it.rite, adopted: true, truth: h.key });
  say(s, vary(LINES.adopt, it.id));
}

export function startTest(s: State): void {
  const h = s.hyp;
  if (!h) return;
  s.hyp = null;
  s.cut = null;
  const by = freePerson(s, 'cut');
  if (by) appear(s, by);
  s.test = { phase: 'fence', hyp: h, test: -1, ctrl: -1, runLeft: 0, cutT: false, cutC: false, by: by ? by.id : -1, placed: 0, clock: 0 };
}

export function patchCols(c: number): number[] {
  return [c - 1, c, c + 1];
}

export function fence(s: State, col: number): void {
  const t = s.test;
  if (!t || t.phase !== 'fence') return;
  if (col < 1 || col > RIVER_COL - 2) return;
  if (t.test < 0) {
    t.test = col;
    return;
  }
  if (Math.abs(col - t.test) < C.PATCH_W) return;
  t.ctrl = col;
  t.phase = 'arrange';
}

export function arrange(s: State, what: 'bark' | 'scraps' | 'water' | 'cover'): void {
  const t = s.test;
  if (!t || t.phase !== 'arrange') return;
  const cols = patchCols(t.test);
  const c = cols[t.placed % 3];
  if (what === 'bark') {
    if (s.supply.bark < 1) return;
    s.supply.bark--;
    pushDown(s, c, 0, M.BARK, { wet: 0 });
    t.placed++;
  } else if (what === 'scraps') {
    if (s.supply.food < 1) return;
    s.supply.food--;
    pushDown(s, c, 0, M.ROT, { wet: 1, seedy: chance(s, C.PILE_SEEDY) ? 1 : 0 });
    t.placed++;
  } else if (what === 'water') {
    for (const x of cols) for (let r = 0; r < 3; r++) s.g.wet[idx(x, r)] = C.WET_MAX;
  } else {
    for (const x of cols) pushDown(s, x, 0, M.SOIL, { wet: s.g.wet[idx(x, 0)] });
  }
  s.fx.push({ t: s.t, k: 'arrange', what });
}

export function run(s: State): void {
  const t = s.test;
  if (!t || t.phase !== 'arrange') return;
  t.phase = 'run';
  t.runLeft = (C.TEST_DAYS * C.DAY) / C.TEST_SPEED;
}

export function cutPatch(s: State, which: 'test' | 'ctrl'): void {
  const t = s.test;
  if (!t || (t.phase !== 'cut' && t.phase !== 'judge')) return;
  const c = which === 'test' ? t.test : t.ctrl;
  for (const x of patchCols(c)) {
    for (let r = 0; r < C.PATCH_ROWS; r++) {
      const i = idx(x, r);
      s.g.sMat[i] = s.g.mat[i];
      s.g.sCh[i] = s.g.ch[i];
      s.g.sT[i] = s.t;
    }
  }
  if (which === 'test') t.cutT = true;
  else t.cutC = true;
  if (t.cutT && t.cutC) t.phase = 'judge';
}

const EFFECT: Record<string, number> = { glue: M.TAR, carry: M.CHAR, sow: M.SPROUT };

function patchHas(s: State, c: number, mat: number): boolean {
  for (const x of patchCols(c)) for (let r = 0; r < C.PATCH_ROWS; r++) if (s.g.mat[idx(x, r)] === mat) return true;
  return false;
}

export function judge(s: State, same: boolean, col?: number, row?: number): void {
  const t = s.test;
  if (!t || t.phase !== 'judge') return;
  s.test = null;
  const h = t.hyp;
  log(s, 'judge', { same, key: h.key });
  if (same) {
    s.fx.push({ t: s.t, k: 'struck', text: h.text });
    say(s, vary(LINES.same, s.t));
    return;
  }
  const eff = EFFECT[h.key];
  const real = eff !== undefined && patchHas(s, t.test, eff) && !patchHas(s, t.ctrl, eff);
  const pointed =
    col !== undefined && row !== undefined && patchCols(t.test).includes(col) && row < C.PATCH_ROWS && s.g.mat[idx(col, row)] === eff;
  const truth = real && pointed;
  const name = h.key && VERB_NAME[h.key] ? VERB_NAME[h.key] : falseVerbName(s, h);
  giveVerb(s, h.key || 'false', name, truth, t.by);
  say(s, vary(LINES.notSame, s.t));
  if (h.key === 'sow' && truth) {
    s.ended = s.t;
    s.fx.push({ t: s.t, k: 'end' });
    log(s, 'end');
  }
}

function falseVerbName(s: State, h: Hyp): string {
  let n = 0;
  for (const ch of h.text) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  const noun = NOUN[h.tags[1]] ?? refName(s, h.refs[1]);
  return `${FALSE_VERB[n % FALSE_VERB.length]} ${noun}`.slice(0, 20);
}

// ---------- verbs in use

export function usable(it: Item): boolean {
  return it.kind === 'verb' && it.verb !== 'count' && it.verb !== 'hands' && it.writing === undefined && visible(it).length > 0;
}

export function cutDepthFor(it: Item | null): number {
  if (!it || !it.truth) return C.CUT_DEPTH;
  const k = strength(it);
  if (k >= 0) return Math.min(C.CUT_MAX_DEPTH, C.GLUE_DEPTH + k);
  return k === -1 ? C.CUT_DEPTH + 1 : C.CUT_DEPTH;
}

export function carriedLength(it: Item): number {
  const k = strength(it);
  return Math.round(k >= 0 ? C.CARRIED_FIRE_LEN * (1 + 0.5 * k) : C.CARRIED_FIRE_LEN * Math.pow(0.5, -k));
}

/** Verbs other than cutting: carry fire, and the false ones. */
export function useVerb(s: State, it: Item, col: number): void {
  if (!isLand(col)) return;
  it.used = s.t;
  if (it.verb === 'carry') {
    if (s.supply.bark < C.CARRIED_FIRE_BARK) return;
    const p = freePerson(s, 'fire');
    if (!p) return;
    s.supply.bark -= C.CARRIED_FIRE_BARK;
    assign(s, p, 'fire', col, C.PLACE_FIRE_TIME, it.id);
    return;
  }
  const p = freePerson(s, 'use');
  if (!p) return;
  assign(s, p, 'use', col, C.PLACE_FIRE_TIME, it.id);
  if (it.spell.startsWith('feed') && s.supply.bark > 0) {
    s.supply.bark--;
    pushDown(s, col, 0, M.BARK, { wet: 0 });
  }
}

export function placeFire(s: State, it: Item | undefined, col: number): void {
  if (!it) return;
  s.fires = s.fires.filter((f) => !(f.kind === 'carried' && f.item === it.id));
  const len = it.truth ? carriedLength(it) : C.EYES_STEP;
  s.fires.push({ col, kind: 'carried', lit: true, until: s.t + len, fuelAt: 0, seen: true, fed: -1, item: it.id });
  if (it.truth) say(s, vary(LINES.carried, s.t));
}

// ---------- rites

export function habit(s: State, kind: 'dusk' | 'dawn', key: string, col: number): void {
  const list = s.habits[kind];
  list.push(key);
  if (list.length > C.HABIT_REPEAT) list.shift();
  s.lastDuskCol[`${kind}:${key}`] = col;
  if (list.length < C.HABIT_REPEAT || !list.every((k) => k === key)) return;
  const rk = `${kind}:${key}`;
  if (s.items.some((it) => it.rite === rk)) return;
  const def = HABIT[rk];
  if (!def) return;
  const it = newItem(s, 'rite', def.name, 'rite', { rite: rk, canon: def.name });
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  log(s, 'rite', { key: rk, habit: true });
  say(s, def.line);
  list.length = 0;
}

export function cutBand(col: number): string {
  if (Math.abs(col - C.HEARTH_COL) <= 2) return 'fire';
  if (col >= RIVER_COL - 3) return 'river';
  if (col < C.HEARTH_COL) return 'far';
  return 'mid';
}

export function riteRuns(s: State, it: Item): boolean {
  return it.lost === 0 || Math.floor(s.t / C.DAY) % 2 === 0;
}

/** Adopted beliefs cost labour and supplies every dawn. */
export function dawnRites(s: State): void {
  for (const it of s.items) {
    if (it.kind !== 'rite' || !it.rite?.startsWith('adopt:') || !riteRuns(s, it)) continue;
    const p = freePerson(s, 'rite');
    if (p) assign(s, p, 'rite', p.home, C.RITE_LABOUR);
    const tags = it.rite.slice(6).split('+');
    if (tags.includes('bark') && s.supply.bark > 0) s.supply.bark--;
    else if (tags.some((t) => t === 'roots' || t === 'green') && s.supply.food > 0) s.supply.food--;
    else if (tags.includes('flint') && s.supply.flint > 0) s.supply.flint--;
  }
}

export function riteDesc(it: Item): string {
  const def = it.rite ? HABIT[it.rite] : undefined;
  if (def) return def.line;
  return vary(RITE_LINES, it.id);
}

export function breakRite(s: State, it: Item): void {
  if (it.kind !== 'rite') return;
  log(s, 'break', { key: it.rite });
  sink(s, it);
  say(s, vary(LINES.broken, s.t));
}

export function noteItem(s: State, it: Item): void {
  it.used = s.t;
  const d = it.kind === 'rite' ? riteDesc(it) : describe(s, it);
  if (d) say(s, d);
  for (const h of hooks()) h.note?.(s, it);
  s.fx.push({ t: s.t, k: 'note', id: it.id });
}

export { addEntry };
