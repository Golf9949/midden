// The whole game, with no DOM. State is one plain JSON object, so it can be saved and replayed.
import { T } from './tuning.ts';

export type Kind = 'berry' | 'water';
export type EvKind = 'berry' | 'water' | 'pour' | 'home' | 'plant' | 'holy';
export interface Pt { x: number; y: number }
export interface Ev { i: number; k: EvKind }
export interface Stats { home: number; pour: number; dust: number; bow: number; plant: number }

/** A way of doing things: one recorded life, repeated by every generation after it. */
export interface Walk {
  id: number;
  hue: number;
  born: number; // generation it was first walked
  pts: Pt[]; // current path, one sample every 1/HZ s
  first: Pt[]; // the path as it was first walked
  pins: number[]; // 1 where the walker stood still: these are remembered exactly
  evs: Ev[];
  last: Stats;
  best: number; // most useful acts in any generation
}
export interface Person {
  id: number;
  walk: Walk;
  live: boolean;
  dead: boolean;
  x: number;
  y: number;
  cur: number; // position in walk.pts
  carry: Kind | null;
  n: number;
  cd: number;
  still: number; // seconds stood still (live), or time left bowing (copies)
  bow: number;
  inShrine: number; // id of the shrine being passed, so a pass is one bow
  fear: number;
  did: Partial<Record<EvKind, number>>; // when each act last really happened (s.t)
  stats: Stats;
}
export interface Bush { id: number; x: number; y: number; berries: number; sprout: boolean; wild: boolean; age: number; by: number; sick: boolean }
export interface Shrine { id: number; x: number; y: number; holy: number; gen: number; why: 'still' | 'dust'; secs: number; bows: number; peak: number }
export interface Den { x: number; y: number; r: number; tracks: boolean; fed: boolean; left: number }
export interface Death { x: number; y: number; gen: number; by: 'wolf' | 'hunger' }
export type Notion = 'basket' | 'gourd' | 'song' | 'dogs' | 'thrift' | 'compost' | 'longday';
export type News =
  | 'wolfTracks' | 'wolves' | 'wolvesLeft' | 'wolvesFeared' | 'riverSoon' | 'riverMoved' | 'bushSick' | 'bushDead' | 'sproutDead' | 'hunger' | 'lastLife';
export type Phase = 'choose' | 'notion' | 'ready' | 'day' | 'dusk' | 'end';
export interface Fx { k: EvKind | 'dust' | 'bow' | 'wolf' | 'hunger' | 'pin' | 'grow' | 'taught' | 'shrineUp'; x: number; y: number; id: number; n?: number }

export interface State {
  v: number;
  seed: number;
  rng: number;
  t: number;
  tick: number;
  gen: number;
  phase: Phase;
  clock: number; // seconds into the day, or into dusk
  food: number;
  eaten: number;
  people: Person[];
  bushes: Bush[];
  shrines: Shrine[];
  dens: Den[];
  river: number;
  riverSoon: boolean;
  wear: number[];
  notions: Notion[];
  offer: Notion[];
  news: News[];
  deaths: Death[];
  nextId: number;
  dustTotal: number;
  taught: number;
  saved: number;
  plan: { wolves: number[]; river: number[]; sick: number[]; notion: number[] };
  dryVisits: number;
}

export const HOME: Pt = { x: 200, y: 330 };
export const START: Pt = { x: 200, y: 352 }; // everyone sets out from the near side of the fire
export const W = 400;
export const H = 660;
export const HZ = 10;
export const DT = 1 / 60;
const PER = 6; // ticks per path sample
export const CELL = 10;
export const COLS = W / CELL;

// The river's beds, in the order it takes them. Same number of points each, so one can flow into the next.
export const BEDS: Pt[][] = [
  [[-20, 500], [60, 530], [130, 575], [210, 560], [290, 525], [350, 545], [420, 520]],
  [[300, 90], [318, 160], [350, 230], [338, 310], [352, 400], [325, 500], [345, 690]],
  [[-20, 200], [50, 178], [120, 196], [190, 160], [260, 185], [330, 165], [420, 190]],
].map((b) => b.map(([x, y]) => ({ x: x!, y: y! })));

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export function riverDist(bed: number, p: Pt): number {
  const b = BEDS[bed % BEDS.length]!;
  let best = 1e9;
  for (let i = 0; i + 1 < b.length; i++) {
    const a = b[i]!;
    const c = b[i + 1]!;
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u));
  }
  return best;
}

