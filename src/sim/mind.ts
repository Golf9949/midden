import { C, WORD_AT, WORDS, type QtyKey } from '../config/era1.ts';
import { DESC, deathLine, ENTRY_NAME, LINES, QTY_NOUN, vary } from '../text/era1.ts';
import { hooks } from './hooks.ts';
import { chance, int } from './rng.ts';
import { M, type Fragment, type Item, type Person, type State, type TaskKind } from './types.ts';
import { idx, pushDown } from './world.ts';

export function say(s: State, text: string): void {
  s.fx.push({ t: s.t, k: 'say', text });
}
export function log(s: State, k: string, o: Record<string, unknown> = {}): void {
  const e = { t: s.t, k, ...o };
  s.log.push(e);
  if (s.log.length > 4000) s.log.splice(0, 1000);
}
export function nth(s: State): number {
  return s.nextId;
}

export const glyphs = (t: string): string[] => Array.from(t);
export function visible(it: Item): string {
  const g = glyphs(it.spell);
  return g.slice(0, Math.max(0, g.length - it.lost)).join('');
}
export function cost(it: Item): number {
  return glyphs(visible(it)).length + 1 + (it.pinned && it.kind !== 'person' ? 1 : 0);
}
/** The first minutes: until the first working verb, or eight minutes into the band's life. */
export function inGrace(s: State): boolean {
  if (s.t - s.bandStart >= C.GRACE) return false;
  return !s.items.some((it) => it.kind === 'verb' && it.truth && ['glue', 'carry', 'sow'].includes(it.verb ?? ''));
}

/** Whether anything can be lost right now: danger is switched on and the first minutes are over. */
export function danger(s: State): boolean {
  return C.DANGER && !inGrace(s);
}

/** Memory the living band can hold: everyone alive carries some, whether or not they have acted yet. */
export function capacity(s: State): number {
  let n = 0;
  for (const p of s.people) if (p.alive) n += s.hungry ? C.CAP_HUNGRY : C.CAP_PER_PERSON;
  return n;
}
export function used(s: State): number {
  let n = 0;
  for (const it of s.items) n += cost(it);
  return n;
}
export function holds(s: State, pid: number): Item[] {
  return s.items.filter((it) => it.holder === pid && it.kind !== 'person');
}

export function newItem(s: State, kind: Item['kind'], spell: string, tag: string, o: Partial<Item> = {}): Item {
  const it: Item = { id: s.nextId++, kind, spell, lost: 0, tag, holder: -1, pinned: false, used: s.t, links: 0, born: s.t, ...o };
  s.items.push(it);
  return it;
}

export function describe(s: State, it: Item): string | null {
  for (const h of hooks()) {
    const d = h.describe?.(s, it);
    if (d) return d;
  }
  const base = it.tag.startsWith('qty:') ? 'qty' : it.tag;
  const xs = DESC[base];
  return xs ? vary(xs, it.id) : null;
}

/** A new or refreshed entry, entered by a player tap. */
export function addEntry(s: State, tag: string, spell?: string, o: Partial<Item> = {}): Item {
  if (tag !== 'marks' && tag !== 'name') {
    const have = s.items.find((it) => it.tag === tag && it.kind === 'entry');
    if (have) {
      have.used = s.t;
      const d = describe(s, have);
      if (d) say(s, d);
      return have;
    }
  }
  const it = newItem(s, 'entry', spell ?? ENTRY_NAME[tag] ?? tag, tag, o);
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  s.lastNew = s.t;
  log(s, 'entry', { tag });
  const d = describe(s, it);
  if (d) say(s, d);
  return it;
}

// ---------- quantities and tallies

