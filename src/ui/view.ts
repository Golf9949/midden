import { C, type QtyKey } from '../config/era1.ts';
import { hooks } from '../sim/hooks.ts';
import { bestVerb, capacity, qtyShown, used, visible } from '../sim/mind.ts';
import { M, type Item, type State } from '../sim/types.ts';
import { cutRows, idx, raining, RIVER_COL, smoke } from '../sim/world.ts';
import { isNight } from '../sim/hyp.ts';
import { LABEL, NOUN, QTY_NOUN } from '../text/era1.ts';

export const GLYPH: Record<number, string> = {
  [M.SOIL]: '.', [M.OLD]: ':', [M.STONE]: 'o', [M.FLINT]: '^', [M.BARK]: '=', [M.BONE]: '¦', [M.ROT]: '%', [M.ASH]: ',',
  [M.ROOT]: '"', [M.RIVER]: '≈', [M.TAR]: '◆', [M.CHAR]: '▓', [M.SPROUT]: 'ʎ',
};

export function glyphOf(mat: number, ch: number): string {
  if (mat === M.MARK || mat === M.FALLEN) return String.fromCharCode(ch);
  if (mat >= 32) for (const h of hooks()) { const g = h.glyph?.(mat); if (g) return g; }
  return GLYPH[mat] ?? ' ';
}


const TAKEABLE: number[] = [M.ROOT, M.BARK, M.FLINT, M.MARK, M.TAR, M.CHAR, M.SPROUT, M.FALLEN];
const KNOWN: Record<number, string> = { [M.TAR]: 'black', [M.CHAR]: 'coldwood', [M.SPROUT]: 'green' };
function known(s: State, mat: number): boolean {
  const tag = KNOWN[mat];
  return !!tag && s.items.some((it) => it.tag === tag);
}

export interface MemCell {
  ch: string;
  cls: string;
  id: number; // item id, -1 none
}

/**
 * Lay the memory panel out as a fixed grid of cells, one glyph per cell.
 * What the band knows sits at the top, bright. Who the band is sits at the bottom, dim.
 * Between them, a dot for every cell of memory still free. A death takes forty dots away.
 * Pure: tests use it too.
 */
export function layoutMemory(s: State, sel = -1): MemCell[] {
  const W = C.PANEL_COLS;
  const R = C.PANEL_ROWS;
  const total = W * R;
  // lay a list of items into rows, word-wrapped, never splitting a word, two cells between items
  const flow = (items: [Item, string][]): MemCell[][] => {
    const rows: MemCell[][] = [[]];
    const room = () => W - rows[rows.length - 1].length;
    for (const [it, cls] of items) {
      let text = visible(it);
      let c = cls;
      if (it.writing !== undefined) {
        const prog = 1 - (it.writing - s.t) / C.TEACH_TIME;
        const g = Array.from(text);
        text = g.slice(0, Math.max(1, Math.ceil(prog * g.length))).join('');
        c += ' writing';
      }
      if (it.id === sel) c += ' sel';
      const words = text.split(' ');
      if (it.pinned && it.kind !== 'person') words.unshift('o');
      const len = Array.from(text).length + (it.pinned && it.kind !== 'person' ? 2 : 0);
      // start the item on a fresh row if it would fit there but not here
      if (rows[rows.length - 1].length && len + 1 > room() && len <= W) rows.push([]);
      words.forEach((w, k) => {
        const glyphs = Array.from(w);
        const lead = rows[rows.length - 1].length ? 1 : 0;
        if (lead + glyphs.length > room()) rows.push([]);
        const row = rows[rows.length - 1];
        if (row.length) row.push({ ch: ' ', cls: k === 0 ? 'gap' : c + ' gapin', id: k === 0 ? -1 : it.id });
        const pin = it.pinned && it.kind !== 'person' && k === 0;
        for (const ch of glyphs) row.push({ ch, cls: pin ? 'pin' : c, id: it.id });
      });
    }
    return rows.filter((r) => r.length);
  };
  const byId = (a: Item, b: Item) => a.id - b.id;
  const known: [Item, string][] = [];
  for (const it of s.items.filter((x) => x.kind === 'verb').sort(byId)) known.push([it, 'verb' + (it.holder >= 0 ? ' held' : '')]);
  for (const it of s.items.filter((x) => x.kind === 'entry').sort(byId))
    known.push([it, (it.tag === 'marks' ? 'entry marks' : 'entry') + (it.holder >= 0 ? ' held' : '')]);
  for (const it of s.items.filter((x) => x.kind === 'rite').sort(byId)) known.push([it, 'rite']);
  for (const it of s.items.filter((x) => x.kind === 'person' && x.person === undefined).sort(byId)) known.push([it, 'person ghost']);
  const band: [Item, string][] = [];
  const seated = s.people.filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat);
  for (const p of seated) {
    const it = s.items.find((x) => x.kind === 'person' && x.person === p.id);
    if (!it) continue;
    let cls = p.seat % 2 ? 'person alt' : 'person';
    if (s.hungry) cls += ' hungry';
    if (p.fever >= 0) cls += ' fever';
    band.push([it, cls]);
  }
  const top = flow(known);
  // the band runs as one dim strip at the bottom, names one after another
  const strip: MemCell[] = [];
  for (const [it, cls] of band) {
    if (strip.length) strip.push({ ch: ' ', cls: 'gap', id: -1 });
    for (const ch of Array.from(visible(it))) strip.push({ ch, cls, id: it.id });
  }
  const out: MemCell[] = new Array(total);
  let k = 0;
  top.forEach((row, n) => {
    for (const c of row) if (k < total) out[k++] = c;
    if (n < top.length - 1) while (k % W && k < total) out[k++] = { ch: ' ', cls: 'wrap', id: -1 };
    else if (k % W && k < total) out[k++] = { ch: ' ', cls: 'gap', id: -1 };
  });
  const bottomStart = Math.max(k, total - strip.length);
  // free memory, as dots, between what is known and who knows it
  let free = Math.max(0, capacity(s) - used(s));
  const over = used(s) > capacity(s);
  for (; k < bottomStart; k++) {
    if (free > 0) {
      out[k] = { ch: '·', cls: 'free', id: -1 };
      free--;
    } else out[k] = { ch: ' ', cls: over ? 'dark over' : 'dark', id: -1 };
  }
  for (const c of strip) if (k < total) out[k++] = c;
  for (; k < total; k++) out[k] = { ch: ' ', cls: 'dark', id: -1 };
  return out;
}

