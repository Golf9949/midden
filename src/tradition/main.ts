import './style.css';
import { bits, burst, draw, plan, sign, type View } from './draw.ts';
import { findings, headline } from './report.ts';
import { birth, create, DT, H, HOME, livePerson, meal, mouths, nameOf, pickNotion, step, teach, useful, W, type Fx, type Notion, type Person, type Pt, type State } from './sim.ts';
import { mute, muted, play, wake } from './sound.ts';
import { NEWS, NOTION, SAY } from './text.ts';
import { T } from './tuning.ts';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const cv = $<HTMLCanvasElement>('stage');
const g = cv.getContext('2d')!;
const sheet = $('sheet');
const KEY = 'midden-tradition-1';
const dev = new URLSearchParams(location.search);

// ---- Saves: written between lives, so closing the tab costs at most one life.
interface Save { s: State | null; best: number; mute: boolean; seen: string[] }
const store: Save = { s: null, best: 0, mute: false, seen: [] };
try {
  if (dev.has('reset')) localStorage.removeItem(KEY);
  const old = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (old) Object.assign(store, old);
} catch { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ } };
const fresh = () => create(Number(dev.get('seed')) || (Date.now() % 1e9) + 1);
let s: State = store.s?.v === 1 && store.s.phase !== 'end' ? store.s : fresh();
mute(store.mute);

// ---- Captions: one at a time; a lesson is shown until learned, then never again.
const said = $('say');
let sayUntil = 0;
let sayNow = '';
function say(text: string, secs = 4) {
  if (text !== sayNow) said.textContent = sayNow = text;
  said.classList.add('on');
  sayUntil = now + secs;
}
function lesson(id: keyof typeof SAY, secs = 5) {
  if (store.seen.includes(id)) return;
  store.seen.push(id);
  say(SAY[id], secs);
}

// ---- Layout: the whole valley is always on screen.
const v: View = { scale: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1 };
let snap = true;
function layout(dt: number) {
  const w = innerWidth, h = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    snap = true;
  }
  Object.assign(v, { w, h, dpr });
  const top = 58;
  const bottom = sheet.hidden ? 0 : sheet.offsetHeight;
  const scale = Math.min(w / W, (h - top - bottom) / (H - 20));
  const ox = (w - W * scale) / 2;
  const oy = top + (h - top - bottom - H * scale) / 2;
  const k = snap ? 1 : 1 - Math.exp(-dt * 9);
  v.scale += (scale - v.scale) * k;
  v.ox += (ox - v.ox) * k;
  v.oy += (oy - v.oy) * k;
  snap = false;
}

// ---- Input: the stick is wherever the finger lands.
const stick = { on: false, id: -1, bx: 0, by: 0, x: 0, y: 0 };
const keys = new Set<string>();
cv.addEventListener('pointerdown', (e) => {
  wake();
  if (stick.on) return;
  Object.assign(stick, { on: true, id: e.pointerId, bx: e.clientX, by: e.clientY, x: e.clientX, y: e.clientY });
  try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
});
cv.addEventListener('pointermove', (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  stick.x = e.clientX;
  stick.y = e.clientY;
  const dx = stick.x - stick.bx, dy = stick.y - stick.by, d = Math.hypot(dx, dy);
  if (d > 44) { stick.bx = stick.x - (dx / d) * 44; stick.by = stick.y - (dy / d) * 44; }
});
const lift = (e: PointerEvent) => { if (e.pointerId === stick.id) stick.on = false; };
cv.addEventListener('pointerup', lift);
cv.addEventListener('pointercancel', lift);
const KEYS: Record<string, Pt> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, KeyW: { x: 0, y: -1 }, KeyS: { x: 0, y: 1 }, KeyA: { x: -1, y: 0 }, KeyD: { x: 1, y: 0 } };
addEventListener('keydown', (e) => { if (KEYS[e.code] && sheet.hidden) { wake(); keys.add(e.code); e.preventDefault(); } });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); stick.on = false; });
function input(): Pt {
  let x = 0, y = 0;
  if (stick.on) { x = stick.x - stick.bx; y = stick.y - stick.by; if (Math.hypot(x, y) < 9) x = y = 0; }
  for (const k of keys) { x += KEYS[k]!.x; y += KEYS[k]!.y; }
  const m = Math.hypot(x, y);
  return m ? { x: x / m, y: y / m } : { x: 0, y: 0 };
}

