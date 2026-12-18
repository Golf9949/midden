import { C, type QtyKey } from '../config/era1.ts';
import { HABIT, LINES, NOUN, PLACE, RITE_ACT, VERB_ACT, VERB_NAME, vary } from '../text/era1.ts';
import { hooks } from './hooks.ts';
import {
  addEntry, appear, assign, describe, freePerson, freeSlotPerson, inGrace, log, newItem, qtyValue, say, sink, strength, visible,
} from './mind.ts';
import { chance } from './rng.ts';
import { M, type Hyp, type Item, type Ref, type State, type Verdict } from './types.ts';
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
      if (it.tag === 'marks') return ''; // writing is read, not reasoned with
      if (it.kind === 'rite') return 'rite';
      return it.tag;
    }
    case 'supply':
      return r.q === 'food' ? 'roots' : r.q;
    case 'cell': {
      if (r.col === RIVER_COL) return 'river';
      const m = s.g.sMat[idx(r.col, r.row)];
      const tag = MAT_TAG[m] ?? '';
      // a strange thing can only be thought about once it has a word in memory
      if (STRANGE_TAG.includes(tag) && !s.items.some((it) => it.tag === tag && it.kind === 'entry')) return 'that';
      if (!tag) return 'that';
      return tag;
    }
    case 'fire':
      return 'fire';
    case 'sky':
      return isNight(s) ? 'night' : 'sky';
  }
}

const STRANGE_TAG = ['black', 'coldwood', 'green', 'marks'];
export function refName(s: State, r: Ref): string {
  if (r.k === 'item') {
    const it = s.items.find((x) => x.id === r.id);
    return it ? visible(it) : '';
  }
  const tag = refTag(s, r);
  const entry = s.items.find((it) => it.tag === tag && it.kind === 'entry' && STRANGE_TAG.includes(tag));
  if (entry) return visible(entry);
  return NOUN[refTag(s, r)] ?? refTag(s, r);
}

const has = (tags: string[], xs: string[]) => tags.some((t) => xs.includes(t));
const pair = (tags: [string, string], a: string[], b: string[]) =>
  (a.includes(tags[0]) && b.includes(tags[1])) || (a.includes(tags[1]) && b.includes(tags[0]));

// What each strange state is made of, read off the rules in world.ts, as measurable things in a patch.
// tar: bark kept hot (heat >= 2) with no air (covered by soil, rot or bone). cold wood: the same, deeper, from bark or tar.
// green: a seed in rot, kept wet.
export const CAUSES: Record<string, Record<string, string>> = {
  black: { bark: 'bark', fire: 'heat', soil: 'cover', rot: 'rot', bone: 'bone', stone: 'stone' },
  coldwood: { bark: 'bark', black: 'tar', fire: 'heat', soil: 'cover', rot: 'rot', bone: 'bone', stone: 'stone' },
  green: { rot: 'seed', roots: 'seed', rain: 'wet', river: 'wet' },
};
const CAUSE_WORD: Record<string, string> = {
  bark: 'with bark', heat: 'by fire', cover: 'under dirt', seed: 'with scraps', wet: 'in the wet', tar: 'with black', rot: 'under rot', bone: 'by bone', stone: 'by stone',
};
export const PRODUCT_VERB: Record<string, string> = { black: 'glue', coldwood: 'carry', green: 'sow' };
export const PRODUCT_MAT: Record<string, number> = { glue: M.TAR, carry: M.CHAR, sow: M.SPROUT };