export function qtyValue(s: State, q: QtyKey): number {
  if (q === 'band') return s.people.filter((p) => p.alive).length;
  if (q === 'nights') return Math.max(0, Math.floor((s.t - s.bandStart + C.NIGHT) / C.DAY));
  return s.supply[q];
}
export function word(q: QtyKey, v: number): string {
  const at = WORD_AT[q];
  let w = 0;
  for (let k = 0; k < at.length; k++) if (v >= at[k]) w = k;
  return WORDS[w];
}
export function bestVerb(s: State, key: string): Item | null {
  let best: Item | null = null;
  for (const it of s.items) {
    if (it.kind !== 'verb' || it.verb !== key || !it.truth || it.writing !== undefined) continue;
    if (!best || strength(it) > strength(best)) best = it;
  }
  return best;
}
export function strength(it: Item): number {
  return glyphs(visible(it)).length - glyphs(it.canon ?? it.spell).length;
}
export function tallyReach(s: State): number {
  const v = bestVerb(s, 'count');
  if (!v) return -1;
  const k = strength(v);
  return k < 0 ? C.TALLY_REACH_WEAK : k > 0 ? C.TALLY_REACH_STRONG : C.TALLY_REACH;
}
export function tallies(s: State, n: number): string {
  const h = bestVerb(s, 'hands');
  if (!h) return '|'.repeat(n);
  const five = strength(h) < 0 ? '||||/' : '\u{1D378}';
  return five.repeat(Math.floor(n / 5)) + '|'.repeat(n % 5);
}
export function qtyShown(s: State, q: QtyKey): string {
  const v = qtyValue(s, q);
  if (s.tallied[q]) {
    const reach = tallyReach(s);
    if (reach >= 0 && v <= reach) return v === 0 ? WORDS[0] : tallies(s, v);
  }
  return word(q, v);
}
export function qtySpell(s: State, q: QtyKey): string {
  const n = QTY_NOUN[q];
  return n ? `${qtyShown(s, q)} ${n}` : qtyShown(s, q);
}
export function refreshQty(s: State): void {
  for (const it of s.items) {
    if (!it.tag.startsWith('qty:')) continue;
    const sp = qtySpell(s, it.tag.slice(4) as QtyKey);
    if (sp !== it.spell) it.spell = sp; // lost letters stay lost
  }
}

// ---------- people

const PREFER: Record<TaskKind, number[]> = {
  cut: [0, 1, 2, 4, 8, 11, 9, 10],
  carry: [5, 6, 9, 8],
  bury: [5, 6, 9],
  relight: [3, 0, 10],
  fire: [3, 6, 4],
  teach: [7, 10, 3],
  rite: [7, 10, 8, 11],
  use: [4, 8, 9, 6],
};

export function freePerson(s: State, kind: TaskKind, exclude = -1): Person | null {
  const free = s.people.filter((p) => p.alive && !p.task && p.id !== exclude);
  if (!free.length) return null;
  for (const k of PREFER[kind]) {
    const p = free.find((q) => q.id % 12 === k && !q.appeared);
    if (p) return p;
  }
  const fresh = free.find((p) => !p.appeared);
  if (fresh && kind === 'cut') return fresh;
  const seen = free.filter((p) => p.appeared);
  if (!seen.length) return free[0];
  return seen.reduce((a, b) => (b.busy < a.busy ? b : a));
}

export function appear(s: State, p: Person): void {
  if (p.appeared) return;
  p.appeared = true;
  p.seat = s.people.filter((q) => q.appeared).length - 1;
  newItem(s, 'person', p.role, 'person', { person: p.id, holder: p.id });
  s.fx.push({ t: s.t, k: 'appear', id: p.id });
  log(s, 'person', { role: p.role });
  if (s.band === 0 && p.id === 2) {
    // the keeper of nights carries the notched bone
    newItem(s, 'entry', 'cut bone', 'cutbone', { holder: p.id, pinned: true });
    log(s, 'entry', { tag: 'cutbone' });
  }
}

export function assign(s: State, p: Person, kind: TaskKind, col: number, dur: number, item?: number): void {
  p.task = { kind, col, until: s.t + dur, item };
  p.col = col;
  p.busy += dur;
  appear(s, p);
}

export function freeSlotPerson(s: State, prefer = -1): Person | null {
  const ok = (p: Person) => p.alive && p.appeared && holds(s, p.id).length < C.HOLD_SLOTS;
  const pp = s.people.find((p) => p.id === prefer);
  if (pp && ok(pp)) return pp;
  return s.people.find(ok) ?? null;
}

// ---------- forgetting and the ground

export function toFragment(s: State, it: Item, col: number): void {
  const f: Fragment = {
    id: s.nextId++, kind: it.kind, spell: it.spell, tag: it.tag, verb: it.verb, truth: it.truth, canon: it.canon, rite: it.rite, t: s.t,
  };
  s.frags.push(f);
  const ch = (it.spell.replace(/[^a-z]/g, '') || 'x').charCodeAt(0);
  pushDown(s, col, 0, M.FALLEN, { frag: f.id, ch, wet: 0 });
}

export function removeItem(s: State, it: Item): void {
  s.items = s.items.filter((x) => x !== it);
  if (it.pinned && it.kind !== 'person' && it.tag !== 'cutbone') s.pinsLeft = Math.min(C.PINS, s.pinsLeft + 1);
}

export function sink(s: State, it: Item): void {
  toFragment(s, it, C.HEARTH_COL);
  removeItem(s, it);
  s.fx.push({ t: s.t, k: 'sink', id: it.id });
  say(s, vary(LINES.sunk, it.id));
  log(s, 'forget', { tag: it.tag, kind: it.kind });
}

export function salience(it: Item): number {
  return it.used + it.links * C.SALIENCE_PER_LINK;
}

