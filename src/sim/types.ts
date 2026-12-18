import type { QtyKey } from '../config/era1.ts';

// Materials. Codes >= 32 are reserved for modules that register their own.
export const M = {
  SOIL: 0,
  OLD: 1,
  STONE: 2,
  FLINT: 3,
  BARK: 4,
  BONE: 5,
  ROT: 6,
  ASH: 7,
  ROOT: 8,
  RIVER: 9,
  MARK: 10,
  TAR: 11,
  CHAR: 12,
  SPROUT: 13,
  FALLEN: 14,
} as const;
export type Mat = number;

export const UNSEEN = 255;

export interface Grid {
  mat: number[];
  heat: number[];
  wet: number[];
  born: number[]; // tick the material was deposited
  seedy: number[]; // 0/1, hidden
  hot: number[]; // ticks of qualifying heat (bark) or of qualifying wet (sprout)
  ch: number[]; // char code for letters
  frag: number[]; // fragment id or -1
  waste: number[]; // 1 if it came from a meal pile (settles)
  // what the band last saw
  sMat: number[];
  sCh: number[];
  sT: number[]; // tick last observed, -1 never
}

export interface Fire {
  col: number;
  kind: 'hearth' | 'carried';
  lit: boolean;
  until: number; // carried fires go out at this tick
  fuelAt: number; // hearth: next bark burn
  seen: boolean;
  fed: number; // tick of the last time waste went into it
  item: number; // carried fires: the verb copy that placed it
}

export interface Eyes {
  id: number;
  col: number;
  spawn: number;
  next: number;
  target: number;
}

export interface Pile {
  rot: number[]; // one entry per rot unit: seedy 0/1
  bone: number;
  born: number;
  dusk: boolean;
}

export type TaskKind = 'cut' | 'carry' | 'bury' | 'relight' | 'teach' | 'fire' | 'rite' | 'use';
export interface Task {
  kind: TaskKind;
  col: number;
  until: number;
  item?: number; // teach: the copy being written
}

export interface Person {
  id: number;
  role: string;
  alive: boolean;
  appeared: boolean;
  col: number;
  home: number;
  task: Task | null;
  busy: number; // ticks busy today
  fever: number; // tick fever began, -1 none
  died: number;
  seat: number; // row in the memory panel, in order of first appearance; -1 not yet
}

export type ItemKind = 'person' | 'entry' | 'verb' | 'rite';

export interface Item {
  id: number;
  kind: ItemKind;
  spell: string; // full current spelling (mutations live here)
  lost: number; // letters lost from the end
  tag: string; // concept tag
  holder: number; // person id or -1 (spoken)
  pinned: boolean;
  used: number; // tick last used
  links: number;
  born: number;
  person?: number; // kind person
  verb?: string; // verb key
  truth?: boolean; // verbs: does it work
  canon?: string; // verbs and rites: canonical spelling
  rite?: string; // rite key
  writing?: number; // teaching: tick the copy finishes
  mutate?: number; // teaching: -1 drop, +1 double, 0 none
  cut?: number; // marks: which cut collected it
  col?: number; // where it was taken from the ground
}

export interface Fragment {
  id: number;
  kind: ItemKind;
  spell: string;
  tag: string;
  verb?: string;
  truth?: boolean;
  canon?: string;
  rite?: string;
  t: number; // tick it went into the ground
  exact?: boolean;
}

export type Ref =
  | { k: 'item'; id: number }
  | { k: 'supply'; q: 'food' | 'bark' | 'flint' }
  | { k: 'cell'; col: number; row: number }
  | { k: 'fire'; col: number }
  | { k: 'sky' };

export interface Hyp {
  text: string;
  key: string; // the verb this belief points toward, or ''
  real?: boolean; // whether the belief names a real cause
  cause?: string; // which measurable cause it names
  tags: [string, string];
  refs: [Ref, Ref];
  items: number[];
}

export interface Test {
  phase: 'fence' | 'arrange' | 'run' | 'cut' | 'judge';
  hyp: Hyp;
  test: number; // centre column
  ctrl: number;
  runLeft: number;
  cutT: boolean;
  cutC: boolean;
  by: number; // person who set it up
  placed: number; // supplies laid in the test patch
  clock: number; // the patches' own time while the world waits
  since?: number; // tick the fences went up
  pre?: number[]; // strange cells already in the patches when the wait began (cell * 64 + material)
  snap?: number[]; // every patch cell's material when the wait began: test patch then control
  pt?: Record<string, number>; // causes measured in the test patch when the wait began
  pc?: Record<string, number>; // ... and in the control
  p0t?: Record<string, number>; // causes in the test patch when the fences went up
  p0c?: Record<string, number>; // ... and in the control
  laid?: { q: string; col: number }[]; // what the hands put down while arranging
}