/** The verb a link points toward, and which measurable cause it names (empty if none). */
export function linkKey(tags: [string, string]): { key: string; real: boolean; cause: string } {
  if (pair(tags, ['cutbone'], ['night'])) return { key: 'count', real: true, cause: '' };
  if (tags.includes('verb:count') && tags.some((t) => t.startsWith('qty:'))) return { key: 'tally', real: true, cause: '' };
  let fallback = '';
  for (let k = 0; k < 2; k++) {
    const prod = tags[k];
    if (!CAUSES[prod]) continue;
    const cause = CAUSES[prod][tags[1 - k]];
    if (cause) return { key: PRODUCT_VERB[prod], real: true, cause };
    fallback ||= PRODUCT_VERB[prod];
  }
  return { key: fallback, real: false, cause: '' };
}
export function trueKey(tags: [string, string]): string {
  const l = linkKey(tags);
  return l.real ? l.key : '';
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
  for (const h of hooks()) if (h.link?.(s, refs[0], refs[1])) return;
  const touch = () => settle(s, { text: '', key: '', tags: ['', ''], refs, items });
  const lk = linkKey(tags);
  void trueKey;
  const key = lk.key;
  log(s, 'link', { tags, key, real: lk.real });
  if (!key && !C.FULL_MIND) {
    // in this slice only a strange thing is worth trying: practices are off
    say(s, vary(LINES.nothingToTry, s.t));
    return;
  }
  if (key === 'count' || key === 'tally') touch();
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
    } else if (qtyValue(s, q) > 5 && !s.items.some((it) => it.verb === 'hands')) {
      giveVerb(s, 'hands', VERB_NAME.hands, true, -1);
      s.fx.push({ t: s.t, k: 'breathe' });
    }
    return;
  }
  const names = [refName(s, refs[0]), refName(s, refs[1])];
  const text = `${names[0]} ${relation(tags)} ${names[1]}`;
  s.hyp = { text, key, tags, refs, items, real: lk.real, cause: lk.cause };
  s.fx.push({ t: s.t, k: 'hyp' });
}

export function dropHyp(s: State): void {
  s.hyp = null;
}

/** A belief that is acted on, adopted or tested, ties its words together and keeps them in use. */
function settle(s: State, h: Hyp): void {
  for (const id of h.items) {
    const it = s.items.find((x) => x.id === id);
    if (it) {
      it.links++;
      it.used = s.t;
    }
  }
}

export function adopt(s: State): void {
  const h = s.hyp;
  if (!h) return;
  s.hyp = null;
  settle(s, h);
  const it = newItem(s, 'rite', h.text, 'rite', { rite: `adopt:${h.tags.join('+')}@${riteCol(s, h)}`, canon: h.text });
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  log(s, 'rite', { key: it.rite, adopted: true, truth: h.key });
  say(s, `${vary(LINES.adopt, it.id)} ${riteDesc(it)}`);
}

export function startTest(s: State): void {
  const h = s.hyp;
  if (!h) return;
  s.hyp = null;
  settle(s, h);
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
  t.since = s.t;
  t.p0t = measure(s, t.test, s.t);
  t.p0c = measure(s, t.ctrl, s.t);
  t.laid = [];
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
  t.pre = [];
  for (const c of [t.test, t.ctrl])
    for (const x of patchCols(c))
      for (let r = 0; r < C.PATCH_ROWS; r++) {
        const m = s.g.mat[idx(x, r)];
        if (m === M.TAR || m === M.CHAR || m === M.SPROUT) t.pre.push(idx(x, r) * 64 + m);
      }
  t.snap = [];
  for (const c of [t.test, t.ctrl]) for (const x of patchCols(c)) for (let r = 0; r < C.PATCH_ROWS; r++) t.snap.push(s.g.mat[idx(x, r)]);
  t.pt = measure(s, t.test, t.since ?? 0);
  t.pc = measure(s, t.ctrl, t.since ?? 0);
}

