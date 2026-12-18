import { C, type QtyKey } from '../config/era1.ts';
import { hooks } from '../sim/hooks.ts';
import { bestVerb, capacity, cost, qtyShown, visible } from '../sim/mind.ts';
import { M, type Item, type State } from '../sim/types.ts';
import { cutRows, idx, raining, RIVER_COL, smoke } from '../sim/world.ts';
import { isNight } from '../sim/hyp.ts';
import { QTY_NOUN } from '../text/era1.ts';

export const GLYPH: Record<number, string> = {
  [M.SOIL]: '.', [M.OLD]: ':', [M.STONE]: 'o', [M.FLINT]: '^', [M.BARK]: '=', [M.BONE]: '¦', [M.ROT]: '%', [M.ASH]: ',',
  [M.ROOT]: '"', [M.RIVER]: '≈', [M.TAR]: '◆', [M.CHAR]: '▓', [M.SPROUT]: 'ʎ',
};

export function glyphOf(mat: number, ch: number): string {
  if (mat === M.MARK || mat === M.FALLEN) return String.fromCharCode(ch);
  if (mat >= 32) for (const h of hooks()) { const g = h.glyph?.(mat); if (g) return g; }
  return GLYPH[mat] ?? ' ';
}


export interface MemCell {
  ch: string;
  cls: string;
  id: number; // item id, -1 none
}

/**
 * Lay the memory panel out as a fixed grid. Each person who has appeared owns one row of forty cells,
 * which is exactly the memory they carry: their name, what they hold, then room for what is spoken.
 * A hungry person's row is half dark; a dead person's row goes dark. Pure: tests use it too.
 */
