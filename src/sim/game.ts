import { C } from '../config/era1.ts';
import { LINES, ROLES, ROLES_LATER, TAKE, vary } from '../text/era1.ts';
import { hooks } from './hooks.ts';
import {
  adopt, arrange, breakRite, cutBand, cutDepthFor, cutPatch, dawnRites, dropHyp, fence, habit, isNight, judge, link, runRites,
  noteItem, patchCols, placeFire, riteRuns, run, startTest, usable, useVerb,
} from './hyp.ts';
import {
  addEntry, appear, assign, danger, freePerson, freeSlotPerson, holds, inGrace, kill, log, newItem, nightfallFade, overflow,
  randomLetterMutation, recover, refreshQty, removeItem, say, toFragment,
} from './mind.ts';
import { chance, int } from './rng.ts';
import { M, type Action, type Item, type Person, type State } from './types.ts';
import {
  cutRows, emptyGrid, genWorld, idx, isLand, pullUp, pushDown, raining, regrow, RIVER_COL, settle, stepHeat,
  stepMaterials, stepSmell, stepWet, surfaceRot,
} from './world.ts';

export const VERSION = 2;
const H = C.HEARTH_COL;
const phase = (t: number) => ((t % C.DAY) + C.DAY) % C.DAY;
const dusk = C.DAY - C.NIGHT;

function makePeople(s: State, roles: readonly string[]): void {
  s.people = roles.map((role, id) => {
    const home = H - C.CAMP_SPREAD + (id % (2 * C.CAMP_SPREAD + 1));
    return { id, role, alive: true, appeared: false, col: home, home, task: null, busy: 0, fever: -1, died: -1, seat: -1 };
  });
}

export function createGame(seed: number, director = true): State {
  const s: State = {
    v: VERSION, era: 1, medium: 'pebble', seed, rng: seed >>> 0, drng: (seed ^ 0x9e3779b9) >>> 0, t: 0, n: 0, still: 0,
    g: emptyGrid(), fires: [], smell: new Array(C.COLS).fill(0), wind: 1, rainAt: -1000, rainedDay: -1, eyes: [], pile: null,
    people: [], band: 0, items: [], frags: [], supply: { food: C.START_FOOD, bark: C.START_BARK, flint: C.START_FLINT },
    hungry: false, hungerStreak: 0, cut: null, cuts: 0, hyp: null, test: null, tallied: {}, pinsLeft: C.PINS,
    rootHarvest: new Array(C.COLS).fill(0), rootFull: new Array(C.COLS).fill(0),
    habits: { dusk: [], dawn: [], dawnCutDay: -1, lastDawnCol: {} }, riteDone: [], campSmellSince: -1, ended: -1, nextId: 1,
    log: [], fx: [], inputs: [], dirOn: director, dirCount: 0, sealed: {}, lastNew: 0, seenKinds: [],
    met: {}, bandStart: 0, extinct: false, lastDuskCol: {}, hungerWarn: -1, drift: [],
  };
  makePeople(s, ROLES);
  s.fires.push({ col: H, kind: 'hearth', lit: true, until: Number.MAX_SAFE_INTEGER, fuelAt: C.HEARTH_BURN_EVERY, seen: false, fed: -1, item: -1 });
  genWorld(s);
  dawn(s);
  return s;
}

export const hearth = (s: State) => s.fires.find((f) => f.kind === 'hearth')!;
export const dayOf = (s: State) => Math.floor(s.t / C.DAY);

export function reachOf(s: State, f: (typeof s.fires)[number]): number {
  let base: number = f.kind === 'hearth' ? (isNight(s) ? C.HEARTH_NIGHT_REACH : C.CARRIED_REACH) : C.CARRIED_REACH;
  for (const h of hooks()) if (h.reach) base = h.reach(s, f, base);
  return base;
}
export function guarded(s: State, col: number): boolean {
  return s.fires.some((f) => f.lit && Math.abs(f.col - col) <= reachOf(s, f));
}

// ---------- the day