function rand(s: State): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const zero = (): Stats => ({ home: 0, pour: 0, dust: 0, bow: 0, plant: 0 });
export const has = (s: State, n: Notion) => s.notions.includes(n);
export const dayLen = (s: State) => (s.gen === 1 ? T.FIRST_DAY : T.DAY + (has(s, 'longday') ? T.LONGDAY : 0));
export const mouths = (s: State) => s.people.filter((p) => !p.dead).length;
export const meal = (s: State, n = mouths(s)) => Math.ceil(n * T.EAT * (has(s, 'thrift') ? T.THRIFT : 1));
export const useful = (st: Stats) => st.home + st.pour;
export const level = (h: Shrine) => T.HOLY.filter((x) => h.holy >= x).length;
export const guard = (h: Shrine) => (level(h) < 2 ? 0 : T.GUARD + T.GUARD_LV * (level(h) - 2));
export const denR = (s: State, d: Den) => d.r * (has(s, 'dogs') ? 0.55 : 1);

export function create(seed: number): State {
  const s: State = {
    v: 1, seed, rng: seed | 0, t: 0, tick: 0, gen: 0, phase: 'choose', clock: 0, food: T.START_FOOD, eaten: 0,
    people: [], bushes: [], shrines: [], dens: [], river: 0, riverSoon: false, wear: new Array(COLS * (H / CELL)).fill(0),
    notions: [], offer: [], news: [], deaths: [], nextId: 1, dustTotal: 0, taught: 0, saved: 0,
    plan: { wolves: [], river: [], sick: [], notion: [] }, dryVisits: 0,
  };
  const j = (n: number) => Math.floor(rand(s) * n);
  s.plan = { wolves: [6 + j(2), 12 + j(2), 17], river: [9 + j(2), 15 + j(2)], sick: [7 + j(2), 13 + j(2)], notion: [4, 9, 14] };
  // The first bush is always close and in the same place, so the first thing you do always works.
  addBush(s, 285, 262, true, 0, 5);
  addBush(s, 88 + j(24), 235 + j(40), true, 0, 4);
  addBush(s, 285 + j(40), 420 + j(30), true, 0, 4);
  addBush(s, 90 + j(30), 430 + j(24), true, 0, 4);
  dawn(s);
  birth(s, null);
  return s;
}

function addBush(s: State, x: number, y: number, wild: boolean, by: number, berries = 0): Bush {
  const b: Bush = { id: s.nextId++, x, y, berries, sprout: !wild, wild, age: 0, by, sick: false };
  s.bushes.push(b);
  return b;
}

/** Children cut corners. Whatever was not dwelt on drifts towards the straight line. */
export function erode(w: Walk, amount: number) {
  const n = w.pts.length;
  const k = T.CUT_WINDOW;
  if (n < k * 2 + 1) return;
  const src = w.pts.map((p) => ({ ...p }));
  for (let i = 1; i < n; i++) {
    if (w.pins[i]) continue;
    // Never average across a remembered stop, or the path would tear away from it.
    let r = 1;
    while (r < k && !w.pins[(i - r + n) % n] && !w.pins[(i + r) % n]) r++;
    const a = src[(i - r + n) % n]!;
    const b = src[(i + r) % n]!;
    const p = w.pts[i]!;
    p.x += ((a.x + b.x) / 2 - p.x) * amount;
    p.y += ((a.y + b.y) / 2 - p.y) * amount;
  }
}