/** The measurable causes in a patch: what the rules in world.ts actually respond to. */
export function measure(s: State, c: number, since: number): Record<string, number> {
  const g = s.g;
  const m = { bark: 0, tar: 0, heat: 0, cover: 0, seed: 0, wet: 0, rot: 0, bone: 0, stone: 0 };
  // materials are counted down to the push floor: laying pushes a column down, and what is pushed has not left the patch
  for (const x of patchCols(c))
    for (let r = 0; r <= C.PUSH_FLOOR; r++) {
      const i = idx(x, r);
      const mat = g.mat[i];
      if (r >= C.PATCH_ROWS) {
        if (mat === M.BARK) m.bark++;
        if (mat === M.ROT) m.rot++;
        if (mat === M.BONE) m.bone++;
        if (mat === M.STONE) m.stone++;
        if (mat === M.TAR) m.tar++;
        continue;
      }
      if (mat === M.BARK) m.bark++;
      if (mat === M.ROT) m.rot++;
      if (mat === M.BONE) m.bone++;
      if (mat === M.STONE) m.stone++;
      if (mat === M.TAR) m.tar++;
      m.heat = Math.max(m.heat, g.heat[i]);
      const seeded = (mat === M.ROT || mat === M.ASH) && g.seedy[i];
      if ((mat === M.SOIL || mat === M.OLD) && g.born[i] >= since && r <= 2) m.cover++;
      if (seeded) m.seed++;
      if (g.wet[i] >= C.SPROUT_WET) m.wet++;
    }
  return m;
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


// Things in the ground are compared by what changed after the fences went up: what the hands did, not what lay there.
// Heat and wet are conditions, compared as they are; cover is already counted from the fences.
const FOUND_CAUSES = ['bark', 'rot', 'bone', 'stone', 'tar', 'seed'];

export function judge(s: State, same: boolean, col?: number, row?: number): void {
  const t = s.test;
  if (!t || t.phase !== 'judge') return;
  s.test = null;
  s.judged = (s.judged ?? 0) + 1;
  const h = t.hyp;
  log(s, 'judge', { same, key: h.key });
  const eff = PRODUCT_MAT[h.key];
  const pre = new Set(t.pre ?? []);
  const fresh = (c: number) => {
    const out: number[] = [];
    for (const x of patchCols(c)) for (let r = 0; r < C.PATCH_ROWS; r++) if (s.g.mat[idx(x, r)] === eff && !pre.has(idx(x, r) * 64 + eff)) out.push(idx(x, r));
    return out;
  };
  const pt = t.pt ?? {}, pc = t.pc ?? {};
  const p0t = t.p0t ?? {}, p0c = t.p0c ?? {};
  const differs = (k: string) =>
    FOUND_CAUSES.includes(k) && t.p0t
      ? Math.max(0, (pt[k] ?? 0) - (p0t[k] ?? 0)) > Math.max(0, (pc[k] ?? 0) - (p0c[k] ?? 0)) // only what was added
      : (pt[k] ?? 0) > (pc[k] ?? 0);
  const freshT = eff !== undefined ? fresh(t.test) : [];
  const freshC = eff !== undefined ? fresh(t.ctrl) : [];
  const formed = freshT.length > 0 && freshC.length === 0;
  const pointed = !same && col !== undefined && row !== undefined && freshT.includes(idx(col, row));
  // a practice needs a real difference: the pointed cell changed in the wait and is not what the control has there
  const at = (c: number, x: number, r: number) => (x - c + 1) * C.PATCH_ROWS + r;
  const snapT = (x: number, r: number) => t.snap?.[at(t.test, x, r)];
  const ctrlNow = (x: number, r: number) => s.g.mat[idx(x - t.test + t.ctrl, r)];
  const changed =
    !same && col !== undefined && row !== undefined && patchCols(t.test).includes(col) && row < C.PATCH_ROWS &&
    s.g.mat[idx(col, row)] !== snapT(col, row) && s.g.mat[idx(col, row)] !== ctrlNow(col, row);
  const truth = h.key ? !!h.real && !!h.cause && differs(h.cause) && formed && pointed : changed;
  // everything else that differed between the patches sticks to the word: muddier knowledge is longer to keep
  const prod = Object.keys(PRODUCT_VERB).find((p) => PRODUCT_VERB[p] === h.key) ?? '';
  const own = prod ? [...new Set(Object.values(CAUSES[prod]))] : [];
  const extra = own.filter((k) => k !== h.cause && differs(k));
  const v = verdictOf(s, h, prod, { same, truth, formed, pointed, freshT: freshT.length, freshC: freshC.length, extra, differs, pt, pc });
  s.verdict = v;
  s.fx.push({ t: s.t, k: 'verdict' });
  const honest = !C.FULL_MIND;
  if (same && (!honest || !truth)) {
    s.fx.push({ t: s.t, k: 'struck', text: h.text, cols: [...patchCols(t.test), ...patchCols(t.ctrl)] });
    if (!honest) say(s, vary(LINES.same, s.t));
    else s.hyp = h; // try again, no penalty
    return;
  }
  if (honest && !truth) {
    s.hyp = h; // the belief stays in hand: try again, no penalty
    return;
  }
  let name = h.key && VERB_NAME[h.key] ? VERB_NAME[h.key] : falseVerbName(s, h);
  if (extra.length) name = `${name} ${CAUSE_WORD[extra[0]]}`;
  const verb = giveVerb(s, h.key || `act:${riteAct(h.tags)}`, name, truth, t.by);
  verb.canon = name;
  v.verb = name;
  if (!h.key && !truth) verb.verb = 'act:touch';
  if (!honest) say(s, vary(LINES.notSame, s.t));
  if (h.key === 'sow' && truth) log(s, 'sowverb');
}

/** Why a test came out as it did, from what was measured. Pure apart from reading the ground. */
function verdictOf(
  s: State, h: Hyp, prod: string,
  o: { same: boolean; truth: boolean; formed: boolean; pointed: boolean; freshT: number; freshC: number; extra: string[]; differs: (k: string) => boolean; pt: Record<string, number>; pc: Record<string, number> },
): Verdict {
  const other = h.tags.find((x) => x !== prod) ?? '';
  const v: Verdict = { ok: o.truth, reason: '', product: prod, verb: '', other, cause: '', why: '', text: h.text, t: s.t };
  if (!h.key) v.reason = 'practice';
  else if (!h.real || !h.cause) v.reason = 'notCause';
  else if (!o.freshT && !o.freshC) {
    v.reason = 'none';
    const heat = Math.max(o.pt.heat ?? 0, o.pc.heat ?? 0);
    const bark = (o.pt.bark ?? 0) + (o.pc.bark ?? 0) + (o.pt.tar ?? 0);
    if (prod === 'green') v.why = (o.pt.seed ?? 0) + (o.pc.seed ?? 0) === 0 ? 'noSeed' : 'dry';
    else if (heat < 2) v.why = 'cold';
    else if (!bark) v.why = 'noBark';
    else v.why = prod === 'coldwood' ? 'shallow' : 'open';
  } else if (o.freshC) v.reason = 'both';
  else if (o.same) v.reason = 'missed';
  else if (!o.pointed) v.reason = 'wrongCell';
  else if (!o.differs(h.cause)) {
    v.reason = 'causeSame';
    v.cause = h.cause;
  } else if (o.extra.length) {
    v.reason = 'confound';
    v.cause = o.extra[0];
  } else v.reason = 'proven';
  return v;
}

/** A belief about nothing strange becomes a practice named for what it does. */
function falseVerbName(_s: State, h: Hyp): string {
  return VERB_ACT[riteAct(h.tags)];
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
  if (it.verb?.startsWith('act:')) {
    perform(s, it.verb.slice(4), col);
    return;
  }
  if (it.verb === 'sow') {
    if (!it.truth) {
      perform(s, 'root', col);
      return;
    }
    // sow on purpose: a seed set in the ground, marked as the band's own
    const p = freePerson(s, 'use');
    if (!p || s.supply.food < 1) return;
    s.supply.food--;
    assign(s, p, 'use', col, C.PLACE_FIRE_TIME, it.id);
    pushDown(s, col, 1, M.ROT, { seedy: 1, waste: 2, wet: Math.max(2, s.g.wet[idx(col, 1)]) });
    log(s, 'sow', { col });
    return;
  }
  const p = freePerson(s, 'use');
  if (p) assign(s, p, 'use', col, C.PLACE_FIRE_TIME, it.id);
}

export function placeFire(s: State, it: Item | undefined, col: number): void {
  if (!it) return;
  s.fires = s.fires.filter((f) => !(f.kind === 'carried' && f.item === it.id));
  const len = it.truth ? carriedLength(it) : C.EYES_STEP;
  s.fires.push({ col, kind: 'carried', lit: true, until: s.t + len, fuelAt: 0, seen: true, fed: -1, item: it.id });
  say(s, vary(LINES.carried, s.t));
}

// ---------- rites

export function habit(s: State, kind: 'dusk' | 'dawn', key: string, col: number): void {
  if (inGrace(s) || !C.FULL_MIND) return;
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
  log(s, 'rite', { key: rk, habit: true, id: it.id });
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

// An adopted belief becomes something the band physically does, at a place.
type RiteAct = 'bark' | 'root' | 'water' | 'vigil' | 'feed' | 'touch';
export function riteAct(tags: string[]): RiteAct {
  if (tags.some((t) => t === 'bark' || t === 'black' || t === 'coldwood')) return 'bark';
  if (tags.some((t) => t === 'roots' || t === 'green' || t === 'rot')) return 'root';
  if (tags.some((t) => t === 'rain' || t === 'river')) return 'water';
  if (tags.some((t) => t === 'night' || t === 'sky' || t === 'eyes' || t === 'walker')) return 'vigil';
  if (tags.some((t) => t === 'fire' || t === 'ash')) return 'feed';
  return 'touch';
}
export function riteCol(s: State, h: Hyp): number {
  const cell = h.refs.find((r) => r.k === 'cell');
  if (cell && cell.k === 'cell') return cell.col;
  if (h.refs.some((r) => r.k === 'fire')) return C.HEARTH_COL;
  for (const id of h.items) {
    const it = s.items.find((x) => x.id === id);
    if (it?.col !== undefined) return it.col; // where the word was found
  }
  return C.HEARTH_COL + 2; // otherwise, at the edge of camp
}
export function placeName(col: number): string {
  if (Math.abs(col - C.HEARTH_COL) <= 1) return PLACE.fire;
  if (col >= RIVER_COL - 2) return PLACE.river;
  if (col < C.HEARTH_COL) return PLACE.far;
  return PLACE.mid;
}

/** Each dawn the band does what its adopted beliefs say. At dusk, the vigils and the feeding. */
export function runRites(s: State, atDusk: boolean): void {
  for (const it of s.items) {
    if (it.kind !== 'rite' || !it.rite?.startsWith('adopt:') || !riteRuns(s, it)) continue;
    const tags = it.rite.slice(6).split('@')[0].split('+');
    const col = Number(it.rite.split('@')[1] ?? C.HEARTH_COL);
    const act = riteAct(tags);
    if ((act === 'vigil' || act === 'feed') !== atDusk) continue;
    perform(s, act, col);
  }
}

/** Someone does a practice at a column: the same hands whether it is a rite or a verb. */
export function perform(s: State, act: string, col: number): boolean {
  {
    const p = freePerson(s, 'rite');
    if (!p) return false;
    if (act === 'vigil') {
      assign(s, p, 'rite', col, C.NIGHT);
      return true;
    }
    assign(s, p, 'rite', col, C.RITE_LABOUR);
    if (act === 'bark' && s.supply.bark > 0) {
      s.supply.bark--;
      pushDown(s, col, 1, M.BARK, { wet: 0 });
    } else if (act === 'root' && s.supply.food > 0) {
      s.supply.food--;
      pushDown(s, col, 0, M.ROT, { wet: 1, seedy: chance(s, C.PILE_SEEDY) ? 1 : 0 });
    } else if (act === 'water') {
      for (let r = 0; r < 3; r++) s.g.wet[idx(col, r)] = C.WET_MAX;
    } else if (act === 'feed' && s.supply.bark > 0) {
      const h = s.fires.find((f) => f.kind === 'hearth');
      if (h && h.lit) {
        s.supply.bark--;
        h.fuelAt += C.HEARTH_BURN_EVERY;
        h.fed = s.t;
      }
    }
    return true;
  }
}
export function dawnRites(s: State): void {
  runRites(s, false);
}

export function riteDesc(it: Item): string {
  const def = it.rite ? HABIT[it.rite] : undefined;
  if (def) return def.line;
  const tags = (it.rite ?? '').slice(6).split('@')[0].split('+');
  const col = Number((it.rite ?? '').split('@')[1] ?? C.HEARTH_COL);
  return RITE_ACT[riteAct(tags)].replace('{place}', placeName(col));
}

export function breakRite(s: State, it: Item): void {
  if (it.kind !== 'rite') return;
  log(s, 'break', { key: it.rite });
  sink(s, it);
  say(s, vary(LINES.broken, s.t));
}

export function noteItem(s: State, it: Item): void {
  const d = it.kind === 'rite' ? riteDesc(it) : describe(s, it);
  if (d) say(s, d);
  for (const h of hooks()) h.note?.(s, it);
  s.fx.push({ t: s.t, k: 'note', id: it.id });
}

export { addEntry };