export interface KnowChip {
  key: string; // stable per chip
  label: string;
  kind: 'verb' | 'entry' | 'marks';
  ids: number[]; // the items behind the chip; marks fold many into one
}

/**
 * The simple 'we know' list: the band's verbs first, then what it has found, oldest first.
 * Every collected letter folds into one 'marks' chip. People and rites are not shown in this slice.
 * Pure: tests use it too.
 */
export function knowList(s: State): KnowChip[] {
  const byId = (a: Item, b: Item) => a.id - b.id;
  const out: KnowChip[] = [];
  for (const it of s.items.filter((x) => x.kind === 'verb').sort(byId))
    out.push({ key: `i${it.id}`, label: visible(it), kind: 'verb', ids: [it.id] });
  const marks = s.items.filter((x) => x.kind === 'entry' && x.tag === 'marks').sort(byId);
  let marksAt = -1;
  for (const it of s.items.filter((x) => x.kind === 'entry').sort(byId)) {
    if (it.tag === 'marks') {
      if (marksAt < 0) {
        marksAt = out.length;
        out.push({ key: 'marks', label: NOUN.marks, kind: 'marks', ids: marks.map((m) => m.id) });
      }
      continue;
    }
    out.push({ key: `i${it.id}`, label: visible(it), kind: 'entry', ids: [it.id] });
  }
  return out.filter((c) => c.label.trim().length > 0);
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
  pointing?: boolean;
  know?: KnowUi;
  beckonCells?: { col: number; row: number }[];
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
      cls = 'pile' + (ui.pile ? ' sel' : ' beckon');
    }
    const f = s.fires.find((x) => x.col === c && (x.seen || x.kind === 'carried'));
    if (f && f.lit) {
      // a fire runs down where anyone can see it
      const left = f.kind === 'hearth' ? s.supply.bark * C.HEARTH_BURN_EVERY + (f.fuelAt - s.t) : f.until - s.t;
      if (f.kind === 'hearth' && !C.DANGER) {
        // the hearth cannot go out in this slice: it only dims, and asks for nothing
        ch = left > 60 ? '*' : '+';
        cls = 'fire' + (left > 60 ? '' : ' low');
      } else {
        ch = left > 60 ? '*' : left > 24 ? '+' : '·';
        cls = 'fire' + (left > 60 ? '' : ' low beckon');
      }
    }
    else if (f && f.kind === 'hearth' && f.seen) { ch = ','; cls = 'ember beckon'; }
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
      // what can be acted on right now, gently
      if (s.cuts === 0 && r === 0 && c === C.HEARTH_COL) cls += ' beckon';
      if (inCut && TAKEABLE.includes(g.mat[i]) && !known(s, g.mat[i])) cls += ' beckon';
      if (t && t.phase === 'cut' && ((inPatch(c, t.test, r) && !t.cutT) || (inPatch(c, t.ctrl, r) && !t.cutC))) cls += ' beckon';
      if (ui.beckonCells?.some((b) => b.col === c && b.row === r) && !cls.includes('beckon')) cls += ' beckon';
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
  if (!C.FULL_MIND) {
    renderKnow(s, document.getElementById('know')!, ui);
    return [];
  }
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
  if (C.FULL_MIND && s.people.filter((p) => p.appeared).length >= 2) keys.push('band');
  if (bestVerb(s, 'count')) keys.push('nights');
  return keys;
}

export interface KnowUi {
  sel: number;
  beckon: number[]; // item ids that should breathe
  fresh: number[]; // item ids just found
  link: boolean; // link mode: everything here can be picked
}

function renderKnow(s: State, el: HTMLElement, ui: UiMarks): void {
  const chips = knowList(s);
  const k = ui.know;
  const sig = JSON.stringify([chips.map((c) => [c.key, c.label, c.kind]), k?.sel ?? ui.sel, k?.beckon, k?.fresh, k?.link]);
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.textContent = '';
  if (!chips.length) {
    const e = document.createElement('span');
    e.className = 'none';
    e.textContent = LABEL.nothing;
    el.appendChild(e);
    return;
  }
  for (const c of chips) {
    const b = document.createElement('button');
    b.className = `chip ${c.kind}`;
    if (c.ids.includes(k?.sel ?? ui.sel)) b.className += ' on';
    if (k?.beckon.some((id) => c.ids.includes(id))) b.className += ' beckon';
    if (k?.fresh.some((id) => c.ids.includes(id))) b.className += ' fresh';
    b.dataset.key = c.key;
    b.textContent = c.label;
    el.appendChild(b);
  }
}

function renderSupply(s: State, el: HTMLElement, ui: UiMarks): void {
  const keys = supplyKeys(s);
  const sig = keys.map((k) => k + qtyShown(s, k) + (ui.qtyPicks.includes(k) ? '*' : '')).join('|');
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.textContent = '';
  if (!C.FULL_MIND && keys.length) {
    const l = document.createElement('span');
    l.className = 'label';
    l.textContent = LABEL.have;
    el.appendChild(l);
  }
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