function dawn(s: State) {
  s.gen++;
  s.clock = 0;
  if (s.gen > T.GENS) {
    s.phase = 'end';
    s.saved = Math.min(mouths(s), Math.floor(s.food / T.ICE));
    return;
  }
  s.people = s.people.filter((p) => !p.dead);
  for (const p of s.people) {
    if (p.walk.born < s.gen - 1) erode(p.walk, T.CUT * (has(s, 'song') ? 0.4 : 1));
    Object.assign(p, { x: START.x, y: START.y, cur: 0, carry: null, n: 0, cd: 0, still: 0, bow: 0, inShrine: 0, fear: 0, did: {}, stats: zero(), live: false });
  }
  s.wear = s.wear.map((x) => (x < 0.02 ? 0 : x * 0.8));

  for (const b of [...s.bushes]) {
    b.age++;
    const dead = b.sick || (b.sprout && b.age > T.SPROUT_LIFE);
    if (dead) {
      s.bushes.splice(s.bushes.indexOf(b), 1);
      s.news.push(b.sick ? 'bushDead' : 'sproutDead');
    } else if (!b.sprout) {
      b.berries = Math.max(b.berries, Math.min(T.BUSH_MAX, b.berries + T.REGROW + (has(s, 'compost') && dist(b, HOME) < T.COMPOST_R ? T.COMPOST : 0)));
    }
  }
  if (s.plan.sick.includes(s.gen)) {
    const old = s.bushes.filter((b) => b.wild).sort((a, b) => b.age - a.age || dist(a, HOME) - dist(b, HOME));
    if (old.length > 1) {
      old[Math.floor(rand(s) * old.length)]!.sick = true;
      s.news.push('bushSick');
    }
  }

  for (const h of s.shrines) h.holy *= T.FORGET;
  s.shrines = s.shrines.filter((h) => h.holy > 0.35);

  if (s.riverSoon) {
    s.river = (s.river + 1) % BEDS.length;
    s.riverSoon = false;
    s.news.push('riverMoved');
  } else if (s.plan.river.includes(s.gen)) {
    s.riverSoon = true;
    s.news.push('riverSoon');
  }

  const safe = (p: Pt, r: number) => s.shrines.some((h) => guard(h) > 0 && dist(h, p) < guard(h) + r * 0.5);
  for (const d of [...s.dens]) {
    d.fed = false;
    if (d.tracks) {
      d.tracks = false;
      s.news.push('wolves');
    } else d.left--;
    const feared = safe(d, d.r);
    if (feared || d.left <= 0) {
      s.dens.splice(s.dens.indexOf(d), 1);
      if (s.news[s.news.length - 1] === 'wolves') s.news.pop();
      s.news.push(feared ? 'wolvesFeared' : 'wolvesLeft');
    }
  }
  if (s.plan.wolves.includes(s.gen)) {
    // Wolves settle where people walk.
    const paths = s.people.flatMap((p) => p.walk.pts).filter((p) => dist(p, HOME) > 95 && p.x > 30 && p.x < W - 30 && p.y > 130 && p.y < H - 40 && !safe(p, T.DEN_R));
    const at = paths.length ? paths[Math.floor(rand(s) * paths.length)]! : { x: 60 + rand(s) * 280, y: 480 };
    s.dens.push({ x: at.x, y: at.y, r: T.DEN_R, tracks: true, fed: false, left: T.DEN_STAY });
    s.news.push('wolfTracks');
  }
  if (s.gen === T.GENS) s.news.push('lastLife');

  s.phase = 'choose';
  if (s.plan.notion.includes(s.gen)) {
    const pool = (['basket', 'gourd', 'song', 'dogs', 'thrift', 'compost', 'longday'] as Notion[]).filter((n) => !has(s, n));
    s.offer = [];
    while (s.offer.length < 3) s.offer.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]!);
    s.phase = 'notion';
  }
}

export function pickNotion(s: State, n: Notion) {
  if (s.phase !== 'notion' || !s.offer.includes(n)) return;
  s.notions.push(n);
  s.offer = [];
  s.phase = 'choose';
}

/** Be born: into a family (their old way ends), as a new child (null), or not at all ('none'). */
export function birth(s: State, into: number | null | 'none') {
  if (s.phase !== 'choose') return;
  s.news = [];
  if (into === 'none') {
    s.phase = 'day';
    return;
  }
  const old = into === null ? undefined : s.people.find((p) => p.id === into);
  if (old) s.people.splice(s.people.indexOf(old), 1);
  const id = s.nextId++;
  const walk: Walk = {
    id, hue: old ? old.walk.hue : (s.taught * 137.5 + 18) % 360, born: s.gen, pts: [{ ...START }], first: [], pins: [1], evs: [], last: zero(), best: 0,
  };
  s.people.push({ id, walk, live: true, dead: false, x: START.x, y: START.y, cur: 0, carry: null, n: 0, cd: 0, still: 0, bow: 0, inShrine: 0, fear: 0, did: {}, stats: zero() });
  s.phase = 'ready';
}