function dawn(s: State): void {
  for (const p of s.people) p.busy = 0;
  s.eyes = [];
  s.wind = chance(s, 0.5) ? 1 : -1;
  s.rainAt = s.t === 0 ? -1000 : s.t + int(s, C.DAY - C.RAIN_LEN);
  s.fx.push({ t: s.t, k: 'dawn' });
  if (s.t > 0) for (let k = 0; k < C.DEADFALL; k++) {
    const c = int(s, RIVER_COL);
    if (c !== H) pushDown(s, c, 0, M.BARK, { wet: 0 });
  }
  if (s.extinct) newBand(s);
  dawnRites(s);
  const dawnRite = s.items.find((it) => it.rite?.startsWith('dawn:'));
  if (dawnRite && riteRuns(s, dawnRite)) {
    const col = s.lastDuskCol[dawnRite.rite!];
    if (col !== undefined && canCut(s, col)) cut(s, col, C.CUT_DEPTH, true);
  }
}

function newBand(s: State): void {
  for (const it of [...s.items]) {
    if (it.kind !== 'person') toFragment(s, it, H);
    removeItem(s, it);
  }
  s.items = [];
  s.band++;
  makePeople(s, ROLES_LATER);
  s.supply = { food: C.START_FOOD, bark: C.START_BARK, flint: C.START_FLINT };
  s.hungry = false;
  s.hungerStreak = 0;
  s.tallied = {};
  s.pinsLeft = C.PINS;
  s.hyp = null;
  s.test = null;
  s.pile = null;
  s.extinct = false;
  s.bandStart = s.t;
  s.met = {};
  const h = hearth(s);
  h.lit = true;
  h.fuelAt = s.t + C.HEARTH_BURN_EVERY;
  for (const hk of hooks()) hk.extinct?.(s);
  say(s, vary(LINES.arrive, s.band));
  log(s, 'arrive', { band: s.band });
}

function meal(s: State, atDusk: boolean): void {
  if (!s.people.some((p) => p.alive)) return;
  if (s.pile) dropPile(s, H + 1);
  if (s.supply.food >= C.MEAL_FOOD) {
    s.supply.food -= C.MEAL_FOOD;
    s.met.food = true;
    if (s.hungry) say(s, vary(LINES.fed, s.t));
    s.hungry = false;
    s.hungerStreak = 0;
  } else if (!C.DANGER) {
    // nobody goes hungry in this slice: meals are flavour and the source of scraps
    s.supply.food = 0;
    s.met.food = true;
  } else {
    s.supply.food = 0;
    s.met.food = true;
    s.hungerStreak++;
    if (!s.hungry) {
      s.hungry = true;
      say(s, vary(LINES.hungry, s.t));
      log(s, 'warn', { cause: 'hunger' });
      s.hungerWarn = s.t;
    }
    if (s.hungerStreak >= 2 && danger(s)) {
      const seen = s.people.filter((p) => p.alive && p.appeared);
      const alive = seen.length ? seen : s.people.filter((p) => p.alive);
      const p = alive.reduce((a, b) => (b.busy > a.busy ? b : a));
      kill(s, p, 'hunger', s.hungerWarn);
      s.hungerWarn = s.t;
    }
  }
  // the band keeps its own scraps until the player has found their feet
  if ((s.kept ?? 0) < C.PILES_AFTER_KEPT && s.t - s.bandStart < C.DAY) return;
  const rot: number[] = [];
  for (let k = 0; k < C.PILE_ROT; k++) rot.push(chance(s, C.PILE_SEEDY) ? 1 : 0);
  s.pile = { rot, bone: C.PILE_BONE, born: s.t, dusk: atDusk };
  s.fx.push({ t: s.t, k: 'pile' });
  if (atDusk) {
    const rite = s.items.find((it) => it.rite?.startsWith('dusk:'));
    if (rite && riteRuns(s, rite)) {
      const dest = rite.rite!.slice(5) as 'pit' | 'bury' | 'fire' | 'river';
      waste(s, dest, s.lastDuskCol[rite.rite!] ?? H + 3, true);
    }
  }
}

function dropPile(s: State, col: number): void {
  const p = s.pile!;
  s.pile = null;
  for (let k = 0; k < p.bone; k++) pushDown(s, col, 0, M.BONE, { waste: 1, wet: 0 });
  for (const seedy of p.rot) pushDown(s, col, 0, M.ROT, { waste: 1, seedy, wet: 1 });
  log(s, 'waste', { dest: 'camp', col });
}

