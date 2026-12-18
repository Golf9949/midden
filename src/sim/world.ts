import { C } from '../config/era1.ts';
import { hooks } from './hooks.ts';
import { chance, int, next } from './rng.ts';
import { M, type Grid, type State } from './types.ts';

const { COLS, DEPTH } = C;
export const RIVER_COL = COLS - 1;
export const idx = (c: number, r: number): number => r * COLS + c;

const PHYS = ['mat', 'wet', 'born', 'seedy', 'hot', 'ch', 'frag', 'waste'] as const;

export function emptyGrid(): Grid {
  const n = COLS * DEPTH;
  const z = () => new Array<number>(n).fill(0);
  return {
    mat: z(), heat: z(), wet: z(), born: z(), seedy: z(), hot: z(), ch: z(),
    frag: new Array<number>(n).fill(-1), waste: z(),
    sMat: new Array<number>(n).fill(255), sCh: z(), sT: new Array<number>(n).fill(-1),
  };
}

export function setCell(g: Grid, i: number, mat: number, t: number, o: { seedy?: number; ch?: number; frag?: number; waste?: number; wet?: number } = {}): void {
  g.mat[i] = mat;
  g.born[i] = t;
  g.seedy[i] = o.seedy ?? 0;
  g.hot[i] = 0;
  g.ch[i] = o.ch ?? 0;
  g.frag[i] = o.frag ?? -1;
  g.waste[i] = o.waste ?? 0;
  if (o.wet !== undefined) g.wet[i] = o.wet;
}

function moveCell(g: Grid, from: number, to: number): void {
  for (const k of PHYS) g[k][to] = g[k][from];
}

function dropFloorCell(s: State, i: number): void {
  if (s.g.mat[i] === M.FALLEN) s.frags = s.frags.filter((f) => f.id !== s.g.frag[i]);
}

/** Lay a new cell on top of a column at `row`, pushing what is below down a row. */
export function pushDown(s: State, c: number, row: number, mat: number, o: Parameters<typeof setCell>[4] = {}): void {
  const g = s.g;
  const floor = C.PUSH_FLOOR;
  dropFloorCell(s, idx(c, floor));
  for (let r = floor; r > row; r--) moveCell(g, idx(c, r - 1), idx(c, r));
  setCell(g, idx(c, row), mat, s.t, { wet: g.wet[idx(c, row)], ...o });
}

/** Remove the cell at `row`; what is below rises a row. */
export function pullUp(s: State, c: number, row: number): void {
  const g = s.g;
  for (let r = row; r < C.PUSH_FLOOR; r++) moveCell(g, idx(c, r + 1), idx(c, r));
  setCell(g, idx(c, C.PUSH_FLOOR), M.OLD, s.t - C.OLD_SOIL_AGE);
}

export function isLand(c: number): boolean {
  return c >= 0 && c < RIVER_COL;
}

export function cutRows(s: State): number {
  const cut = s.cut;
  if (!cut) return -1;
  const frac = (s.t - cut.opened) / C.CUT_TIME;
  return Math.min(cut.depth, Math.floor(frac * (cut.depth + 1)));
}

export function isOpen(s: State, c: number, r: number): boolean {
  if (r === 0) return true;
  const cut = s.cut;
  return !!cut && cut.col === c && r <= cut.depth;
}

// Decayed names of an earlier band: the letters near the surface.
const OLD_NAMES = [
  'the one who cut stone', 'the one who sang to the river', 'the first one', 'the one who carried the bone',
  'the one who kept the fire low', 'the one who knew the wet ground', 'the one who walked far', 'the one who held the child',
];

