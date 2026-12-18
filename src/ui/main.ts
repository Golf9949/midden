import './style.css';
import { C, TICK_MS, type QtyKey } from '../config/era1.ts';
import { directorStep } from '../director/director.ts';
import { deepFlag, install } from '../sealed/index.ts';
import { act, createGame, hearth, isNight, tick, usable } from '../sim/game.ts';
import { visible } from '../sim/mind.ts';
import type { Action, Ref, State } from '../sim/types.ts';
import { cutRows, idx, RIVER_COL } from '../sim/world.ts';
import { ACT, LINES } from '../text/era1.ts';
import { load, save, wipe } from './persist.ts';
import { buildView, glyphOf, render, type MemCell, type UiMarks } from './view.ts';

install();

const params = new URLSearchParams(location.search);
const dev = new Set((params.get('dev') ?? '').split(',').filter(Boolean));
if (dev.has('reset')) {
  wipe();
  history.replaceState(null, '', location.pathname);
}
const seedParam = [...dev].find((d) => d.startsWith('seed='));

let s: State = load() ?? createGame(seedParam ? Number(seedParam.slice(5)) >>> 0 : (Math.random() * 2 ** 32) >>> 0, !dev.has('nodir'));
if (dev.has('deep')) deepFlag(s);
const rows = dev.has('deep') ? C.DEPTH : C.ROWS_VISIBLE;
const view = buildView(rows);

// fit everything on one screen: the ground and the panel share what the fixed bands leave
function fit(): void {
  const h = window.visualViewport?.height ?? innerHeight;
  const fixed = 44 + 44 + 34 + 44 + 58 + 14; // sky, air, speech, quantities, actions, borders and padding
  const left = Math.max(200, h - fixed);
  const mh = Math.max(12, Math.min(17, Math.floor((left * 0.42) / C.PANEL_ROWS)));
  const rh = Math.max(14, Math.min(28, Math.floor((left - mh * C.PANEL_ROWS) / rows)));
  document.documentElement.style.setProperty('--rh', `${rh}px`);
  document.documentElement.style.setProperty('--mh', `${mh}px`);
}
fit();
addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
try {
  navigator.storage?.persist?.();
} catch {
  /* best effort */
}

type Mode = 'idle' | 'pile' | 'link' | 'verb' | 'item';
const ui: UiMarks & { mode: Mode; bury: boolean; refs: Ref[] } = {
  mode: 'idle', bury: false, refs: [], pile: false, sel: -1, mark: null, picks: [], qtyPicks: [],
};
let cells: MemCell[] = [];

// ---------- speech

const sayEl = document.getElementById('say')!;
let sayUntil = 0;
function speak(text: string, hyp = false): void {
  sayEl.textContent = text;
  sayEl.classList.add('on');
  sayEl.classList.toggle('hyp', hyp);
  sayUntil = performance.now() + (C.DESC_SHOW * TICK_MS);
}

// ---------- effects

const groundEl = document.getElementById('ground')!;
const memEl = document.getElementById('mem')!;
let lastCells: MemCell[] = [];
let ending = false;

function effects(): void {
  for (const e of s.fx) {
    if (e.k === 'say') speak(String(e.text));
    else if (e.k === 'new') {
      groundEl.classList.remove('tremor');
      void groundEl.offsetWidth;
      groundEl.classList.add('tremor');
      try {
        if ('vibrate' in navigator) navigator.vibrate(15);
      } catch {
        /* not here */
      }
      flashItem(Number(e.id));
    } else if (e.k === 'death') fall(Number(e.id), Number(e.col));
    else if (e.k === 'sink') fallItem(Number(e.id), C.HEARTH_COL);
    else if (e.k === 'breathe') {
      memEl.classList.add('breathe');
      setTimeout(() => memEl.classList.remove('breathe'), 500);
    } else if (e.k === 'end') endSlice();
  }
  s.fx = [];
}

const fresh = new Map<number, number>();
function flashItem(id: number): void {
  fresh.set(id, performance.now() + 420);
}

function cellRect(k: number): DOMRect {
  return view.mem[k].getBoundingClientRect();
}

function fallItem(itemId: number, col: number): void {
  const ks: number[] = [];
  lastCells.forEach((c, k) => c.id === itemId && c.cls !== 'gap' && c.cls !== 'pin' && ks.push(k));
  dropLetters(ks.map((k) => [lastCells[k].ch, cellRect(k)] as const), col);
}