/** What a judged test showed, in plain terms. */
export interface Verdict {
  ok: boolean;
  reason: string; // proven, confound, notCause, none, both, missed, wrongCell, causeSame, practice
  product: string; // black, coldwood, green, or ''
  verb: string; // the verb's name when one was earned
  other: string; // the tag the belief named besides the product
  cause: string; // the measured cause that matters for the reason (heat, cover, bark, ...)
  why: string; // for 'none': cold, noBark, open, shallow, noSeed, dry
  text: string; // the belief as said
  t: number;
}

export interface Cut {
  col: number;
  depth: number;
  opened: number;
  person: number;
  n: number; // cut serial
  marks: number; // item id of the marks collected from this cut, -1 none
}

export interface LogEv {
  t: number;
  k: string;
  [x: string]: unknown;
}

export interface State {
  v: number;
  era: number;
  medium: string;
  seed: number;
  rng: number;
  drng: number;
  t: number;
  n: number; // steps taken, including ones where world time stood still
  still: number; // ticks of stillness left: input and time ignored
  g: Grid;
  fires: Fire[];
  smell: number[];
  wind: number; // -1 or +1
  rainAt: number;
  rainedDay: number;
  eyes: Eyes[];
  pile: Pile | null;
  people: Person[];
  band: number; // which band (0 first)
  items: Item[];
  frags: Fragment[];
  supply: { food: number; bark: number; flint: number };
  hungry: boolean;
  hungerStreak: number;
  cut: Cut | null;
  cuts: number;
  hyp: Hyp | null;
  test: Test | null;
  tallied: Partial<Record<QtyKey, boolean>>;
  pinsLeft: number;
  rootHarvest: number[]; // per column, tick of last harvest
  rootFull: number[]; // per column, roots at world creation
  habits: { dusk: string[]; dawn: string[]; dawnCutDay: number; lastDawnCol: Record<string, number> };
  riteDone: string[];
  campSmellSince: number;
  ended: number; // tick the slice ended, -1 not
  nextId: number;
  verdict?: Verdict | null; // the last judged test
  judged?: number; // how many tests have been judged
  log: LogEv[];
  fx: LogEv[]; // transient: drained by the UI
  inputs: [number, Action][];
  dirOn: boolean;
  dirCount: number;
  sealed: Record<string, unknown>;
  lastNew: number; // tick something new entered memory or was first seen
  seenKinds: number[];
  met: Record<string, boolean>; // which quantities the band has words for yet
  bandStart: number;
  extinct: boolean;
  hungerWarn: number;
  kept?: number; // things the player has taken from the ground
  drift: { m: number; seedy: number }[]; // waste the river has not yet given back
  lastDuskCol: Record<string, number>;
}

export type Action =
  | { a: 'cut'; col: number; deep?: boolean }
  | { a: 'take'; col: number; row: number }
  | { a: 'waste'; dest: 'pit' | 'bury' | 'fire' | 'river'; col: number }
  | { a: 'sky'; col: number }
  | { a: 'air'; col: number }
  | { a: 'qty'; q: QtyKey }
  | { a: 'note'; id: number }
  | { a: 'link'; refs: [Ref, Ref] }
  | { a: 'adopt' }
  | { a: 'test' }
  | { a: 'drop' }
  | { a: 'fence'; col: number }
  | { a: 'arrange'; what: 'bark' | 'scraps' | 'water' | 'cover' }
  | { a: 'run' }
  | { a: 'cutpatch'; which: 'test' | 'ctrl' }
  | { a: 'judge'; same: boolean; col?: number; row?: number }
  | { a: 'teach'; id: number; person: number }
  | { a: 'use'; id: number; col: number }
  | { a: 'pin'; id: number }
  | { a: 'unpin'; id: number }
  | { a: 'break'; id: number }
  | { a: 'relight' }
  | { a: 'lay'; q: 'bark' | 'food' | 'soil'; col: number }
  | { a: 'water'; col: number };