export function genWorld(s: State): void {
  const g = s.g;
  const H = C.HEARTH_COL;
  const age = () => -int(s, C.DAY * 6);
  for (let c = 0; c < COLS; c++) {
    let roots = 0;
    for (let r = 0; r < DEPTH; r++) {
      const i = idx(c, r);
      if (c === RIVER_COL) {
        setCell(g, i, M.RIVER, 0, { wet: C.WET_MAX });
        continue;
      }
      const deep = r >= C.OLD_SOIL_ROW;
      setCell(g, i, deep ? M.OLD : M.SOIL, age(), { wet: r === 0 ? 0 : 1 });
      const x = next(s);
      if (r < C.ROOT_ROWS && x < C.GEN_ROOT) {
        setCell(g, i, M.ROOT, age(), { seedy: chance(s, C.GEN_ROOT_SEEDY) ? 1 : 0, wet: 1 });
        roots++;
      } else if (r <= 1 && x < C.GEN_ROOT + C.GEN_BARK) setCell(g, i, M.BARK, age(), { wet: 0 });
      else if (r >= 1 && r <= 6 && x > 1 - C.GEN_FLINT) setCell(g, i, M.FLINT, age(), { wet: 1 });
      else if (r >= 1 && r < C.ROWS_VISIBLE && x > 1 - C.GEN_FLINT - C.GEN_STONE) setCell(g, i, M.STONE, age(), { wet: 1 });
      else if (r >= 2 && r <= 9 && x > 1 - C.GEN_FLINT - C.GEN_STONE - C.GEN_BONE) setCell(g, i, M.BONE, age(), { wet: 1 });
    }
    s.rootFull[c] = roots;
    s.rootHarvest[c] = -C.ROOT_REGROW;
  }
  // old letters: short runs in the top rows, cut from decayed names
  const letters = OLD_NAMES[int(s, OLD_NAMES.length)].replace(/ /g, '') + OLD_NAMES[int(s, OLD_NAMES.length)].replace(/ /g, '');
  let li = int(s, letters.length);
  for (let c = 0; c < RIVER_COL; c++) {
    if (Math.abs(c - C.HEARTH_COL) > 3 && !chance(s, C.GEN_MARK_COLS)) continue;
    const run = 1 + int(s, 3);
    const top = int(s, 2);
    for (let k = 0; k < run; k++) {
      const r = top + k;
      setCell(g, idx(c, r), M.MARK, -C.DAY * 40, { ch: letters.charCodeAt(li++ % letters.length), wet: 1 });
    }
  }
  // the hearth and the bark pile beside it
  setCell(g, idx(H, 0), M.ASH, -C.DAY, { wet: 0 });
  for (const r of [1, 2]) setCell(g, idx(H, r), M.ASH, -C.DAY * 3, { wet: 0 });
  const side = chance(s, 0.5) ? 1 : -1;
  const pile = [H + side, H - side, H + side * (chance(s, 0.5) ? 2 : 3)];
  for (const c of pile) {
    setCell(g, idx(c, 0), M.BARK, -C.DAY, { wet: 0 });
    for (const r of [1, 2]) if (g.mat[idx(c, r)] === M.BARK) setCell(g, idx(c, r), M.SOIL, -C.DAY * 3, { wet: 1 });
  }
  for (const h of hooks()) h.gen?.(s);
  for (let k = 0; k < 30; k++) stepHeat(s, true);
}

export function fireSources(s: State): Map<number, number> {
  const m = new Map<number, number>();
  for (const f of s.fires) {
    if (!f.lit) continue;
    const rows = f.kind === 'hearth' ? C.HEARTH_BED_ROWS : C.CARRIED_BED_ROWS;
    for (let r = 0; r < rows; r++) m.set(idx(f.col, r), C.HEAT_MAX);
  }
  return m;
}

const tmp: number[] = [];
export function stepHeat(s: State, force = false, cols?: Set<number>, clock = s.t): void {
  const g = s.g;
  const src = fireSources(s);
  const rows = C.PUSH_FLOOR + 1;
  for (let i = 0; i < COLS * rows; i++) tmp[i] = g.heat[i];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      if (cols && !cols.has(c)) continue;
      const i = idx(c, r);
      if (c === RIVER_COL) {
        g.heat[i] = 0;
        continue;
      }
      const sv = src.get(i);
      let target: number;
      if (sv !== undefined) target = sv;
      else {
        let m = 0;
        if (c > 0) m = Math.max(m, tmp[i - 1]);
        if (c < COLS - 1) m = Math.max(m, tmp[i + 1]);
        if (r > 0) m = Math.max(m, tmp[i - COLS]);
        if (r < rows - 1) m = Math.max(m, tmp[i + COLS]);
        target = Math.max(0, m - 1);
        if (r === 0) target = Math.min(target, C.SURFACE_HEAT_CAP);
      }
      const cur = tmp[i];
      if (target >= cur) g.heat[i] = target;
      else if (force || clock % C.HEAT_DECAY_EVERY === 0) g.heat[i] = cur - 1;
    }
  }
}

