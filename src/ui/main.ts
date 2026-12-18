import './style.css';
import { C, TICK_MS, type QtyKey } from '../config/era1.ts';
import { directorStep } from '../director/director.ts';
import { deepFlag, install } from '../sealed/index.ts';
import { act, createGame, hearth, isNight, tick, usable } from '../sim/game.ts';
import { refName } from '../sim/hyp.ts';
import { inGrace, visible } from '../sim/mind.ts';
import type { Action, Ref, State } from '../sim/types.ts';
import { cutRows, idx, RIVER_COL } from '../sim/world.ts';
import { ACT, GOAL, LABEL, LINES, NAME, NUDGE, verdictLine } from '../text/era1.ts';
import { goal, type Goal } from './goal.ts';
import { M } from '../sim/types.ts';
import { load, save, storedStep, wipe } from './persist.ts';
import { buildView, glyphOf, knowList, render, type MemCell, type UiMarks } from './view.ts';

install();

const params = new URLSearchParams(location.search);
const dev = new Set((params.get('dev') ?? '').split(',').filter(Boolean));
if (dev.has('reset')) {
  wipe();
  history.replaceState(null, '', location.pathname);
}
const alt = dev.has('alt'); // second treatment of the key moments, for comparison
const seedParam = [...dev].find((d) => d.startsWith('seed='));

let s: State = load() ?? createGame(seedParam ? Number(seedParam.slice(5)) >>> 0 : (Math.random() * 2 ** 32) >>> 0, !dev.has('nodir'));
if (dev.has('deep')) deepFlag(s);
const rows = dev.has('deep') ? C.DEPTH : C.ROWS_VISIBLE;
const view = buildView(rows);
const simple = !C.FULL_MIND;
document.body.classList.toggle('simple', simple);
document.getElementById('lab-ground')!.textContent = LABEL.ground;
document.getElementById('lab-know')!.textContent = LABEL.know;

// fit everything on one screen: the ground and the panel share what the fixed bands leave
let openRows = 5;
const THIN = 5;
function fit(): void {
  const h = window.visualViewport?.height ?? innerHeight;
  const fixed = 44 + 44 + 34 + 44 + 58 + 14 + (simple ? 48 : 0); // sky, air, speech, quantities, actions, borders and padding
  const left = Math.max(200, h - fixed);
  const mh = Math.max(12, Math.min(17, Math.floor((left * 0.42) / C.PANEL_ROWS)));
  // the simple screen: two labels, and room for about two rows of what the band knows
  const kh = Math.max(56, Math.min(156, Math.floor(left * 0.26)));
  const groundH = simple ? left - 36 - kh - 8 : left - mh * C.PANEL_ROWS - 12;
  const rh = Math.max(16, Math.min(simple ? 40 : 30, Math.floor((groundH - (rows - openRows) * THIN) / openRows)));
  document.documentElement.style.setProperty('--thin', `${THIN}px`);
  document.documentElement.style.setProperty('--rh', `${rh}px`);
  document.documentElement.style.setProperty('--mh', `${mh}px`);
  document.documentElement.style.setProperty('--kh', `${kh}px`);
}
fit();
addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
try {
  navigator.storage?.persist?.();
} catch {
  /* best effort */
}