// ---------- tick

export function tick(s: State): void {
  if (s.ended >= 0) return;
  s.n++;
  if (s.still > 0) {
    s.still--; // stillness passes in ticks, not world time
    return;
  }
  if (s.test && s.test.phase === 'run') {
    testStep(s);
    return;
  }
  if (s.test && (s.test.phase === 'fence' || s.test.phase === 'arrange')) {
    // the world waits while the band sets up an experiment; only the hands move
    for (const p of s.people) if (p.task && p.task.until > s.t) p.task.until--;
    tasks(s);
    observe(s);
    return;
  }
  s.t++;
  const ph = phase(s.t);
  if (ph === 0) dawn(s);
  stepHeat(s);
  stepWet(s);
  if (s.t === s.rainAt && s.drift.length) {
    // the river gives back what it was given, on the bank, when the water rises
    for (const d of s.drift) pushDown(s, RIVER_COL - 1, 0, d.m, { waste: 1, seedy: d.seedy, wet: 2 });
    s.drift = [];
    log(s, 'washup');
  }
  stepMaterials(s);
  if (ph === 7) settle(s);
  if (s.t % 20 === 0) regrow(s);
  stepSmell(s);
  fires(s);
  tasks(s);
  if (ph === C.MEAL_MORNING) meal(s, false);
  if (ph === dusk) {
    nightfallFade(s, s.t - dusk);
    meal(s, true);
    runRites(s, true);
  }
  if (s.cut && s.t - s.cut.opened >= C.CUT_OPEN_FOR) s.cut = null;
  fever(s);
  wolves(s);
  refreshQty(s);
  overflow(s);
  observe(s);
  for (const h of hooks()) h.tick?.(s);
}

function testStep(s: State): void {
  const t = s.test!;
  const cols = new Set<number>([...patchCols(t.test), ...patchCols(t.ctrl)]);
  const clock0 = t.clock;
  for (let k = 0; k < C.TEST_SPEED; k++) {
    const clock = clock0 + k;
    stepHeat(s, false, cols, clock);
    stepWet(s, cols, clock, false);
    stepMaterials(s, cols, clock);
  }
  t.clock = clock0 + C.TEST_SPEED;
  for (const c of cols) see(s, c, 0); // the surface is always in view
  t.runLeft--;
  if (t.runLeft <= 0) {
    t.phase = 'cut';
    s.fx.push({ t: s.t, k: 'ran' });
  }
}

function fires(s: State): void {
  const h = hearth(s);
  if (h.lit && s.t >= h.fuelAt && s.people.some((p) => p.alive)) {
    if (s.supply.bark > 0) {
      s.supply.bark--;
      s.met.bark = true;
      h.fuelAt = s.t + C.HEARTH_BURN_EVERY;
    } else if (!C.DANGER) {
      h.fuelAt = s.t + C.HEARTH_BURN_EVERY; // the hearth dims but never goes out
    } else {
      h.lit = false;
      say(s, vary(LINES.hearthOut, s.t));
      log(s, 'hearthOut');
    }
  }
  for (const f of s.fires) if (f.kind === 'carried' && f.lit && s.t >= f.until) f.lit = false;
  s.fires = s.fires.filter((f) => f.kind === 'hearth' || f.lit);
}

function tasks(s: State): void {
  for (const p of s.people) {
    const k = p.task;
    if (!k || !p.alive || s.t < k.until) continue;
    p.task = null;
    p.col = p.home;
    if (k.kind === 'relight') {
      const h = hearth(s);
      if (s.supply.flint > 0 && s.supply.bark > 0) {
        s.supply.flint--;
        s.supply.bark--;
        h.lit = true;
        h.fuelAt = s.t + C.HEARTH_BURN_EVERY;
        say(s, vary(LINES.relit, s.t));
      }
    } else if (k.kind === 'fire') {
      placeFire(s, s.items.find((it) => it.id === k.item), k.col);
    } else if (k.kind === 'teach' && k.item !== undefined) {
      const it = s.items.find((x) => x.id === k.item);
      if (it && it.writing !== undefined) {
        it.writing = undefined;
        if (it.mutate) say(s, vary(it.mutate > 0 ? LINES.mutateUp : LINES.mutateDown, it.id));
        s.fx.push({ t: s.t, k: 'taught', id: it.id });
      }
    }
  }
}