export function overflow(s: State): void {
  if (!C.DANGER) return;
  if (s.t % C.OVERFLOW_EVERY !== 0) return;
  if (used(s) <= capacity(s)) return;
  let worst: Item | null = null;
  for (const it of s.items) {
    if (it.kind === 'person' || it.pinned || it.writing !== undefined) continue;
    if (!worst || salience(it) < salience(worst) || (salience(it) === salience(worst) && it.id < worst.id)) worst = it;
  }
  if (!worst) return;
  loseLetter(s, worst);
}

export function loseLetter(s: State, it: Item): void {
  it.lost++;
  s.fx.push({ t: s.t, k: 'lose', id: it.id });
  if (glyphs(visible(it)).length === 0) sink(s, it);
}

export function nightfallFade(s: State, dayStart: number): void {
  if (!danger(s)) return;
  for (const it of [...s.items]) {
    const fades = (it.kind === 'entry' && !it.pinned) || (it.kind === 'verb' && it.holder < 0 && !it.pinned);
    if (fades && it.used < dayStart) loseLetter(s, it);
  }
}

export function kill(s: State, p: Person, cause: string, warn: number): void {
  if (!p.alive) return;
  appear(s, p);
  p.alive = false;
  p.died = s.t;
  p.task = null;
  p.fever = -1;
  const col = p.col;
  const mine = s.items.filter((it) => it.holder === p.id);
  // the copy someone was teaching them goes too; so does anything being written to them
  for (const it of mine) if (it.kind !== 'person') toFragment(s, it, col);
  const self = mine.find((it) => it.kind === 'person');
  if (self) toFragment(s, self, col);
  for (const it of mine) removeItem(s, it);
  for (const q of s.people) if (q.task?.kind === 'teach' && q.task.item !== undefined && !s.items.some((it) => it.id === q.task!.item)) q.task = null;
  s.still = C.DEATH_STILL;
  s.fx.push({ t: s.t, k: 'death', id: p.id, col, cause });
  say(s, deathLine(p.role, s.t));
  log(s, 'death', { cause, role: p.role, warn, col });
  for (const h of hooks()) h.death?.(s, p, col);
  if (!s.people.some((q) => q.alive)) {
    s.extinct = true;
    s.fx.push({ t: s.t, k: 'say', text: vary(LINES.extinct, s.t) });
    log(s, 'extinct');
  }
}

/** Dig a fallen item back up: corrupted, more with every day it lay there. */
export function recover(s: State, col: number, row: number): void {
  const g = s.g;
  const i = idx(col, row);
  const f = s.frags.find((x) => x.id === g.frag[i]);
  g.mat[i] = M.SOIL;
  g.frag[i] = -1;
  if (!f) return;
  s.frags = s.frags.filter((x) => x !== f);
  for (const h of hooks()) if (h.recover?.(s, f, col, row)) return;
  const days = Math.floor((s.t - f.t) / C.DAY);
  const p = C.RECOVER_P + C.RECOVER_P_PER_DAY * days;
  let out = '';
  for (const ch of f.spell) {
    if (ch !== ' ' && chance(s, p)) {
      if (chance(s, 0.5)) out += ch + ch;
    } else out += ch;
  }
  if (!out.trim()) out = f.spell.slice(0, 1);
  if (!clean(out)) out = f.spell;
  const kind = f.kind === 'person' ? 'entry' : f.kind;
  const tag = f.kind === 'person' ? 'name' : f.tag;
  const it = newItem(s, kind, out, tag, { verb: f.verb, truth: f.truth, canon: f.canon, rite: f.rite });
  s.fx.push({ t: s.t, k: 'new', id: it.id });
  s.lastNew = s.t;
  log(s, 'recover', { tag });
  say(s, vary(LINES.recovered, it.id));
}

export function personItem(s: State, pid: number): Item | undefined {
  return s.items.find((it) => it.kind === 'person' && it.person === pid);
}

const BAD = ['cunt', 'shit', 'fuck', 'cock', 'dick', 'piss', 'twat', 'slut', 'whore', 'fag', 'nig', 'rape', 'tits', 'arse', 'ass'];
export function clean(text: string): boolean {
  const t = text.replace(/ /g, '');
  return !BAD.some((w) => t.includes(w));
}

export function randomLetterMutation(s: State, text: string, dir: number): string {
  for (let k = 0; k < 12; k++) {
    const out = mutateOnce(s, text, dir);
    if (clean(out)) return out;
  }
  return text;
}

function mutateOnce(s: State, text: string, dir: number): string {
  const spots: number[] = [];
  for (let k = 0; k < text.length; k++) if (text[k] !== ' ') spots.push(k);
  if (!spots.length) return text;
  const k = spots[int(s, spots.length)];
  return dir > 0 ? text.slice(0, k + 1) + text[k] + text.slice(k + 1) : text.slice(0, k) + text.slice(k + 1);
}
