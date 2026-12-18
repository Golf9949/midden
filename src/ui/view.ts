import { C, type QtyKey } from '../config/era1.ts';
import { hooks } from '../sim/hooks.ts';
import { bestVerb, capacity, cost, qtyShown, visible } from '../sim/mind.ts';
import { M, type Item, type State } from '../sim/types.ts';
import { cutRows, idx, raining, RIVER_COL } from '../sim/world.ts';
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

/** Lay the memory panel out as a fixed grid of cells. Pure: tests use it too. */
export function layoutMemory(s: State, sel = -1): MemCell[] {
  const W = C.PANEL_COLS;
  const total = W * C.PANEL_ROWS;
  const cap = capacity(s);
  const cells: MemCell[] = [];
  let usedCost = 0;
  const blank = (): MemCell => ({ ch: ' ', cls: 'wrap', id: -1 });
  // place a run of cells; never split a word across rows
  const place = (run: MemCell[]) => {
    const col = cells.length % W;
    if (col + run.length > W && col !== 0 && run.length <= W) while (cells.length % W !== 0) cells.push(blank());
    for (const c of run) cells.push(c);
  };
  const push = (it: Item, cls: string) => {
    let text = visible(it);
    usedCost += cost(it);
    if (it.writing !== undefined) {
      const prog = 1 - (it.writing - s.t) / C.TEACH_TIME;
      text = text.slice(0, Math.max(1, Math.ceil(prog * text.length)));
      cls += ' writing';
    }
    const extra = it.id === sel ? ' sel' : '';
    const lead: MemCell[] = [];
    if (it.pinned && it.kind !== 'person') lead.push({ ch: 'o', cls: 'pin' + extra, id: it.id }, { ch: ' ', cls: 'gap' + extra, id: it.id });
    else if (cells.length % W !== 0) lead.push({ ch: ' ', cls: 'gap' + extra, id: it.id });
    const words = text.split(' ');
    words.forEach((w, k) => {
      const run: MemCell[] = k === 0 ? [...lead] : [{ ch: ' ', cls: cls + extra, id: it.id }];
      for (const ch of w) run.push({ ch, cls: cls + extra, id: it.id });
      if (k > 0 && (cells.length % W) + run.length > W) {
        run.shift();
        while (cells.length % W !== 0) cells.push(blank());
      }
      place(run);
    });
  };
  const people = s.items.filter((it) => it.kind === 'person').sort((a, b) => a.id - b.id);
  const living = people.filter((it) => it.person !== undefined);
  const ghosts = people.filter((it) => it.person === undefined);
  living.forEach((p, n) => {
    const per = s.people.find((q) => q.id === p.person);
    let cls = n % 2 ? 'person alt' : 'person';
    if (s.hungry) cls += ' hungry';
    if (per && per.fever >= 0) cls += ' fever';
    push(p, cls);
    for (const it of s.items.filter((x) => x.holder === p.person && x.kind !== 'person').sort((a, b) => a.id - b.id)) push(it, it.kind);
  });
  for (const g of ghosts) push(g, 'person ghost');
  for (const kind of ['entry', 'verb', 'rite'] as const)
    for (const it of s.items.filter((x) => x.kind === kind && x.holder < 0).sort((a, b) => a.id - b.id)) push(it, kind);
  const over = usedCost > cap;
  let free = Math.max(0, cap - usedCost);
  const out: MemCell[] = [];
  for (let k = 0; k < total; k++) {
    const c = cells[k];
    if (c) out.push(c.cls === 'wrap' ? { ch: ' ', cls: 'wrap', id: -1 } : { ...c, cls: c.cls + (over ? ' over' : '') });
    else if (free > 0) {
      out.push({ ch: '·', cls: 'free', id: -1 });
      free--;
    } else out.push({ ch: ' ', cls: 'dark', id: -1 });
  }
  return out;
}

export function memHidden(s: State): boolean {
  return !s.people.some((p) => p.appeared);
}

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
  for (let c = 0; c < C.COLS; c++) {
    let ch = ' ', cls = '';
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
    if (f && f.lit) { ch = '*'; cls = 'fire'; }
    else if (f && f.kind === 'hearth' && f.seen) { ch = ','; cls = 'ember'; }
    if (s.eyes.some((e) => e.col === c)) { ch = '..'; cls = 'eyes'; }
    if (night && lit(c)) cls += ' lit';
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
        if (riverKnown) { ch = '≈'; cls = 'river'; }
      } else if (g.sT[i] >= 0) {
        const live = g.sT[i] === s.t;
        const mat = live ? g.mat[i] : g.sMat[i];
        ch = glyphOf(mat, live ? g.ch[i] : g.sCh[i]);
        const age = s.t - g.sT[i];
        cls = live ? 'live' : age < C.DAY ? 'd1' : age < 2 * C.DAY ? 'd2' : 'd3';
        if (mat === M.SOIL) cls += ' soil';
        else if (mat === M.OLD) cls += ' old';
        if (inCut) {
          if (g.heat[i] > 0) cls += ` h${g.heat[i]}`;
          if (g.wet[i] > 0) cls += ` w${g.wet[i]}`;
        }
      }
      if (r === 0 && g.heat[i] >= 2 && c !== RIVER_COL) cls += g.heat[i] >= 3 ? ' warm hot' : ' warm';
      if (inCut) cls += ' cutcol';
      if (t && inPatch(c, t.test, r)) cls += ' fence-t' + (t.phase === 'run' ? ' running' : '');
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
    n.textContent = k === 'band' ? 'band' : QTY_NOUN[k];
    const w = document.createElement('span');
    w.textContent = qtyShown(s, k);
    q.append(n, w);
    el.appendChild(q);
  }
}