function campSmell(s: State): number {
  let m = 0;
  for (let c = H - C.CAMP_SPREAD; c <= H + C.CAMP_SPREAD; c++) m = Math.max(m, s.smell[c]);
  return m;
}

function fever(s: State): void {
  const over = campSmell(s) > C.SMELL_FEVER && danger(s);
  if (over && s.campSmellSince < 0) {
    s.campSmellSince = s.t;
    say(s, vary(LINES.smellCamp, s.t));
    log(s, 'warn', { cause: 'fever' });
  }
  if (!over) {
    s.campSmellSince = -1;
    for (const p of s.people)
      if (p.fever >= 0) {
        p.fever = -1;
        say(s, vary(LINES.feverGone, s.t));
      }
    return;
  }
  const sick = s.people.find((p) => p.alive && p.fever >= 0);
  if (!sick) {
    if (s.t - s.campSmellSince >= C.FEVER_ONSET) {
      const atCamp = s.people.filter((p) => p.alive && Math.abs(p.col - H) <= C.CAMP_SPREAD);
      if (!atCamp.length) return;
      const p = atCamp.reduce((a, b) => (s.smell[b.col] > s.smell[a.col] ? b : a));
      p.fever = s.t;
      appear(s, p);
      say(s, vary(LINES.fever, s.t));
      log(s, 'warn', { cause: 'fever-onset' });
    }
  } else if (s.t - sick.fever >= C.FEVER_KILL) {
    kill(s, sick, 'fever', s.campSmellSince);
    s.campSmellSince = s.t; // the smell is still here: the next one starts counting now
  }
}

function wolves(s: State): void {
  if (!isNight(s) || !C.DANGER) {
    s.eyes = [];
    return;
  }
  const alive = s.people.filter((p) => p.alive);
  if (!alive.length) return;
  const rot = inGrace(s) ? [] : surfaceRot(s);
  if (s.t % 4 === 0 && rot.length && s.eyes.length < C.EYES_MAX) {
    const target = rot.find((c) => !s.eyes.some((e) => e.target === c));
    if (target !== undefined) {
      const near = (c: number) => Math.min(...alive.map((p) => Math.abs(p.col - c)));
      const edges = target < H ? [0, RIVER_COL - 1] : [RIVER_COL - 1, 0];
      const spawn = edges.find((c) => near(c) >= C.EYES_MIN_DIST && !guarded(s, c));
      if (spawn !== undefined && !s.eyes.some((e) => e.col === spawn)) {
        s.eyes.push({ id: s.nextId++, col: spawn, spawn: s.t, next: s.t + C.EYES_STEP, target });
        say(s, vary(LINES.eyes, s.t));
        log(s, 'warn', { cause: 'wolves' });
      }
    }
  }
  for (const e of s.eyes) {
    if (!rot.includes(e.target) && rot.length) e.target = rot.reduce((a, b) => (Math.abs(b - e.col) < Math.abs(a - e.col) ? b : a));
    if (s.t >= e.next) {
      e.next = s.t + C.EYES_STEP;
      const step = Math.sign(e.target - e.col);
      const to = e.col + step;
      if (step !== 0 && !guarded(s, to)) e.col = to;
    }
    if (s.t - e.spawn >= C.EYES_MIN_WARN) {
      const victim = s.people.find((p) => p.alive && p.col === e.col);
      if (victim) {
        kill(s, victim, 'wolves', e.spawn);
        e.target = -99;
        e.col = -99;
      }
    }
  }
  s.eyes = s.eyes.filter((e) => e.col >= 0);
}

const UNFAMILIAR: number[] = [M.MARK, M.TAR, M.CHAR, M.SPROUT, M.FALLEN];