export function raining(s: State): boolean {
  return s.t >= s.rainAt && s.t < s.rainAt + C.RAIN_LEN;
}

export function stepWet(s: State, cols?: Set<number>, clock = s.t, rain = raining(s)): void {
  const g = s.g;
  const rows = C.PUSH_FLOOR + 1;
  const rainStart = rain && clock === s.rainAt;
  for (let c = 0; c < RIVER_COL; c++) {
    if (cols && !cols.has(c)) continue;
    for (let r = 0; r < rows; r++) {
      const i = idx(c, r);
      const open = isOpen(s, c, r) && r <= 1;
      if (rainStart && r === 0) g.wet[i] = Math.min(C.WET_MAX, g.wet[i] + C.RAIN_ADD);
      const period = open ? C.WET_DECAY_OPEN : C.WET_DECAY_BURIED;
      if (!(rain && open) && clock % period === period - 1 && g.wet[i] > 0) g.wet[i]--;
      if (g.mat[i] === M.ROT && clock - g.born[i] < C.ROT_FRESH) g.wet[i] = Math.max(g.wet[i], C.ROT_MIN_WET);
      if (c === RIVER_COL - 1) g.wet[i] = Math.max(g.wet[i], C.RIVER_BANK_WET);
    }
    if (clock % C.WET_SINK_EVERY === 0) {
      for (let r = rows - 1; r > 0; r--) {
        const a = idx(c, r - 1), b = idx(c, r);
        if (g.wet[a] > g.wet[b]) g.wet[b]++;
      }
    }
  }
}

export function stepMaterials(s: State, cols?: Set<number>, clock = s.t): void {
  const g = s.g;
  const rows = C.PUSH_FLOOR + 1;
  for (let c = 0; c < RIVER_COL; c++) {
    if (cols && !cols.has(c)) continue;
    for (let r = 0; r < rows; r++) {
      const i = idx(c, r);
      const m = g.mat[i];
      const hotEnough = g.heat[i] >= 2;
      if (m === M.BARK) {
        if (hotEnough) {
          g.hot[i]++;
          if (isOpen(s, c, r)) {
            if (g.hot[i] >= C.BARK_BURN) setCell(g, i, M.ASH, clock);
          } else if (g.hot[i] >= C.TAR_AT) {
            g.mat[i] = M.TAR;
            g.born[i] = s.t;
          }
        }
      } else if (m === M.TAR) {
        if (hotEnough && !isOpen(s, c, r) && r >= C.CHAR_MIN_ROW) {
          g.hot[i]++;
          if (g.hot[i] >= C.CHAR_AT) {
            g.mat[i] = M.CHAR;
            g.born[i] = s.t;
          }
        }
      } else if (m === M.ROT && g.waste[i] === 2) {
        // sown on purpose: it comes up as food
        if (clock - g.born[i] >= C.SOW_GROW) g.mat[i] = M.ROOT;
      } else if ((m === M.ROT || m === M.ASH) && g.seedy[i]) {
        if (r <= C.SPROUT_MAX_ROW && soilAbove(g, c, r) <= C.SPROUT_MAX_COVER && g.wet[i] >= C.SPROUT_WET) {
          g.hot[i]++;
          if (g.hot[i] >= C.SPROUT_TIME) {
            g.mat[i] = M.SPROUT;
            g.born[i] = s.t;
            g.waste[i] = 0;
          }
        }
      }
    }
    if (clock % 20 === 0) {
      for (let r = 0; r < rows; r++) {
        const i = idx(c, r);
        if (g.mat[i] === M.SOIL && (r >= C.OLD_SOIL_ROW || clock - g.born[i] > C.OLD_SOIL_AGE)) g.mat[i] = M.OLD;
      }
    }
  }
}

