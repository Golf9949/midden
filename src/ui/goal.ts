// The question always on screen, and what the first experiment points at next.
// Pure: a function of the game state and the hand's current mode. No DOM. Tests use it.
import { C, SEC } from '../config/era1.ts';
import { isNight } from '../sim/hyp.ts';
import { M, type Ref, type State } from '../sim/types.ts';
import { idx } from '../sim/world.ts';
import { ACT, GOAL } from '../text/era1.ts';

export type Beckon =
  | { k: 'act'; label: string }
  | { k: 'chip'; tag: string }
  | { k: 'cell'; col: number; row: number }
  | { k: 'qty'; q: string }
  | { k: 'pal'; q: 'bark' | 'soil' };

export interface Goal {
  key: keyof typeof GOAL;
  beckon: Beckon[];
  guided: boolean;
  /** While guided: the only fence centres the first experiment takes. */
  fence?: number[];
  /** While guided: the only things the hands may lay, and where. */
  lay?: { q: 'bark' | 'soil'; col: number }[];
}

export interface Hand {
  mode: string;
  refs: Ref[];
  carry: string | null;
  sel: number;
}

/** How many tests may be guided before the band is left to it. */
export const GUIDED_TESTS = 3;

const H = C.HEARTH_COL;

const entry = (s: State, tag: string) => s.items.some((it) => it.kind === 'entry' && it.tag === tag);
const verb = (s: State, key: string) => s.items.find((it) => it.kind === 'verb' && it.verb === key && it.truth);

/** The first experiment is walked through until a true verb is earned or a few tests have been judged. */
export function guiding(s: State): boolean {
  return !s.items.some((it) => it.kind === 'verb' && it.truth) && (s.judged ?? 0) < GUIDED_TESTS;
}

/** Either side of the hearth, two columns out: equal heat, and the hearth in neither patch. Control first: the side with no loose bark to bury. */
export function suggestedFences(s: State): { test: number; ctrl: number } {
  const loose = (c: number) => [0, 1].some((r) => s.g.mat[idx(c, r)] === M.BARK);
  const left = H - 2, right = H + 2;
  if (loose(H + 1) && !loose(H - 1)) return { test: right, ctrl: left };
  return { test: left, ctrl: right };
}

/** The column of a patch that touches the hearth, if the patch sits two columns out. */
function besideFire(centre: number): number {
  if (centre === H - 2) return H - 1;
  if (centre === H + 2) return H + 1;
  return -1;
}

export function goal(s: State, hand: Hand): Goal {
  const guided = guiding(s);
  const g = (key: Goal['key'], beckon: Beckon[] = [], extra: Partial<Goal> = {}): Goal => ({ key, beckon, guided, ...extra });
  const t = s.test;
  const product = (t?.hyp ?? s.hyp)?.tags.find((x) => ['black', 'coldwood', 'green'].includes(x)) ?? '';
  const first = guided && product === 'black';

  if (t) {
    if (t.phase === 'fence') {
      if (!first) return g('tFence');
      const f = suggestedFences(s);
      if (t.test < 0) return g('fence', [{ k: 'cell', col: f.test, row: 0 }], { fence: [f.test, f.ctrl] });
      const other = t.test === f.test ? f.ctrl : t.test === f.ctrl ? f.test : -1;
      return other < 0 ? g('tFence') : g('fenceOther', [{ k: 'cell', col: other, row: 0 }], { fence: [other] });
    }
    if (t.phase === 'arrange') {
      const ta = besideFire(t.test), ca = besideFire(t.ctrl);
      if (!first || ta < 0 || ca < 0) return g('tArrange', (t.placed ?? 0) > 0 ? [{ k: 'act', label: ACT.run }] : []);
      const laid = t.laid ?? [];
      const n = (q: string, col: number) => laid.filter((x) => x.q === q && x.col === col).length;
      const pick = (q: 'bark' | 'soil', col: number): Beckon[] =>
        hand.carry === q ? [{ k: 'cell', col, row: 0 }] : [{ k: 'pal', q }];
      if (!n('bark', ta)) return g('layBark', pick('bark', ta), { lay: [{ q: 'bark', col: ta }] });
      if (!n('soil', ta)) return g('cover', pick('soil', ta), { lay: [{ q: 'soil', col: ta }] });
      if (!n('soil', ca)) return g('coverOther', pick('soil', ca), { lay: [{ q: 'soil', col: ca }] });
      return g('wait', [{ k: 'act', label: ACT.run }], { lay: [] });
    }
    if (t.phase === 'run') return g('waiting');
    if (t.phase === 'cut') return g('look');
    return g('point', [{ k: 'act', label: ACT.notSame }]);
  }

  if (s.hyp) {
    const again = !!s.verdict && !s.verdict.ok;
    return g(again ? 'tryAgain' : 'tryIt', [{ k: 'act', label: ACT.test }]);
  }

  if (hand.mode === 'link' && guided && entry(s, 'black')) {
    if (!hand.refs.length) return g('tapFirst', [{ k: 'chip', tag: 'black' }]);
    return g('tapSecond', [{ k: 'qty', q: 'bark' }]);
  }

  if (s.cuts === 0) return g('start');

  const glue = verb(s, 'glue');
  if (!glue) {
    if (entry(s, 'black')) return guided ? g('link', [{ k: 'act', label: ACT.link }]) : g('black');
    const seen = s.g.sMat.some((m, i) => m === M.TAR && s.g.sT[i] >= 0);
    if (seen) return g('takeBlack');
    // after a minute of the world running with no black found, point at the fire
    if ((s.kept ?? 0) < C.PILES_AFTER_KEPT && s.t - s.bandStart < 60 * SEC) return g('keep');
    return g('byFire', [{ k: 'cell', col: H - 1, row: 0 }, { k: 'cell', col: H + 1, row: 0 }]);
  }

  // a side question at night, once there is something to count with
  if (isNight(s) && entry(s, 'cutbone') && !s.items.some((it) => it.verb === 'count') && hand.mode === 'idle') return g('night');
  if (verb(s, 'sow')) return g('sow', [{ k: 'chip', tag: 'verb:sow' }]);
  if (entry(s, 'green')) return g('green');
  if (hand.mode === 'verb' && hand.sel === glue.id) return g('digDeep');
  if (glue.used <= glue.born) return g('useGlue', [{ k: 'chip', tag: 'verb:glue' }]);
  if (entry(s, 'coldwood') && !verb(s, 'carry')) return g('coldwood');
  if (!entry(s, 'coldwood')) return g('deep');
  return g('scraps');
}