function see(s: State, c: number, r: number): void {
  const i = idx(c, r);
  const g = s.g;
  g.sMat[i] = g.mat[i];
  g.sCh[i] = g.ch[i];
  g.sT[i] = s.t;
  const m = g.mat[i];
  if ((UNFAMILIAR.includes(m) || m >= 32) && !s.seenKinds.includes(m)) {
    s.seenKinds.push(m);
    s.lastNew = s.t;
    log(s, 'seen', { mat: m });
  }
}

function observe(s: State): void {
  const cut = s.cut;
  if (cut) {
    const rows = cutRows(s);
    for (let r = 0; r <= rows; r++) see(s, cut.col, r);
    for (const c of [cut.col - 1, cut.col + 1]) if (c >= 0 && c < C.COLS) see(s, c, 0);
  }
  const night = isNight(s);
  for (let c = 0; c < C.COLS; c++) {
    const lit = s.fires.some((f) => f.lit && Math.abs(f.col - c) <= 2);
    const byPerson = s.people.some((p) => p.alive && p.appeared && Math.abs(p.col - c) <= 1);
    if (night ? lit && byPerson : byPerson || (lit && s.fires.some((f) => f.seen && Math.abs(f.col - c) <= 2))) see(s, c, 0);
  }
  for (const f of s.fires) if (!f.seen && s.g.sT[idx(f.col, 0)] >= 0) f.seen = true;
}

// ---------- actions

export function freeOf(s: State): Person | null {
  return freePerson(s, 'cut');
}

function nightOk(s: State, col: number): boolean {
  return !isNight(s) || s.fires.some((f) => f.lit && Math.abs(f.col - col) <= C.NIGHT_CUT_REACH);
}

export function canCut(s: State, col: number): boolean {
  return isLand(col) && (!s.test || s.test.phase === 'arrange') && nightOk(s, col) && !!freePerson(s, 'cut');
}

function cut(s: State, col: number, depth: number, auto = false): void {
  if (!canCut(s, col)) return;
  const p = freePerson(s, 'cut')!;
  s.cut = null;
  // spoil: take soil from the cut, throw it on both sides
  let taken = 0;
  for (let r = depth; r >= 1 && taken < C.SPOIL_CELLS; r--) {
    const m = s.g.mat[idx(col, r)];
    if (m === M.SOIL || m === M.OLD) {
      pullUp(s, col, r);
      taken++;
    }
  }
  for (const c of [col - 1, col + 1])
    if (isLand(c)) {
      see(s, c, 0); // what the spoil lands on is seen as it is covered
      pushDown(s, c, 0, M.SOIL, { wet: s.g.wet[idx(c, 0)] });
    }
  s.fx.push({ t: s.t, k: 'spoil', cols: [col - 1, col + 1].filter(isLand) });
  for (const h of hooks()) if (h.maxDepth) depth = h.maxDepth(s, col, depth);
  s.cut = { col, depth, opened: s.t, person: p.id, n: ++s.cuts, marks: -1 };
  assign(s, p, 'cut', col, C.CUT_TIME);
  log(s, 'cut', { col, depth });
  if (!auto && phase(s.t) < dusk && s.habits.dawnCutDay !== dayOf(s)) {
    s.habits.dawnCutDay = dayOf(s);
    habit(s, 'dawn', cutBand(col), col);
  }
  for (const h of hooks()) h.cut?.(s, col);
}