const LOOSE = new Set<number>([M.ROT, M.BONE, M.ASH, M.SPROUT, M.ROOT]);
export function soilAbove(g: Grid, c: number, r: number): number {
  let n = 0;
  for (let k = 0; k < r; k++) if (!LOOSE.has(g.mat[idx(c, k)])) n++;
  return n;
}

/** Pit waste sinks one row a day, to the pit floor. */
export function settle(s: State): void {
  const g = s.g;
  for (let c = 0; c < RIVER_COL; c++) {
    for (let r = C.SETTLE_FLOOR - 1; r >= 0; r--) {
      const a = idx(c, r), b = idx(c, r + 1);
      if (g.waste[a] === 1 && !g.waste[b] && g.mat[b] !== M.FALLEN) {
        for (const k of PHYS) {
          const x = g[k][a];
          g[k][a] = g[k][b];
          g[k][b] = x;
        }
      }
    }
  }
}

export function regrow(s: State): void {
  const g = s.g;
  for (let c = 0; c < RIVER_COL; c++) {
    if (s.t - s.rootHarvest[c] < C.ROOT_REGROW) continue;
    let have = 0;
    for (let r = 0; r < C.ROOT_ROWS; r++) if (g.mat[idx(c, r)] === M.ROOT) have++;
    if (have >= s.rootFull[c]) continue;
    for (let r = 0; r < C.ROOT_ROWS; r++) {
      const i = idx(c, r);
      if (g.mat[i] === M.SOIL || g.mat[i] === M.OLD) {
        setCell(g, i, M.ROOT, s.t, { seedy: chance(s, C.GEN_ROOT_SEEDY) ? 1 : 0, wet: g.wet[i] });
        break;
      }
    }
    s.rootHarvest[c] = s.t - C.ROOT_REGROW + Math.floor(C.ROOT_REGROW / Math.max(1, s.rootFull[c]));
  }
}

export function stepSmell(s: State): void {
  const g = s.g;
  const src = new Array<number>(COLS).fill(0);
  for (let c = 0; c < RIVER_COL; c++) {
    for (let r = 0; r < C.ROWS_VISIBLE; r++) {
      const i = idx(c, r);
      if (g.mat[i] !== M.ROT || g.wet[i] < 1 || s.t - g.born[i] <= C.ROT_SMELL_AGE) continue;
      if (soilAbove(g, c, r) > C.ROT_SMELL_MAX_ROW) break; // under two rows of soil: no smell
      src[c] += C.SMELL_SOURCE;
    }
  }
  const a = s.smell.map((v, c) => v * C.SMELL_KEEP + src[c]);
  const b = a.map((v, c) => v * (1 - 2 * C.SMELL_SPREAD) + C.SMELL_SPREAD * ((a[c - 1] ?? 0) + (a[c + 1] ?? 0)));
  const w = s.wind;
  s.smell = b.map((v, c) => {
    const up = b[c - w] ?? 0;
    return c === RIVER_COL ? 0 : v * (1 - C.SMELL_WIND) + up * C.SMELL_WIND;
  });
}

/** Columns where something buried is cooking: bark or tar under soil at heat >= 2. Smoke rises there. */
export function smoke(s: State): number[] {
  const out: number[] = [];
  for (let c = 0; c < RIVER_COL; c++)
    for (let r = 1; r <= C.PUSH_FLOOR; r++) {
      const i = idx(c, r);
      const m = s.g.mat[i];
      if ((m === M.BARK || (m === M.TAR && r >= C.CHAR_MIN_ROW)) && s.g.heat[i] >= 2 && !isOpen(s, c, r)) {
        out.push(c);
        break;
      }
    }
  return out;
}

export function surfaceRot(s: State): number[] {
  const out: number[] = [];
  for (let c = 0; c < RIVER_COL; c++) {
    const i = idx(c, 0);
    if (s.g.mat[i] === M.ROT && s.t - s.g.born[i] >= C.EYES_ROT_AGE) out.push(c);
  }
  return out;
}