export function layoutMemory(s: State, sel = -1): MemCell[] {
  const W = C.PANEL_COLS;
  const R = C.PANEL_ROWS;
  const grid: (MemCell | null)[] = new Array(W * R).fill(null);
  const capOf: number[] = new Array(R).fill(0);
  const seats = s.people.filter((p) => p.seat >= 0 && p.seat < R);
  for (const p of seats) capOf[p.seat] = p.alive ? (s.hungry ? C.CAP_HUNGRY : C.CAP_PER_PERSON) : 0;
  const totalCap = capacity(s);
  let usedCost = 0;
  const cellsFor = (it: Item, cls: string): MemCell[][] => {
    let text = visible(it);
    if (it.writing !== undefined) {
      const prog = 1 - (it.writing - s.t) / C.TEACH_TIME;
      text = text.slice(0, Math.max(1, Math.ceil(prog * text.length)));
      cls += ' writing';
    }
    const extra = it.id === sel ? ' sel' : '';
    const words = text.split(' ').map((w) => [...w].map((ch) => ({ ch, cls: cls + extra, id: it.id })));
    if (it.pinned && it.kind !== 'person') words.unshift([{ ch: 'o', cls: 'pin' + extra, id: it.id }]);
    return words;
  };
  // write words into a row from column `at`, wrapping into `next` rows when allowed; returns the new cursor or null
  const cursor = { row: 0, col: 0 };
  const fits = (row: number, col: number, len: number, limit: number) => col + len <= limit;
  const rowStart: number[] = new Array(R).fill(0);
  const place = (words: MemCell[][], rows: number[], startCol: number, first: boolean, limit?: number): boolean => {
    let ri = 0;
    let col = startCol;
    const id = words[0]?.[0]?.id ?? -1;
    const gapCls = words[0]?.[0]?.cls.split(' ')[0] ?? 'gap';
    const plan: [number, number, MemCell][] = [];
    for (let k = 0; k < words.length; k++) {
      const w = words[k];
      const lead = (k === 0 && !first) || k > 0 ? 1 : 0;
      while (ri < rows.length && !fits(rows[ri], col, w.length + (col === 0 ? 0 : lead), limit ?? capOf[rows[ri]])) {
        // the end of a row that a word could not fit into is lost, not free
        for (let c = col; c < capOf[rows[ri]]; c++) if (!grid[rows[ri] * W + c]) plan.push([rows[ri], c, { ch: ' ', cls: 'wrap', id: -1 }]);
        ri++;
        col = ri < rows.length ? rowStart[rows[ri]] : 0;
      }
      if (ri >= rows.length) return false;
      if (col !== 0 && lead) {
        plan.push([rows[ri], col, { ch: ' ', cls: gapCls + (k > 0 ? ' gapin' : ' gap'), id }]);
        col++;
      }
      for (const c of w) plan.push([rows[ri], col++, c]);
    }
    for (const [r, c, cell] of plan) grid[r * W + c] = cell;
    cursor.row = rows[ri];
    cursor.col = col;
    return true;
  };
  const pool: [Item, string][] = [];
  const ends: number[] = new Array(R).fill(0);
  const order = [...seats].sort((a, b) => a.seat - b.seat);
  for (const p of order) {
    const it = s.items.find((x) => x.kind === 'person' && x.person === p.id);
    if (!it || !p.alive) continue;
    usedCost += cost(it);
    let cls = p.seat % 2 ? 'person alt' : 'person';
    if (s.hungry) cls += ' hungry';
    if (p.fever >= 0) cls += ' fever';
    place(cellsFor(it, cls), [p.seat], 0, true, W);
    let col = cursor.col;
    for (const h of s.items.filter((x) => x.holder === p.id && x.kind !== 'person').sort((a, b) => a.id - b.id)) {
      usedCost += cost(h);
      if (place(cellsFor(h, h.kind + ' held'), [p.seat], col, false)) col = cursor.col;
      else pool.push([h, h.kind]);
    }
    ends[p.seat] = col;
    rowStart[p.seat] = col === 0 ? 0 : col + 1;
  }
  for (const it of s.items.filter((x) => x.kind === 'person' && x.person === undefined)) {
    usedCost += cost(it);
    pool.push([it, 'person ghost']);
  }
  for (const kind of ['entry', 'verb', 'rite'] as const)
    for (const it of s.items.filter((x) => x.kind === kind && x.holder < 0).sort((a, b) => a.id - b.id)) {
      usedCost += cost(it);
      pool.push([it, kind]);
    }
  // spoken things fill the room left in the living rows, in seat order
  const living = order.filter((p) => p.alive).map((p) => p.seat);
  let ri = 0;
  let col = living.length ? ends[living[0]] : 0;
  const spill: [Item, string][] = [];
  for (const [it, cls] of pool) {
    const len = glyphLen(visible(it)) + 1;
    if (ri < living.length && col + len > (capOf[living[ri]] ?? 0) && len <= C.CAP_HUNGRY) {
      ri++;
      col = ri < living.length ? rowStart[living[ri]] : 0;
    }
    const rows = living.slice(ri);
    if (!rows.length || !place(cellsFor(it, cls), rows, col, col === 0)) {
      spill.push([it, cls]);
      continue;
    }
    ri = living.indexOf(cursor.row);
    col = cursor.col;
  }
  // whatever does not fit shows in the dark, losing letters
  // over capacity: only in the dark, never between the living's words
  const darkFree = (k: number) => !grid[k] && k % W >= capOf[Math.floor(k / W)];
  let k = 0;
  for (const [it] of spill) {
    for (const w of cellsFor(it, it.kind + ' over')) {
      while (k < W * R && !darkFree(k)) k++;
      for (const c of w) {
        while (k < W * R && !darkFree(k)) k++;
        if (k < W * R) grid[k++] = c;
      }
      k++;
    }
  }
  void totalCap;
  void usedCost;
  const out: MemCell[] = [];
  for (let r = 0; r < R; r++)
    for (let c = 0; c < W; c++) {
      const cell = grid[r * W + c];
      if (cell) out.push(cell);
      else if (c < capOf[r]) out.push({ ch: '·', cls: 'free', id: -1 });
      else out.push({ ch: ' ', cls: 'dark', id: -1 });
    }
  return out;
}

export function memHidden(s: State): boolean {
  return !s.people.some((p) => p.appeared);
}

const glyphLen = (t: string) => Array.from(t).length;

export interface View {
  sky: HTMLElement[];
  air: HTMLElement[];
  ground: HTMLElement[][];
  mem: HTMLElement[];
  supply: HTMLElement;
}