// ---- Between lives.
let sel: number | null = null;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function trouble(p: Person): string {
  const l = p.walk.last;
  if (p.walk.born >= s.gen) return '';
  if (l.bow > 4) return `bowed ${Math.round(l.bow)} s`;
  if (l.dust > 2) return `grasped air ${l.dust}×`;
  if (useful(l) < T.EAT) return 'little use';
  return '';
}
const did = (p: Person) => {
  const l = p.walk.last;
  return l.pour > l.home ? `watered ${l.pour}` : `brought ${l.home}`;
};

function openChoose() {
  sheet.replaceChildren();
  sheet.hidden = false;
  sel = null;
  for (const n of [...new Set(s.news)].slice(0, 3)) sheet.append(el('p', 'news', NEWS[n]));
  sheet.append(el('h2', '', 'Who will you be?'));
  const strip = el('div', 'strip');
  const detail = el('p', 'detail');
  const go = el('button', 'go', 'Be born');
  const pick = (id: number | null) => {
    sel = id;
    for (const b of strip.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === String(id)));
    const p = s.people.find((q) => q.id === id);
    if (!p) detail.textContent = `A new child: one more pair of hands, and ${T.EAT} more berries eaten every generation.`;
    else {
      const age = s.gen - p.walk.born;
      const l = p.walk.last;
      detail.textContent = `Your way will replace theirs, which has been walked for ${age} ${plural(age, 'generation', 'generations')}. Last time: ${l.home} home, ${l.pour} watered.`;
    }
    go.textContent = p ? 'Replace this way' : 'Be born';
  };
  const card = (id: number | null, name: string, note: string, bad: boolean) => {
    const b = el('button', 'fam');
    b.dataset.id = String(id);
    const c = el('canvas');
    c.width = 144; c.height = 120;
    b.append(c, el('span', '', name), el('small', bad ? 'bad' : '', note));
    b.onclick = () => pick(id);
    strip.append(b);
    return c;
  };
  const c0 = card(null, 'New child', `eats ${T.EAT}`, false).getContext('2d')!;
  c0.strokeStyle = '#e2a63a'; c0.lineWidth = 9; c0.lineCap = 'round';
  c0.beginPath(); c0.moveTo(72, 34); c0.lineTo(72, 86); c0.moveTo(46, 60); c0.lineTo(98, 60); c0.stroke();
  const order = [...s.people].sort((a, b) => Number(!!trouble(b)) - Number(!!trouble(a)) || useful(a.walk.last) - useful(b.walk.last));
  for (const p of order) sign(card(p.id, cap(nameOf(p.walk)), trouble(p) || did(p), !!trouble(p)), p.walk);
  const none = el('button', 'alt', 'No child');
  const start = (who: number | null | 'none') => {
    wake();
    if (s.phase !== 'choose') return;
    birth(s, who);
    sel = null;
    sheet.hidden = true;
    if (who === 'none') say(SAY.rest, 3);
  };
  go.onclick = () => start(sel);
  none.onclick = () => start('none');
  const row = el('div', 'row');
  row.append(go, none);
  sheet.append(strip, detail, row);
  pick(null);
  sheet.scrollTop = 0;
}

const ICON: Record<Notion, string> = {
  basket: '<path d="M8 22h36l-5 20H13z" fill="#c98a31"/><path d="M12 22a14 15 0 0 1 28 0" fill="none" stroke="#c98a31" stroke-width="4"/><circle cx="20" cy="19" r="6" fill="#e0244e"/><circle cx="32" cy="19" r="6" fill="#e0244e"/>',
  gourd: '<circle cx="26" cy="31" r="14" fill="#c98a31"/><circle cx="26" cy="13" r="7" fill="#c98a31"/><path d="M13 32h26a13 13 0 0 1-26 0z" fill="#3fa3a8"/>',
  song: '<path d="M18 36V11l20-4v24" fill="none" stroke="#f6ecd9" stroke-width="4"/><ellipse cx="13" cy="37" rx="7" ry="5" fill="#f6ecd9"/><ellipse cx="33" cy="32" rx="7" ry="5" fill="#f6ecd9"/>',
  dogs: '<path d="M10 12l9 5h13l10 7-3 6-9 1-3 12H15V27z" fill="#c98a31"/><circle cx="29" cy="22" r="2.4" fill="#2a1a33"/>',
  thrift: '<path d="M7 24h38a19 17 0 0 1-38 0z" fill="#8d8296"/><path d="M18 18q-4-5 0-9M28 18q-4-5 0-9" fill="none" stroke="#f6ecd9" stroke-width="3" stroke-linecap="round"/>',
  compost: '<path d="M5 40q6-20 20-20t22 20z" fill="#a8694a"/><path d="M26 21v-9" stroke="#3b8248" stroke-width="4"/><ellipse cx="19" cy="10" rx="8" ry="4" fill="#3b8248"/><ellipse cx="33" cy="10" rx="8" ry="4" fill="#3b8248"/>',
  longday: '<path d="M26 4q16 16 12 28a12 12 0 0 1-24 0Q12 24 20 18q2 6 5 6 4-8 1-20z" fill="#f28a1f"/><circle cx="26" cy="35" r="6" fill="#ffe07a"/>',
};
function openNotion() {
  sheet.replaceChildren(el('h2', '', 'Someone has an idea'), el('p', '', 'The village can only take up one.'));
  sheet.hidden = false;
  for (const n of s.offer) {
    const b = el('button', 'notion');
    b.innerHTML = `<svg viewBox="0 0 52 48" aria-hidden="true">${ICON[n]}</svg>`;
    b.append(el('span', '', NOTION[n][0]), el('small', '', NOTION[n][1]));
    b.onclick = () => { pickNotion(s, n); enter(); };
    sheet.append(b);
  }
}