function fall(personId: number, col: number): void {
  const it = lastItems.find((x) => x.kind === 'person' && x.person === personId);
  if (it) fallItem(it.id, col);
}

function dropLetters(letters: readonly (readonly [string, DOMRect])[], col: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = view.ground[0][col].getBoundingClientRect();
  letters.forEach(([ch, r], n) => {
    const e = document.createElement('span');
    e.className = 'fall';
    e.textContent = ch;
    e.style.left = `${r.left}px`;
    e.style.top = `${r.top}px`;
    document.body.appendChild(e);
    const dx = target.left + target.width / 2 - r.left;
    const dy = target.top + target.height / 2 - r.top;
    const a = e.animate(
      [
        { transform: 'translate(0,0)', opacity: 1 },
        { transform: `translate(${(Math.random() - 0.5) * 12}px, 6px)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 0.2 },
      ],
      { duration: 400, delay: n * 18, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' },
    );
    a.onfinish = () => e.remove();
  });
}

function endSlice(): void {
  if (ending) return;
  ending = true;
  document.body.classList.add('clay');
  setTimeout(() => {
    document.body.classList.remove('clay');
    speak(LINES.planted[0]);
  }, 4000);
  setTimeout(showCard, 9000);
}

function showCard(): void {
  const card = document.getElementById('card')!;
  card.textContent = LINES.card[0];
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('on'));
}

// ---------- drawing

let lastItems: typeof s.items = [];
function draw(): void {
  effects();
  cells = render(s, view, ui);
  const now = performance.now();
  cells.forEach((c, k) => {
    const until = fresh.get(c.id);
    if (until && until > now && !view.mem[k].classList.contains('fresh')) view.mem[k].classList.add('fresh');
  });
  for (const [id, until] of fresh) if (until < now) fresh.delete(id);
  lastCells = cells;
  lastItems = s.items.map((x) => ({ ...x }));
  if (s.hyp) {
    sayEl.textContent = s.hyp.text;
    sayEl.classList.add('on', 'hyp');
    sayUntil = Infinity;
  } else if (sayUntil === Infinity) {
    sayUntil = 0;
    sayEl.classList.remove('hyp');
  }
  if (performance.now() > sayUntil) sayEl.classList.remove('on');
  drawActs();
  if (dev.has('overlay')) {
    const d = document.getElementById('dev')!;
    d.hidden = false;
    d.textContent = `t ${s.t} day ${Math.floor(s.t / C.DAY)} food ${s.supply.food} bark ${s.supply.bark} flint ${s.supply.flint}\nseed ${s.seed} dir ${s.dirCount}`;
  }
}

// ---------- action row

const actsEl = document.getElementById('acts')!;
let actsSig = '';
function button(label: string, fn: () => void, cls = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (s.still > 0) return;
    fn();
    after();
  });
  return b;
}

function drawActs(): void {
  const specs: [string, () => void, string][] = [];
  const t = s.test;
  if (s.hyp) {
    specs.push([ACT.adopt, () => doAct({ a: 'adopt' }), ''], [ACT.test, () => doAct({ a: 'test' }), ''], [ACT.drop, () => doAct({ a: 'drop' }), '']);
  } else if (t?.phase === 'arrange') {
    specs.push(
      [ACT.bark, () => doAct({ a: 'arrange', what: 'bark' }), ''],
      [ACT.scraps, () => doAct({ a: 'arrange', what: 'scraps' }), ''],
      [ACT.water, () => doAct({ a: 'arrange', what: 'water' }), ''],
      [ACT.cover, () => doAct({ a: 'arrange', what: 'cover' }), ''],
      [ACT.run, () => doAct({ a: 'run' }), ''],
    );
  } else if (t?.phase === 'judge') {
    specs.push([ACT.same, () => doAct({ a: 'judge', same: true }), '']);
    if (ui.mark) specs.push([ACT.notSame, () => doAct({ a: 'judge', same: false, col: ui.mark!.col, row: ui.mark!.row }), '']);
  } else if (!t) {
    if (ui.mode === 'pile') specs.push([ACT.bury, () => { ui.bury = !ui.bury; }, ui.bury ? 'on' : '']);
    const entries = s.items.filter((it) => it.kind === 'entry').length;
    if (entries >= 2) specs.push([ACT.link, () => toggleLink(), ui.mode === 'link' ? 'on' : '']);
    for (const it of s.items) {
      if (!usable(it)) continue;
      specs.push([visible(it), () => selectVerb(it.id), 'verb' + (ui.mode === 'verb' && ui.sel === it.id ? ' on' : '')]);
    }
    if (ui.mode === 'item') {
      const it = s.items.find((x) => x.id === ui.sel);
      if (it && it.kind !== 'person') {
        if (it.pinned && it.tag !== 'cutbone') specs.push([ACT.unpin, () => doAct({ a: 'unpin', id: it.id }), '']);
        else if (!it.pinned && s.pinsLeft > 0) specs.push([ACT.pin, () => doAct({ a: 'pin', id: it.id }), '']);
        if (it.kind === 'rite') specs.push([ACT.break, () => doAct({ a: 'break', id: it.id }), '']);
      }
    }
  }
  const sig = specs.map((x) => x[0] + x[2]).join('|');
  if (sig === actsSig) return;
  actsSig = sig;
  actsEl.textContent = '';
  for (const [label, fn, cls] of specs) actsEl.appendChild(button(label, fn, cls));
}

function resetMode(): void {
  ui.mode = 'idle';
  ui.pile = false;
  ui.bury = false;
  ui.refs = [];
  ui.picks = [];
  ui.qtyPicks = [];
  ui.sel = -1;
}

function toggleLink(): void {
  if (ui.mode === 'link') resetMode();
  else {
    resetMode();
    ui.mode = 'link';
  }
}

function selectVerb(id: number): void {
  if (ui.mode === 'verb' && ui.sel === id) resetMode();
  else {
    resetMode();
    ui.mode = 'verb';
    ui.sel = id;
  }
}

function addRef(r: Ref): void {
  ui.refs.push(r);
  if (r.k === 'cell') ui.picks.push({ col: r.col, row: r.row });
  if (r.k === 'item') ui.sel = r.id;
  if (r.k === 'supply') ui.qtyPicks.push(r.q === 'food' ? 'food' : r.q);
  if (ui.refs.length === 2) {
    const refs = ui.refs as [Ref, Ref];
    resetMode();
    doAct({ a: 'link', refs });
  }
}

function doAct(a: Action): void {
  if (a.a !== 'arrange') ui.mark = a.a === 'judge' ? null : ui.mark;
  act(s, a);
  persist();
}

function after(): void {
  draw();
}

// ---------- taps

function tapGround(col: number, row: number, frac: number): void {
  const t = s.test;
  if (t) {
    if (t.phase === 'fence') doAct({ a: 'fence', col });
    else if (t.phase === 'cut' || t.phase === 'judge') {
      const inT = Math.abs(col - t.test) <= 1 && row < C.PATCH_ROWS;
      const inC = Math.abs(col - t.ctrl) <= 1 && row < C.PATCH_ROWS;
      if (t.phase === 'judge' && inT && t.cutT) {
        ui.mark = ui.mark && ui.mark.col === col && ui.mark.row === row ? null : { col, row };
      } else if (inT) doAct({ a: 'cutpatch', which: 'test' });
      else if (inC) doAct({ a: 'cutpatch', which: 'ctrl' });
    }
    return;
  }
  if (ui.mode === 'link') {
    if (s.g.sT[idx(col, row)] >= 0 && col !== RIVER_COL) addRef({ k: 'cell', col, row });
    return;
  }
  if (ui.mode === 'pile') {
    if (col === RIVER_COL) doAct({ a: 'waste', dest: 'river', col });
    else doAct({ a: 'waste', dest: ui.bury ? 'bury' : 'pit', col });
    resetMode();
    return;
  }
  if (ui.mode === 'verb') {
    doAct({ a: 'use', id: ui.sel, col });
    resetMode();
    return;
  }
  resetMode();
  const cut = s.cut;
  if (cut && Math.abs(frac - (cut.col + 0.5)) <= 0.8 && row <= cutRows(s)) {
    doAct({ a: 'take', col: cut.col, row });
    return;
  }
  if (cut && cut.col === col) return;
  doAct({ a: 'cut', col });
}

function tapAir(col: number): void {
  const H = C.HEARTH_COL;
  const onPile = !!s.pile && col >= H && col <= H + 3;
  const onFire = s.fires.some((f) => f.lit && Math.abs(f.col - col) <= 1);
  if (ui.mode === 'link') {
    const f = s.fires.find((x) => (x.seen || x.kind === 'carried') && Math.abs(x.col - col) <= 1);
    if (f) addRef({ k: 'fire', col: f.col });
    return;
  }
  if (ui.mode === 'pile') {
    if (onFire && !onPile) {
      doAct({ a: 'waste', dest: 'fire', col: H });
      resetMode();
    } else if (col === RIVER_COL) {
      doAct({ a: 'waste', dest: 'river', col });
      resetMode();
    } else if (onPile) resetMode();
    return;
  }
  if (onPile && !s.eyes.some((e) => Math.abs(e.col - col) <= 1)) {
    resetMode();
    ui.mode = 'pile';
    ui.pile = true;
    return;
  }
  if (!hearth(s).lit && Math.abs(col - H) <= 1 && hearth(s).seen) {
    doAct({ a: 'relight' });
    return;
  }
  doAct({ a: 'air', col });
}

function tapSky(col: number): void {
  if (ui.mode === 'link') {
    addRef({ k: 'sky' });
    return;
  }
  doAct({ a: 'sky', col });
}

function tapQty(q: QtyKey): void {
  if (ui.mode === 'link') {
    if (q === 'food' || q === 'bark' || q === 'flint') addRef({ k: 'supply', q });
    return;
  }
  doAct({ a: 'qty', q });
}

function tapMem(k: number): void {
  const id = cells[k]?.id ?? -1;
  if (id < 0) return;
  const it = s.items.find((x) => x.id === id);
  if (!it) return;
  if (ui.mode === 'link') {
    if (!ui.refs.some((r) => r.k === 'item' && r.id === id)) addRef({ k: 'item', id });
    return;
  }
  if (ui.mode === 'verb' && it.kind === 'person' && it.person !== undefined) {
    doAct({ a: 'teach', id: ui.sel, person: it.person });
    resetMode();
    return;
  }
  doAct({ a: 'note', id });
  resetMode();
  if (usable(it)) {
    ui.mode = 'verb';
    ui.sel = id;
  } else if (it.kind !== 'person') {
    ui.mode = 'item';
    ui.sel = id;
  }
}

// ---------- pointer: tap, or hold for a loupe

type Hit =
  | { r: 'ground'; col: number; row: number; frac: number }
  | { r: 'air'; col: number }
  | { r: 'sky'; col: number }
  | { r: 'mem'; k: number }
  | { r: 'qty'; q: QtyKey }
  | null;

function hit(x: number, y: number, target: EventTarget | null): Hit {
  const q = (target as HTMLElement | null)?.closest?.('.q') as HTMLElement | null;
  if (q?.dataset.q) return { r: 'qty', q: q.dataset.q as QtyKey };
  const within = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return x >= b.left && x < b.right && y >= b.top && y < b.bottom ? b : null;
  };
  const colOf = (b: DOMRect) => Math.max(0, Math.min(C.COLS - 1, Math.floor(((x - b.left) / b.width) * C.COLS)));
  let b = within(document.getElementById('sky')!);
  if (b) return { r: 'sky', col: colOf(b) };
  b = within(document.getElementById('air')!);
  if (b) return { r: 'air', col: colOf(b) };
  b = within(groundEl);
  if (b) {
    const frac = ((x - b.left) / b.width) * C.COLS;
    const row = Math.min(rows - 1, Math.floor(((y - b.top) / b.height) * rows));
    return { r: 'ground', col: Math.min(C.COLS - 1, Math.floor(frac)), row, frac };
  }
  b = within(memEl);
  if (b) {
    const r0 = view.mem[0].getBoundingClientRect();
    const col = Math.floor((x - r0.left) / r0.width);
    const row = Math.floor((y - r0.top) / r0.height);
    if (col >= 0 && col < C.PANEL_COLS && row >= 0 && row < C.PANEL_ROWS) return { r: 'mem', k: row * C.PANEL_COLS + col };
  }
  return null;
}

function apply(h: Hit): void {
  if (!h || s.still > 0 || s.ended >= 0) return;
  if (h.r === 'ground') tapGround(h.col, h.row, h.frac);
  else if (h.r === 'air') tapAir(h.col);
  else if (h.r === 'sky') tapSky(h.col);
  else if (h.r === 'qty') tapQty(h.q);
  else if (h.r === 'mem') tapMem(h.k);
  draw();
}

const loupe = document.getElementById('loupe')!;
let press: { x: number; y: number; t: number; target: EventTarget | null; timer: number; held: boolean; hit: Hit } | null = null;

function loupeShow(x: number, y: number): void {
  if (!press) return;
  const h = hit(x, y, press.target);
  press.hit = h;
  if (!h || (h.r !== 'ground' && h.r !== 'mem')) {
    loupe.hidden = true;
    return;
  }
  const cols = 5;
  const rowsN = 3;
  loupe.style.gridTemplateColumns = `repeat(${cols}, auto)`;
  loupe.textContent = '';
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -2; dc <= 2; dc++) {
      const e = document.createElement('span');
      let src: HTMLElement | undefined;
      if (h.r === 'ground') src = view.ground[h.row + dr]?.[h.col + dc];
      else {
        const k = h.k + dr * C.PANEL_COLS + dc;
        const sameRow = Math.floor(k / C.PANEL_COLS) === Math.floor(h.k / C.PANEL_COLS) + dr;
        src = sameRow ? view.mem[k] : undefined;
      }
      e.className = (src?.className ?? 'c') + (dr === 0 && dc === 0 ? ' here' : '');
      e.textContent = src?.textContent ?? ' ';
      loupe.appendChild(e);
    }
  void rowsN;
  loupe.hidden = false;
  const w = loupe.offsetWidth;
  loupe.style.left = `${Math.max(4, Math.min(innerWidth - w - 4, x - w / 2))}px`;
  loupe.style.top = `${Math.max(4, y - 150)}px`;
}

document.addEventListener(
  'pointerdown',
  (ev) => {
    if ((ev.target as HTMLElement).closest('button')) return;
    const x = ev.clientX, y = ev.clientY;
    press = {
      x, y, t: performance.now(), target: ev.target, held: false, hit: hit(x, y, ev.target),
      timer: window.setTimeout(() => {
        if (!press) return;
        press.held = true;
        loupeShow(press.x, press.y);
      }, 280),
    };
  },
  { passive: true },
);
document.addEventListener(
  'pointermove',
  (ev) => {
    if (!press) return;
    if (press.held) loupeShow(ev.clientX, ev.clientY);
    else if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 12) {
      clearTimeout(press.timer);
      press.held = true;
      loupeShow(ev.clientX, ev.clientY);
    }
  },
  { passive: true },
);
function release(ev: PointerEvent, cancel: boolean): void {
  if (!press) return;
  clearTimeout(press.timer);
  const h = press.held ? press.hit : hit(ev.clientX, ev.clientY, press.target);
  loupe.hidden = true;
  press = null;
  if (!cancel) apply(h);
}
document.addEventListener('pointerup', (ev) => release(ev, false));
document.addEventListener('pointercancel', (ev) => release(ev, true));
document.addEventListener('contextmenu', (ev) => ev.preventDefault());

// ---------- time

function persist(): void {
  save(s);
}

let last = performance.now();
let acc = 0;
let running = !document.hidden;
const step = dev.has('fast') ? TICK_MS / 8 : TICK_MS;
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  last = performance.now();
  if (!running) persist();
});
addEventListener('pagehide', persist);

function frame(now: number): void {
  if (running && s.ended < 0) {
    acc += Math.min(now - last, 2000);
    let n = 0;
    while (acc >= step && n < 8) {
      directorStep(s);
      tick(s);
      acc -= step;
      n++;
      if (s.t % C.SAVE_EVERY === 0) persist();
    }
    if (n) draw();
  }
  last = now;
  requestAnimationFrame(frame);
}

if (s.ended >= 0) {
  draw();
  showCard();
} else {
  draw();
  requestAnimationFrame(frame);
}

// keep a handle for the dev console only
if (dev.size) (window as unknown as { midden: unknown }).midden = { get s() { return s; }, get cells() { return cells; }, act: (a: Action) => { act(s, a); draw(); }, glyphOf, isNight };