export const livePerson = (s: State) => s.people.find((p) => p.live && !p.dead);

/** The life is over: its path closes into a loop, and the child starts repeating it. */
export function teach(s: State, fx: Fx[] = []) {
  const p = livePerson(s);
  if (!p || s.phase !== 'day') return;
  const w = p.walk;
  const d = dist(p, START);
  p.cur = w.pts.length - 1;
  const steps = Math.floor((d / T.SPEED) * HZ);
  for (let i = 1; i <= steps; i++) {
    w.pts.push({ x: p.x + ((START.x - p.x) * i) / (steps + 1), y: p.y + ((START.y - p.y) * i) / (steps + 1) });
    w.pins.push(0);
  }
  w.first = w.pts.map((q) => ({ ...q }));
  p.live = false;
  p.still = 0;
  s.taught++;
  fx.push({ k: 'taught', x: p.x, y: p.y, id: p.id });
}

function consecrate(s: State, at: Pt, amount: number, why: 'still' | 'dust', secs: number, fx: Fx[]) {
  let h = s.shrines.filter((q) => dist(q, at) < T.SHRINE_JOIN).sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (!h) {
    h = { id: s.nextId++, x: at.x, y: at.y, holy: 0, gen: s.gen, why, secs, bows: 0, peak: 0 };
    s.shrines.push(h);
  }
  const was = level(h);
  h.holy = Math.min(T.HOLY_MAX, h.holy + amount);
  h.peak = Math.max(h.peak, h.holy);
  if (h.gen === s.gen && h.why === 'still' && why === 'still') h.secs = Math.max(h.secs, secs);
  if (level(h) > was) fx.push({ k: 'shrineUp', x: h.x, y: h.y, id: h.id, n: level(h) });
}

const nearThing = (s: State, p: Pt) =>
  dist(p, HOME) < T.HOME_R + 12 || riverDist(s.river, p) < T.RIVER_R + 10 || s.bushes.some((b) => dist(b, p) < T.BUSH_R + 14);

function did(s: State, p: Person, k: EvKind, fx: Fx[], n = 1) {
  p.did[k] = s.t;
  if (p.live) p.walk.evs.push({ i: p.walk.pts.length - 1, k });
  fx.push({ k, x: p.x, y: p.y, id: p.id, n });
}

/** Hands work by themselves: whatever you touch, you use. */
function touch(s: State, p: Person, fx: Fx[]) {
  p.cd -= DT;
  if (p.cd > 0) return;
  if (p.carry && dist(p, HOME) < T.HOME_R) {
    const n = p.n;
    if (p.carry === 'berry') {
      s.food += n;
      p.stats.home += n;
      did(s, p, 'home', fx, n);
    }
    p.carry = null;
    p.n = 0;
    p.cd = T.HAND;
    return;
  }
  for (const b of s.bushes) {
    if (dist(p, b) > T.BUSH_R) continue;
    if (p.carry === 'water') {
      if (b.sprout) {
        b.sprout = false;
        b.age = 0;
        b.berries = T.FIRST_FRUIT;
        fx.push({ k: 'grow', x: b.x, y: b.y, id: b.id });
      } else b.berries = Math.min(T.BUSH_WET, b.berries + T.WATER);
      p.n--;
      if (p.n <= 0) p.carry = null;
      p.stats.pour++;
      p.cd = T.HAND * 1.5;
      did(s, p, 'pour', fx);
      return;
    }
    if (!b.sprout && b.berries >= 1 && (!p.carry || (p.carry === 'berry' && p.n < (has(s, 'basket') ? 2 : 1)))) {
      b.berries--;
      p.carry = 'berry';
      p.n++;
      p.cd = T.HAND;
      did(s, p, 'berry', fx);
      return;
    }
  }
  if (!p.carry && riverDist(s.river, p) < T.RIVER_R) {
    p.carry = 'water';
    p.n = has(s, 'gourd') ? 2 : 1;
    p.cd = T.HAND;
    did(s, p, 'water', fx);
  }
}