/** Called whenever the phase changes to something that waits for the player. */
function enter() {
  store.s = s;
  save();
  if (s.phase === 'notion') openNotion();
  else if (s.phase === 'choose') {
    // The second life follows straight on from the first: seeing the copy walk is the point.
    if (s.gen === 2) { birth(s, null); say(SAY.gen2, 99); }
    else openChoose();
  }
}

$('teach').onclick = () => { const fx: Fx[] = []; teach(s, fx); heard(fx); say(SAY.rest, 3); };

// ---- The end.
let endAt = 0;
function openReport() {
  const r = $('report');
  const n = mouths(s);
  const fs = findings(s);
  const record = s.saved > store.best;
  store.best = Math.max(store.best, s.saved);
  store.s = null;
  save();
  r.replaceChildren(el('h2', '', headline(s)));
  const lost = s.deaths.length;
  r.append(el('p', 'sum', (n ? `${s.food} berries in the pit, ${T.ICE} to a person. ` : '') + `${s.taught} ${plural(s.taught, 'life', 'lives')} lived, ${lost} cut short. ` + (record ? 'Your best valley so far.' : store.best ? `Your best valley saved ${store.best}.` : '')));
  r.append(el('h3', '', 'Four thousand years later, somebody digs here'));
  const c = el('canvas');
  c.width = 800;
  r.append(c);
  plan(c, s, fs.map((f) => f.at));
  const ol = el('ol');
  fs.forEach((f, i) => { const li = el('li'); li.append(el('b', '', String(i + 1)), el('p', 'claim', f.claim), el('p', 'truth', f.truth)); ol.append(li); });
  const again = el('button', 'go', 'Another valley');
  again.onclick = () => { s = fresh(); r.hidden = true; endAt = 0; bits.length = 0; last = ''; };
  r.append(ol, again);
  r.hidden = false;
  r.scrollTop = 0;
}