function take(s: State, col: number, row: number): void {
  const c = s.cut;
  if (!c || c.col !== col || row > cutRows(s) || row < 0) return;
  for (const h of hooks()) if (h.take?.(s, col, row)) return;
  const i = idx(col, row);
  if ([M.ROOT, M.BARK, M.FLINT, M.MARK, M.TAR, M.CHAR, M.SPROUT, M.FALLEN, M.ROT].includes(s.g.mat[i] as never)) s.kept = (s.kept ?? 0) + 1;
  const g = s.g;
  const m = g.mat[i];
  const n = s.t + col * 7 + row;
  if (m === M.ROOT && g.waste[i] === 2 && s.ended < 0) {
    // the first food grown on purpose
    s.supply.food++;
    g.mat[i] = M.SOIL;
    g.waste[i] = 0;
    s.ended = s.t;
    s.fx.push({ t: s.t, k: 'end' });
    log(s, 'end');
    g.sMat[i] = g.mat[i];
    return;
  }
  if (m === M.ROOT) {
    s.supply.food++;
    g.waste[i] = 0;
    s.met.food = true;
    s.rootHarvest[col] = s.t;
    g.mat[i] = M.SOIL;
    say(s, vary(TAKE.roots, n));
  } else if (m === M.BARK) {
    s.supply.bark++;
    s.met.bark = true;
    g.mat[i] = M.SOIL;
    say(s, vary(TAKE.bark, n));
  } else if (m === M.FLINT) {
    s.supply.flint++;
    s.met.flint = true;
    g.mat[i] = M.SOIL;
    say(s, vary(TAKE.flint, n));
  } else if (m === M.MARK) {
    const letter = String.fromCharCode(g.ch[i]);
    g.mat[i] = M.SOIL;
    const have = s.items.find((it) => it.id === c.marks);
    if (have) {
      have.spell = have.spell.slice(0, have.spell.length - have.lost) + letter;
      have.lost = 0;
      have.used = s.t;
      s.fx.push({ t: s.t, k: 'new', id: have.id });
    } else {
      const it = addEntry(s, 'marks', letter, { cut: c.n });
      c.marks = it.id;
    }
  } else if (m === M.TAR) addEntry(s, 'black', undefined, { col });
  else if (m === M.CHAR) addEntry(s, 'coldwood', undefined, { col });
  else if (m === M.SPROUT) addEntry(s, 'green', undefined, { col });
  else if (m === M.FALLEN) recover(s, col, row);
  else if (m === M.ROT && !s.pile) {
    s.pile = { rot: [g.seedy[i]], bone: 0, born: s.t, dusk: false };
    g.mat[i] = M.SOIL;
    g.waste[i] = 0;
    s.fx.push({ t: s.t, k: 'pickup' });
  }
  g.sMat[i] = g.mat[i];
}

export type Dest = 'pit' | 'bury' | 'fire' | 'river';
function waste(s: State, dest: Dest, col: number, auto = false): void {
  const pile = s.pile;
  if (!pile) return;
  const kind = dest === 'bury' ? 'bury' : 'carry';
  const p = freePerson(s, kind);
  if (!p) return;
  if ((dest === 'pit' || dest === 'bury') && !isLand(col)) return;
  s.pile = null;
  const units = pile.rot.length + pile.bone;
  if (dest === 'pit') {
    assign(s, p, 'carry', col, C.CARRY_PIT);
    for (let k = 0; k < pile.bone; k++) pushDown(s, col, 0, M.BONE, { waste: 1, wet: 0 });
    for (const seedy of pile.rot) pushDown(s, col, 0, M.ROT, { waste: 1, seedy, wet: 1 });
  } else if (dest === 'bury') {
    assign(s, p, 'bury', col, C.BURY_TIME);
    for (let k = 0; k < pile.bone; k++) pushDown(s, col, C.BURY_ROW, M.BONE, { wet: 1 });
    for (const seedy of pile.rot) pushDown(s, col, C.BURY_ROW, M.ROT, { seedy, wet: 1 });
  } else if (dest === 'fire') {
    const h = hearth(s);
    assign(s, p, 'carry', H, C.CARRY_FIRE);
    if (h.lit) {
      h.fuelAt += C.HEARTH_BURN_EVERY / 2;
      h.fed = s.t;
      pushDown(s, H, 0, M.ASH, { wet: 0 });
    } else pushDown(s, H, 0, M.ROT, { waste: 1, seedy: 0, wet: 1 });
  } else {
    assign(s, p, 'carry', RIVER_COL - 1, C.CARRY_RIVER);
    s.drift.push(...pile.rot.map((seedy) => ({ m: M.ROT, seedy })), ...Array.from({ length: pile.bone }, () => ({ m: M.BONE, seedy: 0 })));
  }
  for (const h of hooks()) h.waste?.(s, dest, col, units);
  log(s, 'waste', { dest, col, auto });
  if (pile.dusk && !auto) habit(s, 'dusk', dest, col);
}