type Mode = 'idle' | 'pile' | 'link' | 'verb' | 'item' | 'dig';
const ui: UiMarks & { mode: Mode; bury: boolean; refs: Ref[]; carry: 'bark' | 'food' | 'water' | 'soil' | null } = {
  mode: 'idle', bury: false, refs: [], pile: false, sel: -1, mark: null, picks: [], qtyPicks: [], pointing: false, carry: null,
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
      lastProgress = performance.now();
      if (alt && s.cut) {
        for (let r = 0; r < view.ground.length; r++) {
          const c = view.ground[r][s.cut.col];
          c.animate([{ backgroundColor: 'rgba(255,240,210,0.28)' }, { backgroundColor: 'rgba(255,240,210,0)' }], { duration: 380, delay: r * 12 });
        }
      } else {
        groundEl.classList.remove('tremor');
        void groundEl.offsetWidth;
        groundEl.classList.add('tremor');
      }
      try {
        if ('vibrate' in navigator) navigator.vibrate(15);
      } catch {
        /* not here */
      }
      flashItem(Number(e.id));
    } else if (e.k === 'death') fall(Number(e.id), Number(e.col));
    else if (e.k === 'sink') fallItem(Number(e.id), C.HEARTH_COL);
    else if (e.k === 'spoil') for (const c of e.cols as number[]) dropIn(c);
    else if (e.k === 'flare' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      view.air[Number(e.col)].animate([{ transform: 'scale(1.9)', textShadow: '0 0 14px rgba(255,190,90,0.95)' }, { transform: 'scale(1)' }], { duration: 400 });
    else if (e.k === 'struck') for (const c of e.cols as number[]) for (const row of view.ground.slice(0, C.PATCH_ROWS)) row[c].animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 380 });
    else if (e.k === 'pickup') {
      resetMode();
      ui.mode = 'pile';
      ui.pile = true;
    }
    else if (e.k === 'breathe') {
      memEl.classList.add('breathe');
      if (alt) memEl.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.94)' }, { transform: 'scaleY(1)' }], { duration: 400, easing: 'ease-in-out' });
      setTimeout(() => memEl.classList.remove('breathe'), 500);
    } else if (e.k === 'verdict' && s.verdict) {
      verdictText = verdictLine(s.verdict);
      verdictAt = performance.now();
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
    const dx = alt ? 0 : target.left + target.width / 2 - r.left;
    const dy = alt ? 40 + Math.random() * 30 : target.top + target.height / 2 - r.top;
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
  // only what is written gets pressed into the clay
  document.querySelectorAll<HTMLElement>('#app .c').forEach((e) => e.classList.toggle('ink', !!e.textContent?.trim()));
  if (alt) {
    const parts = ['sky', 'air', 'ground', 'say', 'supply', 'mem', 'acts'].map((id) => document.getElementById(id)!);
    parts.forEach((el, k) => setTimeout(() => el.classList.add('clayed'), k * 300));
    setTimeout(() => parts.forEach((el) => el.classList.remove('clayed')), 4000);
  } else document.body.classList.add('clay');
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
  gl = simple ? goal(s, { mode: ui.mode, refs: ui.refs, carry: ui.carry, sel: ui.sel }) : null;
  ui.beckonCells = gl ? gl.beckon.flatMap((b) => (b.k === 'cell' ? [{ col: b.col, row: b.row }] : [])) : [];
  if (simple) {
    const now = performance.now();
    ui.know = {
      sel: ui.sel,
      beckon: knowBeckon(),
      fresh: [...fresh].filter(([, until]) => until > now).map(([id]) => id),
      link: ui.mode === 'link',
    };
    knowEl.classList.toggle('link', ui.mode === 'link');
  }
  cells = render(s, view, ui);
  const deepest = Math.max(4, ...view.ground.map((row, r) => (row.some((c) => c.textContent !== ' ') ? r + 2 : 0)), s.cut ? s.cut.depth + 2 : 0);
  const want = Math.min(rows, deepest);
  if (want !== openRows) {
    openRows = want;
    view.ground.forEach((row, r) => row[0].parentElement!.classList.toggle('thin', r >= openRows));
    fit();
  }
  document.body.classList.toggle('holding', ui.mode === 'pile');
  // while a verb is in hand, the people it could be taught to stand out
  if (ui.mode === 'verb' && !inGrace(s) && !simple) cells.forEach((c, k) => c.cls.startsWith('person') && view.mem[k].classList.add('target'));
  const now = performance.now();
  cells.forEach((c, k) => {
    const until = fresh.get(c.id);
    if (until && until > now && !view.mem[k].classList.contains('fresh')) view.mem[k].classList.add('fresh');
  });
  for (const [id, until] of fresh) if (until < now) fresh.delete(id);
  lastCells = cells;
  lastItems = s.items.map((x) => ({ ...x }));
  if (ui.mode === 'link' && ui.refs.length === 1) {
    sayEl.textContent = `${refName(s, ui.refs[0])} _`;
    sayEl.classList.add('on', 'hyp');
    sayUntil = Infinity;
  } else if (s.hyp) {
    sayEl.textContent = s.hyp.text;
    sayEl.classList.add('on', 'hyp');
    sayUntil = Infinity;
  } else if (sayUntil === Infinity) {
    sayUntil = 0;
    sayEl.classList.remove('hyp');
  }
  if (performance.now() > sayUntil) sayEl.classList.remove('on');
  drawActs();
  drawGoal();
  if (!simple) nudge();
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
    // in this slice a belief is tried, not adopted on faith
    if (!simple) specs.push([ACT.adopt, () => doAct({ a: 'adopt' }), '']);
    specs.push([ACT.test, () => doAct({ a: 'test' }), 'beckon'], [ACT.drop, () => doAct({ a: 'drop' }), '']);
  } else if (t?.phase === 'fence') {
    specs.push([ACT.drop, () => doAct({ a: 'drop' }), '']);
  } else if (t?.phase === 'arrange') {
    // a palette of materials, not of outcomes: pick one up, put it where the finger says
    let pal: [string, 'bark' | 'food' | 'water' | 'soil'][] = [['=', 'bark'], ['"', 'food'], ['≈', 'water'], ['.', 'soil']];
    if (gl?.lay) pal = pal.filter(([, k]) => k === 'bark' || k === 'soil');
    const laid = (t.placed ?? 0) > 0;
    for (const [g, k] of pal) specs.push([g, () => { ui.carry = ui.carry === k ? null : k; ui.qtyPicks = []; }, 'glyph' + (ui.carry === k ? ' on' : laid ? '' : ' beckon')]);
    specs.push([ACT.run, () => doAct({ a: 'run' }), laid ? 'beckon' : ''], [ACT.drop, () => doAct({ a: 'drop' }), '']);
  } else if (t?.phase === 'cut') {
    specs.push([ACT.drop, () => doAct({ a: 'drop' }), '']);
  } else if (t?.phase === 'judge') {
    specs.push([ACT.same, () => doAct({ a: 'judge', same: true }), 'beckon']);
    specs.push([
      ACT.notSame,
      () => {
        if (ui.mark) doAct({ a: 'judge', same: false, col: ui.mark.col, row: ui.mark.row });
        else ui.pointing = !ui.pointing;
      },
      ui.pointing ? 'on' : 'beckon',
    ]);
  } else if (!t) {
    if (s.cuts > 0 && ui.mode !== 'pile' && ui.mode !== 'link')
      specs.push([ACT.dig, () => { const on = ui.mode === 'dig'; resetMode(); if (!on) ui.mode = 'dig'; }, ui.mode === 'dig' ? 'on' : '']);
    if (ui.mode === 'pile') specs.push([ACT.bury, () => { ui.bury = !ui.bury; }, ui.bury ? 'on' : '']);
    const strange = s.items.some((it) => it.kind === 'entry' && ['black', 'coldwood', 'green'].includes(it.tag));
    const entries = s.items.filter((it) => it.kind === 'entry' && it.tag !== 'marks').length;
    const linked = s.log.some((e) => e.k === 'link');
    if (strange || (!inGrace(s) && entries >= 2))
      specs.push([ACT.link, () => toggleLink(), ui.mode === 'link' ? 'on' : linked ? '' : 'beckon']);
    // in the simple screen, verbs live in the 'we know' list
    if (!simple)
      for (const it of s.items) {
        if (!usable(it)) continue;
        specs.push([visible(it), () => selectVerb(it.id), 'verb' + (ui.mode === 'verb' && ui.sel === it.id ? ' on' : '')]);
      }
    if (ui.mode === 'item' && !simple) {
      const it = s.items.find((x) => x.id === ui.sel);
      if (it && it.kind !== 'person') {
        if (it.pinned && it.tag !== 'cutbone') specs.push([ACT.unpin, () => doAct({ a: 'unpin', id: it.id }), '']);
        else if (!it.pinned && s.pinsLeft > 0) specs.push([ACT.pin, () => doAct({ a: 'pin', id: it.id }), '']);
        if (it.kind === 'rite') specs.push([ACT.break, () => doAct({ a: 'break', id: it.id }), '']);
      }
    }
  }
  if (t && t.phase !== 'run' && !s.hyp && !simple)
    for (const it of s.items) {
      if (!usable(it) || it.verb === 'glue') continue;
      specs.push([visible(it), () => selectVerb(it.id), 'verb' + (ui.mode === 'verb' && ui.sel === it.id ? ' on' : '')]);
    }
  if (gl) {
    // in the simple screen the goal line decides what breathes
    const want = new Set(gl.beckon.flatMap((b) => (b.k === 'act' ? [b.label] : b.k === 'pal' ? [b.q === 'bark' ? '=' : '.'] : [])));
    for (const sp of specs) {
      const base = sp[2].split(' ').filter((c) => c && c !== 'beckon');
      if (want.has(sp[0])) base.push('beckon');
      sp[2] = base.join(' ');
    }
  }
  const sig = specs.map((x) => x[0] + x[2]).join('|');
  if (sig === actsSig) return;
  actsSig = sig;
  actsEl.textContent = '';
  for (const [label, fn, cls] of specs) actsEl.appendChild(button(label, fn, cls));
}