// ---- What happened this frame.
function heard(fx: Fx[]) {
  const me = livePerson(s);
  for (const f of fx) {
    const live = f.id === me?.id;
    burst(f, live);
    play(f, live);
    if (f.k === 'home' && live) { const e = $('food'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    if (f.k === 'holy' && live) lesson('holy');
    if (f.k === 'shrineUp') { if (f.n === 1) lesson('shrine1'); else if (f.n === 2) lesson('shrine2', 6); else lesson('shrine3'); }
    if (f.k === 'plant' && live) lesson('plant');
    if (f.k === 'grow') lesson('grow');
    if (f.k === 'dust' && s.gen > 1) { lesson('bare'); if (s.gen > 9) lesson('dustHoly'); }
    if (f.k === 'wolf') say(f.id === liveId ? SAY.wolfLive : SAY.wolf, 5);
    if (f.k === 'hunger') say(SAY.hunger, 4);
  }
}
let liveId = 0;

/** Points at the next thing to do, only in the first two lives. */
function guide(): Pt | null {
  const me = livePerson(s);
  if (!me || s.gen > 2 || (s.phase !== 'ready' && s.phase !== 'day')) return null;
  if (s.gen === 1) {
    const first = s.bushes[0]!;
    if (s.phase === 'ready') { say(SAY.drag, 1); return first; }
    if (me.stats.home >= 2) { if (sayNow === SAY.fire || sayNow === SAY.again) say(SAY.again, 1); return null; }
    if (me.carry === 'berry') { say(SAY.fire, 1); return HOME; }
    say(me.stats.home ? SAY.again : SAY.berries, 1);
    return first;
  }
  return null;
}

let last = '';
let now = 0;
let prev = 0;
let acc = 0;
function hud() {
  const n = mouths(s);
  $('food').textContent = String(s.food);
  $('food').classList.toggle('low', s.food < meal(s));
  $('meal').textContent = `${n} ${plural(n, 'eats', 'eat')} ${meal(s)} at dusk${s.gen < 3 ? '' : `\nice: feeds ${Math.min(n, Math.floor(s.food / T.ICE))} of ${n}`}`;
  $('genText').textContent = s.gen >= T.GENS ? 'The ice is next' : `Ice in ${T.GENS - s.gen + 1} generations`;
  const ys = $('years');
  if (ys.children.length !== T.GENS) ys.replaceChildren(...Array.from({ length: T.GENS }, () => el('i')));
  [...ys.children].forEach((e, i) => { e.className = i + 1 < s.gen ? 'gone' : i + 1 === s.gen ? 'now' : ''; });
}
const teachBtn = $('teach');

function frame(ms: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - prev) / 1000);
  prev = ms;
  now += dt;
  layout(dt);
  const live = livePerson(s);
  if (live) liveId = live.id;
  const fx: Fx[] = [];
  // With nobody to steer, the day hurries.
  acc += dt * (s.phase === 'day' && !live ? 4 : 1) * (Number(dev.get('fast')) || 1);
  const inp = input();
  while (acc >= DT) { acc -= DT; step(s, inp, fx); }
  heard(fx);

  if (last !== `${s.gen}${s.phase}`) {
    const was = last;
    last = `${s.gen}${s.phase}`;
    if (s.phase === 'choose' || s.phase === 'notion') { if (was !== '') stick.on = false; enter(); last = `${s.gen}${s.phase}`; }
    if (s.phase === 'ready' && s.gen === 3) lesson('pin', 12);
    if (s.phase === 'dusk' && s.gen === 1) say(SAY.dusk1, 4);
    if (s.phase === 'day' && s.gen === 2) sayUntil = now + 4;
    if (s.phase === 'end') { endAt = now; say(mouths(s) ? SAY.ice : SAY.hunger, 3); sheet.hidden = true; }
  }
  if (s.gen === 2 && s.phase === 'day' && s.clock > 6) lesson('water', 7);
  if (s.gen === 4 && s.phase === 'day') lesson('teach', 6);
  const canTeach = !!live && s.phase === 'day' && s.gen > 2 && live.walk.pts.length > 25;
  teachBtn.hidden = !canTeach;
  document.body.classList.toggle('teachable', canTeach);
  $('title').classList.toggle('off', s.gen > 1 || s.phase !== 'ready');
  const hint = guide();
  if (now > sayUntil) said.classList.remove('on');

  const ice = endAt ? Math.min(1, Math.max(0, (now - endAt - 0.6) / 2)) : 0;
  if (endAt && ice >= 1 && $('report').hidden) openReport();
  draw(g, s, v, { now, sel: s.people.find((p) => p.id === sel)?.walk ?? null, ice, hint, dt });
  if (stick.on && live) {
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    g.strokeStyle = 'rgba(42,26,51,.35)'; g.lineWidth = 3;
    g.beginPath(); g.arc(stick.bx, stick.by, 44, 0, 7); g.stroke();
    g.fillStyle = 'rgba(42,26,51,.35)'; g.beginPath(); g.arc(stick.x, stick.y, 17, 0, 7); g.fill();
  }
  hud();
}

function soundIcon() {
  $('sound').innerHTML = `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 10v6h4l6 5V5l-6 5z" fill="currentColor"/>${muted ? '<path d="M18 10l6 6M24 10l-6 6"/>' : '<path d="M18 9q3 4 0 8M21.500 6q5 7 0 14"/>'}</svg>`;
}
$('sound').onclick = () => { wake(); mute(!muted); store.mute = muted; save(); soundIcon(); };
soundIcon();
if (dev.has('dev')) Object.assign(window, { midden: { get s() { return s; }, set s(x: State) { s = x; last = ''; }, step, birth, teach } });
requestAnimationFrame(frame);