function cell(parent: HTMLElement): HTMLElement {
  const e = document.createElement('span');
  e.className = 'c';
  parent.appendChild(e);
  return e;
}

export function buildView(rows: number): View {
  const sky = document.getElementById('sky')!;
  const air = document.getElementById('air')!;
  const ground = document.getElementById('ground')!;
  const mem = document.getElementById('mem')!;
  const v: View = { sky: [], air: [], ground: [], mem: [], supply: document.getElementById('supply')! };
  for (let c = 0; c < C.COLS; c++) {
    v.sky.push(cell(sky));
    v.air.push(cell(air));
  }
  for (let r = 0; r < rows; r++) {
    const row = document.createElement('div');
    row.className = 'row';
    ground.appendChild(row);
    v.ground.push([]);
    for (let c = 0; c < C.COLS; c++) v.ground[r].push(cell(row));
  }
  for (let k = 0; k < C.PANEL_COLS * C.PANEL_ROWS; k++) v.mem.push(cell(mem));
  return v;
}

function put(e: HTMLElement, text: string, cls: string): void {
  if (e.textContent !== text) e.textContent = text;
  const full = 'c ' + cls;
  if (e.className !== full) e.className = full;
}

export interface UiMarks {
  pile: boolean;
  sel: number;
  mark: { col: number; row: number } | null;
  picks: { col: number; row: number }[];
  qtyPicks: string[];
  pointing?: boolean;
}