function canPlant(s: State, p: Person) {
  return p.carry === 'berry' && s.bushes.length < T.MAX_BUSHES && dist(p, HOME) > T.PLANT_HOME && riverDist(s.river, p) > T.RIVER_R + 8 && s.bushes.every((b) => dist(b, p) > T.PLANT_GAP);
}
function plant(s: State, p: Person, fx: Fx[]) {
  p.n--;
  if (p.n <= 0) p.carry = null;
  p.stats.plant++;
  p.cd = T.HAND;
  addBush(s, p.x, p.y, false, s.gen);
  did(s, p, 'plant', fx);
}

function stand(s: State, p: Person, fx: Fx[]) {
  const was = p.still;
  p.still += DT;
  const w = p.walk;
  if (p.still >= T.PIN) w.pins[w.pts.length - 1] = 1;
  if (was < T.PIN && p.still >= T.PIN) {
    fx.push({ k: 'pin', x: p.x, y: p.y, id: p.id });
    if (canPlant(s, p)) {
      plant(s, p, fx);
      return;
    }
  }
  // Standing where there is nothing to do: the spot starts to matter.
  const beat = (x: number) => Math.floor((x - T.HOLY_AFTER) / T.HOLY_EVERY);
  if (p.still >= T.HOLY_AFTER && beat(was) < beat(p.still) && !nearThing(s, p)) {
    consecrate(s, p, 1, 'still', p.still, fx);
    did(s, p, 'holy', fx);
  }
}

function moveLive(s: State, p: Person, input: Pt, fx: Fx[]) {
  const m = Math.hypot(input.x, input.y);
  if (m > 0.15) {
    p.still = 0;
    const road = s.wear[cellAt(p)]! > T.ROAD ? T.ROAD_SPEED : 1;
    const v = (T.SPEED * road * DT) / Math.max(1, m) / (m < 1 ? 1 : 1);
    p.x = Math.max(12, Math.min(W - 12, p.x + input.x * v));
    p.y = Math.max(118, Math.min(H - 14, p.y + input.y * v));
  }
  if (s.tick % PER === 0) {
    p.walk.pts.push({ x: p.x, y: p.y });
    p.walk.pins.push(0);
  }
  if (m <= 0.15) stand(s, p, fx);
}

function moveCopy(s: State, p: Person, fx: Fx[]) {
  if (p.bow > 0) {
    p.bow -= DT;
    p.stats.bow += DT;
    return;
  }
  const w = p.walk;
  const n = w.pts.length;
  if (n < 3) return;
  const was = p.cur;
  p.cur += DT * HZ;
  // Acts come due as the walk passes them.
  for (const e of w.evs) {
    if (e.i > was && e.i <= p.cur) {
      if (e.k === 'holy' && !nearThing(s, p)) {
        consecrate(s, p, 1, 'still', 1, fx);
        fx.push({ k: 'holy', x: p.x, y: p.y, id: p.id });
      } else if (e.k === 'plant' && canPlant(s, p)) plant(s, p, fx);
    }
    const due = e.i + 4;
    if ((e.k === 'berry' || e.k === 'water') && due > was && due <= p.cur) {
      if (s.t - (p.did[e.k] ?? -9) > 1 && p.carry !== e.k) {
        // They do the motion anyway.
        p.stats.dust++;
        s.dustTotal++;
        fx.push({ k: 'dust', x: p.x, y: p.y, id: p.id });
        if (!nearThing(s, p)) {
          if (e.k === 'water') s.dryVisits++;
          consecrate(s, p, T.HOLY_DUST, 'dust', 0, fx);
        }
      }
    }
  }
  if (p.cur >= n) p.cur -= n;
  const i = Math.floor(p.cur);
  const f = p.cur - i;
  const a = w.pts[i]!;
  const b = w.pts[(i + 1) % n]!;
  p.x = a.x + (b.x - a.x) * f;
  p.y = a.y + (b.y - a.y) * f;
  // No one walks past holy stones without stopping.
  const h = s.shrines.find((q) => level(q) >= 2 && dist(q, p) < T.BOW_R);
  if (h && p.inShrine !== h.id) {
    p.inShrine = h.id;
    p.bow = T.BOW[level(h)]!;
    h.bows++;
    consecrate(s, h, T.HOLY_BOW, h.why, 0, fx);
    fx.push({ k: 'bow', x: p.x, y: p.y, id: p.id });
  } else if (!h) p.inShrine = 0;
}