function resetMode(): void {
  ui.carry = null;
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

let lastProgress = performance.now();
const nudged: Record<string, number> = {};

/** What the player is facing right now, for a nudge. */
function situation(): string {
  const t = s.test;
  if (t) return t.phase === 'fence' ? 'fence' : t.phase === 'arrange' ? 'arrange' : t.phase === 'cut' ? 'look' : t.phase === 'judge' ? (ui.pointing ? 'point' : 'judge') : '';
  if (s.hyp) return 'hyp';
  if (ui.mode === 'link') return ui.refs.length ? 'linking' : '';
  if (ui.mode === 'pile') return 'holding';
  if (s.pile) return 'pile';
  const h = hearth(s);
  if (!h.lit && h.seen) return 'out';
  if (h.lit && h.seen && s.supply.bark * C.HEARTH_BURN_EVERY + h.fuelAt - s.t < 60 && s.supply.bark > 0) return 'fire';
  if (s.cuts === 0) return 'start';
  if (document.querySelector('#ground .beckon')) return 'take';
  if (s.items.some((it) => ['black', 'coldwood', 'green'].includes(it.tag)) && !s.log.some((e) => e.k === 'link')) return 'link';
  if (s.supply.food <= C.MEAL_FOOD) return 'food';
  return 'dig';
}

function nudge(): void {
  const now = performance.now();
  if (now - lastProgress < 15000 || s.still > 0) return;
  const k = situation();
  if (!k || now - (nudged[k] ?? -1e9) < 45000) return;
  nudged[k] = now;
  lastProgress = now;
  speak(NUDGE[k]);
}

function doAct(a: Action): boolean {
  if (a.a === 'judge') {
    ui.mark = null;
    ui.pointing = false;
  }
  const ok = act(s, a);
  if (ok) lastProgress = performance.now();
  if (ok && a.a !== 'note' && a.a !== 'judge' && performance.now() - verdictAt > 1500) verdictText = '';
  persist();
  return ok;
}

/** Every ignored tap still gets a bodily answer: the thing touched dips. */
function nope(el: HTMLElement | null | undefined): void {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(1px)', opacity: 0.55 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 200 });
}
function darkFlash(col: number): void {
  for (const row of view.ground) row[col].animate([{ backgroundColor: 'rgba(0,0,0,0.55)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 220 });
}

function after(): void {
  draw();
}

// ---------- taps

function tapGround(col: number, row: number, frac: number): void {
  const cellEl = view.ground[row]?.[col];
  const t = s.test;
  if (t && ui.mode === 'verb') {
    if (!doAct({ a: 'use', id: ui.sel, col })) nope(cellEl);
    resetMode();
    return;
  }
  if (ui.mode === 'pile') {
    if (col === RIVER_COL) doAct({ a: 'waste', dest: 'river', col });
    else if (row <= 1 || ui.bury) doAct({ a: 'waste', dest: ui.bury ? 'bury' : 'pit', col });
    resetMode(); // a tap deep in the ground lets the pile go back
    return;
  }
  if (t && t.phase !== 'arrange') {
    if (t.phase === 'fence') {
      if (gl?.fence && !gl.fence.includes(col)) shakeFences();
      else if (!doAct({ a: 'fence', col })) shakeFences();
    } else if (t.phase === 'cut' || t.phase === 'judge') {
      const inT = Math.abs(col - t.test) <= 1 && row < C.PATCH_ROWS;
      const inC = Math.abs(col - t.ctrl) <= 1 && row < C.PATCH_ROWS;
      if (!inT) ui.mark = null;
      if (t.phase === 'judge' && inT && t.cutT) {
        ui.mark = ui.mark && ui.mark.col === col && ui.mark.row === row ? null : { col, row };
        if (ui.pointing && ui.mark) doAct({ a: 'judge', same: false, col, row });
      } else if (inT) doAct({ a: 'cutpatch', which: 'test' });
      else if (inC) doAct({ a: 'cutpatch', which: 'ctrl' });
      else nope(cellEl);
    } else nope(cellEl);
    return;
  }
  if (t && ui.carry && gl?.lay && !gl.lay.some((x) => x.q === ui.carry && x.col === col)) {
    nope(cellEl); // the first experiment: one thing at a time, where the line says
    return;
  }
  if (t && ui.carry) {
    // building the experiment by hand: what was picked up goes where the finger says
    const ok = ui.carry === 'water' ? doAct({ a: 'water', col }) : doAct({ a: 'lay', q: ui.carry, col });
    if (ok) dropIn(col);
    if (!ok) nope(cellEl);
    return;
  }
  if (t && col === RIVER_COL && !gl?.lay) {
    ui.carry = 'water';
    ui.qtyPicks = [];
    return;
  }
  if (ui.mode === 'link') {
    if (s.g.sT[idx(col, row)] >= 0 && col !== RIVER_COL) addRef({ k: 'cell', col, row });
    else nope(cellEl);
    return;
  }
  if (ui.mode === 'verb') {
    if (!doAct({ a: 'use', id: ui.sel, col })) nope(cellEl);
    resetMode();
    return;
  }
  const digging = ui.mode === 'dig';
  resetMode();
  const cut = s.cut;
  if (!digging && cut && Math.abs(frac - (cut.col + 0.5)) <= 0.8 && row <= cutRows(s)) {
    const m = s.g.mat[idx(cut.col, row)];
    if (!doAct({ a: 'take', col: cut.col, row })) {
      speak(nameOf(m, s.g.ch[idx(cut.col, row)]));
      nope(view.ground[row]?.[cut.col]);
    }
    return;
  }
  // tapping what you have seen tells you what it is; it does not dig
  if (!digging && col !== RIVER_COL && s.g.sT[idx(col, row)] >= 0) {
    speak(nameOf(s.g.sMat[idx(col, row)], s.g.sCh[idx(col, row)]));
    nope(cellEl);
    return;
  }
  if (col === RIVER_COL && !digging) {
    speak(NAME.river);
    return;
  }
  if (cut && cut.col === col) return nope(cellEl);
  // a tap right beside an open cut asks first: the second tap there cuts
  if (cut && Math.abs(cut.col - col) === 1 && armed !== col) {
    armed = col;
    ui.picks = [{ col, row: 0 }];
    return;
  }
  armed = -1;
  if (doAct({ a: 'cut', col })) {
    const who = s.people.find((p) => p.task?.kind === 'cut' && p.col === col);
    if (who) speak(`${who.role} ${LINES.digs[0]}`);
  } else {
    if (isNight(s)) darkFlash(col);
    else nope(cellEl);
  }
}

/** Something lands on the surface of a column: it drops in from above. */
function dropIn(col: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  view.ground[0]?.[col]?.animate([{ transform: 'translateY(-10px)', opacity: 0.2 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.3,0,.7,1.4)' });
}

let armed = -1;

/** What a thing is, in a few words. Strange things not yet taken stay unnamed. */
function nameOf(mat: number, ch: number): string {
  const tagOf: Record<number, string> = { [M.TAR]: 'black', [M.CHAR]: 'coldwood', [M.SPROUT]: 'green' };
  const tag = tagOf[mat];
  if (tag) {
    const it = s.items.find((x) => x.tag === tag);
    return it ? visible(it) + '.' : NAME.unknown;
  }
  if (mat === M.MARK || mat === M.FALLEN) return NAME.marks.replace('{ch}', String.fromCharCode(ch));
  return NAME[mat] ?? NAME.unknown;
}

function shakeFences(): void {
  groundEl.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }], { duration: 180 });
}

function tapAir(col: number): void {
  const H = C.HEARTH_COL;
  const onFire = s.fires.some((f) => f.lit && f.col === col);
  const onPile = !!s.pile && !onFire && (col === H + 1 || col === H + 2 || col === H + 3);
  if (ui.mode === 'link') {
    const f = s.fires.find((x) => (x.seen || x.kind === 'carried') && Math.abs(x.col - col) <= 1);
    if (f) addRef({ k: 'fire', col: f.col });
    return;
  }
  if (ui.mode === 'pile') {
    if (onFire) {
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
  if (!doAct({ a: 'air', col })) nope(view.air[col]);
}

function tapSky(col: number): void {
  if (ui.mode === 'link') {
    addRef({ k: 'sky' });
    return;
  }
  if (!doAct({ a: 'sky', col }) && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    view.sky[col].animate([{ boxShadow: 'inset 0 0 0 8px rgba(255,255,255,0.06)' }, { boxShadow: 'inset 0 0 0 0 rgba(255,255,255,0)' }], { duration: 300 });
}

function tapQty(q: QtyKey): void {
  if (s.test?.phase === 'arrange' && (q === 'food' || q === 'bark')) {
    ui.carry = ui.carry === q ? null : q;
    ui.qtyPicks = ui.carry ? [q] : [];
    return;
  }
  if (ui.mode === 'link') {
    if (q === 'food' || q === 'bark' || q === 'flint') addRef({ k: 'supply', q });
    else {
      const it = s.items.find((x) => x.tag === `qty:${q}`);
      if (it) addRef({ k: 'item', id: it.id });
    }
    return;
  }
  doAct({ a: 'qty', q });
}

function nearestItem(k: number): number {
  if ((cells[k]?.id ?? -1) >= 0) return cells[k].id;
  const r0 = Math.floor(k / C.PANEL_COLS), c0 = k % C.PANEL_COLS;
  let best = -1, bd = 99;
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -3; dc <= 3; dc++) {
      const r = r0 + dr, c = c0 + dc;
      if (r < 0 || r >= C.PANEL_ROWS || c < 0 || c >= C.PANEL_COLS) continue;
      const id = cells[r * C.PANEL_COLS + c]?.id ?? -1;
      const d = Math.abs(dr) * 2 + Math.abs(dc);
      if (id >= 0 && d < bd) {
        bd = d;
        best = id;
      }
    }
  return best;
}

function tapMem(k: number): void {
  const id = nearestItem(k);
  if (id < 0) return nope(view.mem[k]);
  const it = s.items.find((x) => x.id === id);
  if (!it) return;
  if (ui.mode === 'link') {
    if (!ui.refs.some((r) => r.k === 'item' && r.id === id)) addRef({ k: 'item', id });
    return;
  }
  if (ui.mode === 'verb' && it.kind === 'person' && it.person !== undefined && !inGrace(s)) {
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

// ---------- the 'we know' list

const knowEl = document.getElementById('know')!;
let marksTurn = 0;

/** Chips that should breathe: none yet; the goal line decides later. */
function knowBeckon(): number[] {
  if (!gl) return [];
  const tags = gl.beckon.flatMap((b) => (b.k === 'chip' ? [b.tag] : []));
  return s.items.filter((it) => tags.includes(it.kind === 'verb' ? `verb:${it.verb}` : it.tag)).map((it) => it.id);
}

// ---------- the goal line

const goalEl = document.getElementById('goal')!;
let gl: Goal | null = null;
let verdictText = '';
let verdictAt = 0;

function drawGoal(): void {
  if (!gl) {
    goalEl.hidden = true;
    return;
  }
  const verdict = !!verdictText;
  const text = verdict ? verdictText : GOAL[gl.key];
  if (goalEl.textContent !== text) {
    goalEl.textContent = text;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) goalEl.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 500 });
  }
  goalEl.classList.toggle('verdict', verdict);
  goalEl.classList.toggle('ok', verdict && !!s.verdict?.ok);
  // quantities the line points at
  document.querySelectorAll<HTMLElement>('#supply .q').forEach((e) => e.classList.toggle('beckon', gl!.beckon.some((b) => b.k === 'qty' && b.q === e.dataset.q)));
}

function tapKnow(key: string): void {
  if (s.still > 0 || s.ended >= 0) return;
  const chip = knowList(s).find((c) => c.key === key);
  if (!chip) return;
  // the marks fold into one chip; each tap looks at the next of them
  const id = chip.kind === 'marks' ? chip.ids[marksTurn++ % chip.ids.length] : chip.ids[0];
  const it = s.items.find((x) => x.id === id);
  if (!it) return;
  if (ui.mode === 'link') {
    if (!ui.refs.some((r) => r.k === 'item' && r.id === id)) addRef({ k: 'item', id });
  } else if (ui.mode === 'verb' && ui.sel === id) resetMode();
  else {
    doAct({ a: 'note', id });
    resetMode();
    if (usable(it)) {
      ui.mode = 'verb';
      ui.sel = id;
      if (performance.now() - verdictAt > 1500) verdictText = '';
    }
  }
  draw();
}

knowEl.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('button') as HTMLElement | null;
  if (b?.dataset.key) tapKnow(b.dataset.key);
});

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
    let row = rows - 1;
    for (let r = 0; r < rows; r++) {
      const rb = view.ground[r][0].getBoundingClientRect();
      if (y < rb.bottom) {
        row = r;
        break;
      }
    }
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
  if (!save(s)) catchUp();
}

/** Another tab, or this page before the browser froze it, is ahead: take the newest save rather than undo it. */
function catchUp(): void {
  if (storedStep() <= s.n) return;
  const newer = load();
  if (!newer) return;
  s = newer;
  resetMode();
  draw();
}
addEventListener('pageshow', catchUp);
addEventListener('storage', (e) => {
  if (e.key === 'midden:step') catchUp();
});

let last = performance.now();
let acc = 0;
let running = !document.hidden;
const step = dev.has('fast') ? TICK_MS / 8 : TICK_MS;
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  last = performance.now();
  if (!running) persist();
  else catchUp();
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