export function render(s: State, v: View, ui: UiMarks): MemCell[] {
  const night = isNight(s);
  const ph = s.t % C.DAY;
  document.body.classList.toggle('night', night);
  document.body.classList.toggle('dusk', !night && ph > C.DAY - C.NIGHT - 24);
  const lean = `${s.wind * 14}deg`;
  document.documentElement.style.setProperty('--lean', lean);
  // sky
  const rain = raining(s);
  const marks = hooks().flatMap((h) => h.skyMarks?.(s) ?? []);
  for (let c = 0; c < C.COLS; c++) {
    const m = marks.find((x) => x.col === c);
    if (m) put(v.sky[c], m.ch, 'mark');
    else put(v.sky[c], rain ? "'" : ' ', rain ? 'rain' : '');
  }
  // air line
  const H = C.HEARTH_COL;
  const lit = (c: number) => s.fires.some((f) => f.lit && Math.abs(f.col - c) <= 2);
  const smoking = smoke(s);
  for (let c = 0; c < C.COLS; c++) {
    let ch = ' ', cls = '';
    if (smoking.includes(c)) {
      ch = "'";
      cls = 'smoke';
    }
    const sm = s.smell[c];
    if (sm > C.SMELL_SHOW) {
      ch = '~';
      cls = 'smell ' + (sm > C.SMELL_FEVER ? 's3' : sm > C.SMELL_FEVER * 0.6 ? 's2' : 's1');
    }
    if (s.pile && (c === H + 1 || c === H + 2)) {
      ch = c === H + 1 ? '%' : '¦';
      cls = 'pile' + (ui.pile ? ' sel' : '');
    }
    const f = s.fires.find((x) => x.col === c && (x.seen || x.kind === 'carried'));
    if (f && f.lit) {
      // a fire runs down where anyone can see it
      const left = f.kind === 'hearth' ? s.supply.bark * C.HEARTH_BURN_EVERY + (f.fuelAt - s.t) : f.until - s.t;
      ch = left > 60 ? '*' : left > 24 ? '+' : '·';
      cls = 'fire' + (left > 60 ? '' : ' low');
    }
    else if (f && f.kind === 'hearth' && f.seen) { ch = ','; cls = 'ember'; }
    const eye = s.eyes.find((e) => e.col === c);
    if (eye) { ch = '..'; cls = 'eyes' + ((eye.next - s.t) % C.EYES_STEP > C.EYES_STEP - 2 ? ' blink' : ''); }
    if (night && lit(c)) cls += ' lit';
    if (f && f.lit) cls += ' target';
    put(v.air[c], ch, cls);
  }
  // ground
  const g = s.g;
  const rows = v.ground.length;
  const cut = s.cut;
  const open = cutRows(s);
  const riverKnown = g.sT[idx(RIVER_COL - 1, 0)] >= 0 || g.sT[idx(RIVER_COL - 2, 0)] >= 0;
  const t = s.test;
  const inPatch = (c: number, centre: number, r: number) => centre >= 0 && Math.abs(c - centre) <= 1 && r < C.PATCH_ROWS;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < C.COLS; c++) {
      const i = idx(c, r);
      let ch = ' ';
      let cls = 'u';
      const inCut = !!cut && cut.col === c && r <= open;
      if (c === RIVER_COL) {
        if (riverKnown) { ch = '≈'; cls = 'river target'; }
      } else if (g.sT[i] >= 0) {
        const live = g.sT[i] === s.t;
        const mat = live ? g.mat[i] : g.sMat[i];
        ch = glyphOf(mat, live ? g.ch[i] : g.sCh[i]);
        const age = s.t - g.sT[i];
        cls = live ? 'live' : age < C.DAY ? 'd1' : age < 2 * C.DAY ? 'd2' : 'd3';
        if (live && (mat === M.TAR || mat === M.CHAR || mat === M.SPROUT) && s.t - g.born[i] < C.DAY / 2) cls += ' freshly';
        if (mat === M.SOIL) cls += ' soil';
        else if (mat === M.OLD) cls += ' old';
        const fenced = !!t && t.phase !== 'fence' && t.phase !== 'arrange' && (inPatch(c, t.test, r) || inPatch(c, t.ctrl, r));
        if (inCut || fenced) {
          if (g.heat[i] > 0) cls += ` h${g.heat[i]}`;
          if (g.wet[i] > 0) cls += ` w${g.wet[i]}`;
        }
      }
      if (r === 0 && g.heat[i] >= 2 && c !== RIVER_COL) cls += g.heat[i] >= 3 ? ' warm hot' : ' warm';
      if (inCut) cls += ' cutcol';
      if (t && inPatch(c, t.test, r)) cls += ' fence-t' + (t.phase === 'run' ? ' running' : '') + (ui.pointing ? ' point' : '');
      if (t && inPatch(c, t.ctrl, r)) cls += ' fence-c' + (t.phase === 'run' ? ' running' : '');
      if (ui.mark && ui.mark.col === c && ui.mark.row === r) cls += ' marked';
      if (ui.picks.some((p) => p.col === c && p.row === r)) cls += ' pick';
      if (night && lit(c)) cls += ' lit';
      put(v.ground[r][c], ch, cls);
    }
  }
  // quantities
  renderSupply(s, v.supply, ui);
  // memory
  const cells = layoutMemory(s, ui.sel);
  const hidden = memHidden(s);
  document.getElementById('mem')!.style.visibility = hidden ? 'hidden' : 'visible';
  for (let k = 0; k < cells.length; k++) put(v.mem[k], cells[k].ch, cells[k].cls);
  return cells;
}

export function supplyKeys(s: State): QtyKey[] {
  const keys: QtyKey[] = [];
  if (s.met.food) keys.push('food');
  if (s.met.bark) keys.push('bark');
  if (s.met.flint) keys.push('flint');
  if (s.people.filter((p) => p.appeared).length >= 2) keys.push('band');
  if (bestVerb(s, 'count')) keys.push('nights');
  return keys;
}

function renderSupply(s: State, el: HTMLElement, ui: UiMarks): void {
  const keys = supplyKeys(s);
  const sig = keys.map((k) => k + qtyShown(s, k) + (ui.qtyPicks.includes(k) ? '*' : '')).join('|');
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.textContent = '';
  for (const k of keys) {
    const q = document.createElement('span');
    q.className = 'q' + (ui.qtyPicks.includes(k) ? ' pick' : '');
    q.dataset.q = k;
    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = k === 'band' ? 'us' : QTY_NOUN[k];
    const w = document.createElement('span');
    w.textContent = qtyShown(s, k);
    q.append(n, w);
    el.appendChild(q);
  }
}