const cellAt = (p: Pt) => Math.floor(p.y / CELL) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(p.x / CELL)));

function kill(s: State, p: Person, by: Death['by'], fx: Fx[]) {
  p.dead = true;
  s.deaths.push({ x: p.x, y: p.y, gen: s.gen, by });
  fx.push({ k: by, x: p.x, y: p.y, id: p.id });
}

export function step(s: State, input: Pt, fx: Fx[] = []) {
  if (s.phase === 'ready') {
    if (Math.hypot(input.x, input.y) <= 0.15) return;
    s.phase = 'day'; // time starts with the first step
  }
  if (s.phase !== 'day' && s.phase !== 'dusk') return;
  s.t += DT;
  s.tick++;
  s.clock += DT;

  if (s.phase === 'dusk') {
    for (const p of s.people) {
      if (p.dead) continue;
      const d = dist(p, HOME);
      const v = Math.max(T.SPEED * 1.5, d * 3) * DT;
      if (d > 18) {
        p.x += ((HOME.x - p.x) / d) * v;
        p.y += ((HOME.y - p.y) / d) * v;
      }
      if (d < T.HOME_R) {
        p.cd = 0;
        touch(s, p, fx);
      }
    }
    if (s.clock >= T.DUSK) supper(s, fx);
    return;
  }

  for (const p of s.people) {
    if (p.dead) continue;
    const ox = p.x;
    const oy = p.y;
    if (p.live) moveLive(s, p, input, fx);
    else moveCopy(s, p, fx);
    if (p.x !== ox || p.y !== oy) s.wear[cellAt(p)] = Math.min(1, s.wear[cellAt(p)]! + 0.0045);
    if (p.bow <= 0) touch(s, p, fx);
    const den = s.dens.find((d) => !d.tracks && !d.fed && dist(d, p) < denR(s, d));
    if (den) {
      p.fear += DT;
      if (p.fear > (p.live ? T.FEAR_LIVE : T.FEAR)) {
        den.fed = true;
        kill(s, p, 'wolf', fx);
      }
    } else p.fear = 0;
  }
  if (s.clock >= dayLen(s)) {
    teach(s, fx);
    s.phase = 'dusk';
    s.clock = 0;
  }
}

function supper(s: State, fx: Fx[]) {
  s.people = s.people.filter((p) => !p.dead);
  for (const p of s.people) {
    p.walk.last = p.stats;
    p.walk.best = Math.max(p.walk.best, useful(p.stats));
  }
  const need = meal(s);
  const ate = Math.min(need, s.food);
  s.food -= ate;
  s.eaten += ate;
  if (ate < need) {
    // At most two are lost in one night, so a collapse is something you can see coming and turn around.
    const lost = Math.min(2, Math.ceil((need - ate) / T.EAT));
    const weak = [...s.people].sort((a, b) => useful(a.stats) - useful(b.stats) || a.walk.born - b.walk.born);
    for (const p of weak.slice(0, lost)) kill(s, p, 'hunger', fx);
    s.news.push('hunger');
  }
  if (mouths(s) === 0) {
    s.phase = 'end';
    s.saved = 0;
    return;
  }
  dawn(s);
}

export function dirOf(p: Pt): string {
  const dx = p.x - HOME.x;
  const dy = p.y - HOME.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
}
/** What people would call this way, from what it was when it was first walked. */
export function nameOf(w: Walk): string {
  const c = (k: EvKind) => w.evs.filter((e) => e.k === k).length;
  const far = w.first.reduce((a, p) => (dist(p, HOME) > dist(a, HOME) ? p : a), HOME as Pt);
  const d = dirOf(far);
  if (w.last.dust > 0 && useful(w.last) === 0) return 'Dust scoopers';
  if (c('plant')) return `${d} planters`;
  if (c('pour') && c('home')) return `${d} growers`;
  if (c('pour')) return `${d} water carriers`;
  if (c('home')) return `${d} pickers`;
  if (c('holy')) return `${d} standers`;
  return `${d} wanderers`;
}