function teach(s: State, it: Item, target: Person): void {
  if (it.kind !== 'verb' || it.writing !== undefined) return;
  if (!target.alive || !target.appeared || target.task || target.id === it.holder) return;
  if (holds(s, target.id).length >= C.HOLD_SLOTS) return;
  const holder = s.people.find((p) => p.id === it.holder);
  const teacher = holder && holder.alive && !holder.task ? holder : freePerson(s, 'teach', target.id);
  if (!teacher || teacher.id === target.id) return;
  let spell = it.spell.slice(0, it.spell.length - it.lost);
  let mutate = 0;
  if (C.DANGER && int(s, C.MUTATE_ONE_IN) === 0) {
    mutate = chance(s, 0.5) ? 1 : -1;
    spell = randomLetterMutation(s, spell, mutate);
  }
  const copy = newItem(s, 'verb', spell, it.tag, {
    verb: it.verb, truth: it.truth, canon: it.canon, holder: target.id, writing: s.t + C.TEACH_TIME, mutate,
  });
  assign(s, teacher, 'teach', teacher.home, C.TEACH_TIME, copy.id);
  assign(s, target, 'teach', target.home, C.TEACH_TIME, copy.id);
  it.used = s.t;
  log(s, 'teach', { mutate });
}

function pin(s: State, it: Item): void {
  if (s.pinsLeft <= 0 || it.pinned || it.kind === 'person') return;
  if (it.holder < 0) {
    const p = freeSlotPerson(s);
    if (!p) return;
    it.holder = p.id;
  }
  it.pinned = true;
  s.pinsLeft--;
  it.used = s.t;
}

function unpin(s: State, it: Item): void {
  if (!it.pinned || it.tag === 'cutbone') return;
  it.pinned = false;
  s.pinsLeft++;
  if (it.kind === 'entry') it.holder = -1;
}

/** Lay a supply on the surface of a fenced patch. The experiment is built by hand. */
function lay(s: State, q: 'bark' | 'food' | 'soil', col: number): void {
  const t = s.test;
  if (!t || t.phase !== 'arrange' || !isLand(col)) return;
  if (Math.abs(col - t.test) > 1 && Math.abs(col - t.ctrl) > 1) return;
  if (q !== 'soil' && s.supply[q] < 1) return;
  const p = freePerson(s, 'carry');
  if (!p) return;
  if (q !== 'soil') s.supply[q]--;
  assign(s, p, 'carry', col, 2);
  if (q === 'soil') pushDown(s, col, 0, M.SOIL, { wet: s.g.wet[idx(col, 0)] });
  else if (q === 'bark') pushDown(s, col, 0, M.BARK, { wet: 0 });
  else pushDown(s, col, 0, M.ROT, { wet: 1, seedy: chance(s, C.LAY_SEEDY) ? 1 : 0 });
  if (Math.abs(col - t.test) <= 1) t.placed++;
  (t.laid ??= []).push({ q, col });
  log(s, 'lay', { q, col });
}

/** Someone carries water from the river and pours it on a column. */
function water(s: State, col: number): void {
  if (!isLand(col)) return;
  const p = freePerson(s, 'carry');
  if (!p) return;
  assign(s, p, 'carry', col, C.CARRY_RIVER);
  for (let r = 0; r < 3; r++) s.g.wet[idx(col, r)] = C.WET_MAX;
  log(s, 'water', { col });
}

function relight(s: State): void {
  const h = hearth(s);
  if (h.lit || s.supply.flint < 1 || s.supply.bark < 1) return;
  if (s.people.some((p) => p.task?.kind === 'relight')) return;
  const p = freePerson(s, 'relight');
  if (p) assign(s, p, 'relight', H, C.RELIGHT_TIME);
}

/** Apply one player action. Returns false when the game ignored it. */
export function act(s: State, a: Action): boolean {
  if (s.ended >= 0 || s.still > 0 || s.test?.phase === 'run') return false;
  const before = JSON.stringify([s.items.length, s.cut?.n, s.hyp?.text, s.test?.phase, s.pile?.born, s.nextId, s.supply]);
  const find = (id: number) => s.items.find((it) => it.id === id);
  switch (a.a) {
    case 'cut': {
      if (s.test?.phase === 'fence') fence(s, a.col);
      else if (s.test?.phase === 'cut' || s.test?.phase === 'judge') {
        const t = s.test;
        if (patchCols(t.test).includes(a.col)) cutPatch(s, 'test');
        else if (patchCols(t.ctrl).includes(a.col)) cutPatch(s, 'ctrl');
      } else if (!s.test || s.test.phase === 'arrange') {
        const glue = a.deep ? s.items.find((it) => it.verb === 'glue' && usable(it)) ?? null : null;
        cut(s, a.col, a.deep ? cutDepthFor(glue) : C.CUT_DEPTH);
      }
      break;
    }
    case 'take':
      take(s, a.col, a.row);
      break;
    case 'waste':
      waste(s, a.dest, a.col);
      break;
    case 'sky':
      if (hooks().some((h) => h.sky?.(s, a.col))) break;
      if (inGrace(s)) break;
      if (isNight(s)) addEntry(s, 'night');
      else if (raining(s)) addEntry(s, 'rain');
      break;
    case 'air': {
      const h = hearth(s);
      if (s.eyes.some((e) => Math.abs(e.col - a.col) <= 1) && !inGrace(s)) addEntry(s, 'eyes');
      else if (Math.abs(a.col - H) <= 1 && !h.lit && h.seen) relight(s);
      else if (a.col === H && h.lit && s.supply.bark > 0) {
        // a bark on the fire: it flares and lasts longer
        s.supply.bark--;
        s.met.bark = true;
        h.fuelAt += C.HEARTH_BURN_EVERY;
        s.fx.push({ t: s.t, k: 'flare', col: H });
      }
      else if (s.smell[a.col] > C.SMELL_SHOW && !inGrace(s)) addEntry(s, 'stink');
      break;
    }
    case 'qty': {
      if (inGrace(s)) break;
      const have = s.items.find((it) => it.tag === `qty:${a.q}`);
      if (have) noteItem(s, have);
      else addEntry(s, `qty:${a.q}`, '', {});
      refreshQty(s);
      break;
    }
    case 'note': {
      const it = find(a.id);
      if (it) noteItem(s, it);
      break;
    }
    case 'link':
      link(s, a.refs);
      break;
    case 'adopt':
      adopt(s);
      break;
    case 'test':
      startTest(s);
      break;
    case 'drop':
      if (s.test && (s.test.phase === 'fence' || s.test.phase === 'arrange')) {
        log(s, 'abandon');
        s.test = null;
      } else if (s.test && (s.test.phase === 'cut' || s.test.phase === 'judge')) {
        s.test.phase = 'judge';
        judge(s, true);
      } else dropHyp(s);
      break;
    case 'lay':
      lay(s, a.q, a.col);
      break;
    case 'water':
      water(s, a.col);
      break;
    case 'fence':
      fence(s, a.col);
      break;
    case 'arrange':
      arrange(s, a.what);
      break;
    case 'run':
      run(s);
      break;
    case 'cutpatch':
      cutPatch(s, a.which);
      break;
    case 'judge':
      judge(s, a.same, a.col, a.row);
      break;
    case 'teach': {
      const it = find(a.id);
      const p = s.people.find((q) => q.id === a.person);
      if (it && p) teach(s, it, p);
      break;
    }
    case 'use': {
      const it = find(a.id);
      if (!it || !usable(it)) break;
      if (it.verb === 'glue') {
        it.used = s.t;
        if (!s.test || s.test.phase === 'arrange') cut(s, a.col, cutDepthFor(it));
      } else useVerb(s, it, a.col);
      break;
    }
    case 'pin': {
      const it = find(a.id);
      if (it) pin(s, it);
      break;
    }
    case 'unpin': {
      const it = find(a.id);
      if (it) unpin(s, it);
      break;
    }
    case 'break': {
      const it = find(a.id);
      if (it) breakRite(s, it);
      break;
    }
    case 'relight':
      relight(s);
      break;
  }
  const after = JSON.stringify([s.items.length, s.cut?.n, s.hyp?.text, s.test?.phase, s.pile?.born, s.nextId, s.supply]);
  const changed = before !== after || a.a === 'note' || a.a === 'arrange';
  s.inputs.push([s.n, a]);
  if (s.inputs.length > 20000) s.inputs.shift();
  observe(s);
  return changed;
}

export { isNight, newItem, appear, usable };
