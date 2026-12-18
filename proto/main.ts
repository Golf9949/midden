// A throwaway prototype of the opening. Scripted, no simulation.
// It answers one question: does a person understand and enjoy the first five minutes?
import './style.css';

// ---------- pictures

const ICON: Record<string, string> = {
  dirt: '<svg viewBox="0 0 24 24"><path d="M2 20 Q6 11 12 10 Q18 11 22 20 Z" fill="#7a5a3c"/><circle cx="9" cy="16" r="1.2" fill="#5c4129"/><circle cx="14" cy="14" r="1" fill="#5c4129"/></svg>',
  flint: '<svg viewBox="0 0 24 24"><path d="M5 18 L9 5 L17 4 L20 12 L13 20 Z" fill="#8d96a0"/><path d="M9 5 L13 12 L17 4" fill="none" stroke="#b9c1c9" stroke-width="1.2"/><path d="M13 12 L13 20" stroke="#6c747c" stroke-width="1"/></svg>',
  bark: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2" fill="#8a5a33"/><path d="M5 10 H19 M5 13 H17 M7 15.5 H18" stroke="#5e3b1f" stroke-width="1.2"/></svg>',
  bone: '<svg viewBox="0 0 24 24"><path d="M7 9 L17 15" stroke="#e8e0cf" stroke-width="3.2" stroke-linecap="round"/><circle cx="5.5" cy="7.5" r="2.2" fill="#e8e0cf"/><circle cx="7.5" cy="5.5" r="2.2" fill="#e8e0cf"/><circle cx="18.5" cy="16.5" r="2.2" fill="#e8e0cf"/><circle cx="16.5" cy="18.5" r="2.2" fill="#e8e0cf"/></svg>',
  black: '<svg viewBox="0 0 24 24"><path d="M4 15 Q4 7 12 7 Q20 7 20 14 Q20 19 12 19 Q4 19 4 15 Z" fill="#141210"/><path d="M8 11 Q11 9 14 10" stroke="#6b6156" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
  stories: '<svg viewBox="0 0 24 24"><path d="M4 5 H20 V15 H11 L6 19 V15 H4 Z" fill="#d9b26a"/><path d="M7 9 H17 M7 12 H14" stroke="#7a5a26" stroke-width="1.4"/></svg>',
  fire: '<svg viewBox="0 0 24 24"><path d="M12 2 Q17 8 16 13 Q19 11 18 8 Q22 13 20 17 Q18 22 12 22 Q6 22 4.5 17 Q3 12 8 8 Q8 12 10 13 Q8 7 12 2 Z" fill="#f08a2c"/><path d="M12 11 Q15 15 14 18 Q13 21 12 21 Q9 21 9.5 18 Q10 15 12 11 Z" fill="#ffd27a"/></svg>',
  ash: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="9" ry="4" fill="#5a5650"/><circle cx="9" cy="15" r="1" fill="#c0553a"/></svg>',
  marks: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" fill="#6f6a62"/><path d="M7 8 V16 M10 8 L12 16 M15 8 V12 L17 16" stroke="#2a2622" stroke-width="1.6" fill="none"/></svg>',
};
const NAME: Record<string, string> = { dirt: 'dirt', flint: 'flint', bark: 'bark', bone: 'bone', black: 'black', stories: 'stories' };
const icon = (k: string, cls = 'ic') => `<span class="${cls}">${ICON[k]}</span>`;

// ---------- the opening, as numbers

const params = new URLSearchParams(location.search);
const FAST = params.has('fast') ? 4 : 1;
const KEY = 'midden:proto';

const PER_M = 40; // dirt per metre of depth
const ASH_AT = 40; // 1 m
const HARD_AT = 70; // 1.75 m
const DEEP_AT = 100; // 2.5 m
const BARK_BURN = 40; // seconds of fire per bark
const FIRE_MAX = 120;
const TRY_TIME = 5;

type Thing = 'flint' | 'bark' | 'bone';
type Where = 'fire' | 'away';

interface Idea { id: string; name: string; does: string; cost: Partial<Record<string, number>>; showAt: (s: State) => boolean }
const IDEAS: Idea[] = [
  { id: 'sharp', name: 'sharper flint', does: 'each dig moves twice the dirt', cost: { stories: 5, flint: 1 }, showAt: (s) => s.stories >= 2 || s.spent > 0 },
  { id: 'basket', name: 'a basket', does: 'you find things more often', cost: { stories: 8 }, showAt: (s) => s.ideas.includes('sharp') },
  { id: 'retell', name: 'tell it again', does: 'stories come faster', cost: { stories: 12 }, showAt: (s) => s.ideas.includes('basket') },
  { id: 'haft', name: 'haft the flint', does: 'glue the flint to a handle. digs four times as much, and cuts hard ground', cost: { stories: 8, black: 2 }, showAt: (s) => s.seen.includes('lump') },
];

interface Know { ok: boolean; text: string }
interface State {
  dug: number; taps: number; stories: number; spent: number;
  have: Record<string, number>;
  fire: number; // seconds of fire left
  storyClock: number;
  ideas: string[];
  seen: string[]; // reveals that have happened
  know: Know[];
  pick: { what: Thing | null; where: Where | null };
  trying: { what: Thing; where: Where; lit: boolean; left: number } | null;
  result: string;
  ended: boolean;
}

function fresh(): State {
  return {
    dug: 0, taps: 0, stories: 0, spent: 0, have: { flint: 0, bark: 0, bone: 0, black: 0 }, fire: 0, storyClock: 0,
    ideas: [], seen: [], know: [], pick: { what: null, where: null }, trying: null, result: '', ended: false,
  };
}

let s: State = fresh();
if (params.has('reset')) {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  history.replaceState(null, '', location.pathname);
} else {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* start fresh */ }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* fine */ } };

const has = (id: string) => s.ideas.includes(id);
const seen = (k: string) => s.seen.includes(k);
const power = () => (has('haft') ? 4 : has('sharp') ? 2 : 1);
const findEvery = () => (has('basket') ? 2 : 3);
const storyEvery = () => (has('retell') ? 2 : 3);
const depthM = () => s.dug / PER_M;

// ---------- feedback

const toastEl = document.getElementById('toast')!;
let toastTimer = 0;
function toast(html: string, ms = 3200): void {
  toastEl.innerHTML = html;
  toastEl.hidden = false;
  toastEl.classList.remove('on');
  void toastEl.offsetWidth;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, ms);
}
function reveal(k: string, html: string, ms = 4500): void {
  if (seen(k)) return;
  s.seen.push(k);
  toast(html, ms);
}
function pop(kind: string): void {
  const hole = document.querySelector('#ground .holebottom') as SVGElement | null;
  const chip = document.querySelector(`#have [data-k="${kind}"]`) as HTMLElement | null;
  if (!hole || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = hole.getBoundingClientRect();
  const e = document.createElement('span');
  e.className = 'pop';
  e.innerHTML = ICON[kind] ?? '';
  e.style.left = `${a.left + a.width / 2 - 14}px`;
  e.style.top = `${a.top - 10}px`;
  document.body.appendChild(e);
  const b = chip?.getBoundingClientRect();
  const dx = b ? b.left - a.left - a.width / 2 + 14 : 0;
  const dy = b ? b.top - a.top + 6 : -60;
  e.animate([{ transform: 'translate(0,0) scale(1.4)', opacity: 1 }, { transform: `translate(${dx * 0.3}px, -40px) scale(1.6)`, opacity: 1, offset: 0.35 }, { transform: `translate(${dx}px, ${dy}px) scale(0.8)`, opacity: 0.3 }], { duration: 750, easing: 'ease-in-out' }).onfinish = () => e.remove();
}

// ---------- digging

const FINDS: Thing[] = ['flint', 'bark', 'bark', 'bone', 'bark', 'flint', 'bark', 'bone', 'bark'];

function dig(): void {
  if (s.ended) return;
  if (s.dug >= HARD_AT && !has('haft')) {
    reveal('hard', `<b>hard ground.</b> packed clay. a flint in the hand just scratches it. it needs a handle.`);
    shake();
    return;
  }
  s.taps++;
  const before = s.dug;
  s.dug += power();
  if (!has('haft')) s.dug = Math.min(s.dug, HARD_AT);
  // scripted first finds, then a steady rhythm
  let found: Thing | null = null;
  if (s.taps === 3) found = 'flint';
  else if (s.taps === 5) found = 'bark';
  else if (s.taps > 5 && s.taps % findEvery() === 0) found = FINDS[Math.floor(s.taps / findEvery()) % FINDS.length];
  if (found) {
    s.have[found]++;
    const first = !seen(`found:${found}`);
    if (first) s.seen.push(`found:${found}`);
    if (first) toast(`${icon(found)} <b>${found}.</b> ${FOUND_LINE[found]}`);
    requestAnimationFrame(() => pop(found!));
  }
  if (before < ASH_AT && s.dug >= ASH_AT) {
    s.have.black++;
    reveal('ash', `${icon('ash')} <b>old ash, one metre down.</b> someone had a fire here, long before us. in the ash: a black lump. sticky. it smells of fire.`, 7000);
    s.seen.push('lump');
    requestAnimationFrame(() => pop('black'));
  }
  if (s.dug >= DEEP_AT) end();
  thump();
  render();
}
const FOUND_LINE: Record<Thing, string> = {
  flint: 'a sharp stone. good for cutting.',
  bark: 'dry. it would burn.',
  bone: 'an old bone. someone ate well, once.',
};

function shake(): void {
  document.getElementById('ground')!.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 200 });
}
function thump(): void {
  const b = document.getElementById('dig')!;
  b.animate([{ transform: 'scale(0.94)' }, { transform: 'scale(1)' }], { duration: 140 });
}

// ---------- the fire and the stories

function addBark(): void {
  if (s.have.bark < 1 || s.fire > FIRE_MAX - BARK_BURN) return;
  s.have.bark--;
  s.fire += BARK_BURN;
  if (!seen('lit')) {
    s.seen.push('lit');
    toast(`${icon('fire')} <b>the fire is lit.</b> the band sits around it and talks. while it burns, stories add up.`, 5000);
  }
  render();
}

function buy(id: string): void {
  const idea = IDEAS.find((x) => x.id === id);
  if (!idea || has(id) || !affordable(idea)) return;
  for (const [k, n] of Object.entries(idea.cost)) {
    if (k === 'stories') { s.stories -= n!; s.spent += n!; } else s.have[k] -= n!;
  }
  s.ideas.push(id);
  const line: Record<string, string> = {
    sharp: 'a sharper edge. each dig now moves twice the dirt.',
    basket: 'a basket. less falls back into the hole.',
    retell: 'the old stories are told again, and the young ones remember them.',
    haft: 'the flint, glued to a handle with black. it bites deep.',
  };
  toast(`<b>${idea.name}.</b> ${line[id]}`);
  render();
}
function affordable(idea: Idea): boolean {
  return Object.entries(idea.cost).every(([k, n]) => (k === 'stories' ? s.stories : s.have[k] ?? 0) >= n!);
}

// ---------- trying things: one change at a time

function tryIt(): void {
  const { what, where } = s.pick;
  if (!what || !where || s.trying || s.have[what] < 1) return;
  s.have[what]--;
  s.trying = { what, where, lit: s.fire > 0, left: TRY_TIME };
  s.result = '';
  render();
}

function finishTry(): void {
  const t = s.trying!;
  s.trying = null;
  let ok = false, text: string, fact: string;
  if (t.what === 'bark' && t.where === 'fire' && t.lit) {
    ok = true;
    s.have.black++;
    text = 'the bark, buried by the fire, has turned <b>black</b>. that is what makes it: bark, and the fire\'s heat.';
    fact = 'bark + the fire\'s heat → black';
  } else {
    s.have[t.what]++; // dug back up, no loss
    if (t.what === 'bark' && t.where === 'fire') {
      text = 'the fire was out. the bark came up still bark. no heat, no change.';
      fact = 'bark by a cold fire → nothing';
    } else if (t.what === 'bark') {
      text = 'away from the fire, the bark came up still bark. so the fire matters.';
      fact = 'bark, away from the fire → nothing';
    } else if (t.what === 'bone' && t.where === 'fire' && t.lit) {
      text = 'the bone came up a little browner. still bone, not black. not bone, then.';
      fact = 'bone + the fire\'s heat → browner bone';
    } else if (t.what === 'bone') {
      text = 'the bone came up just as it went in.';
      fact = `bone, ${t.where === 'fire' ? 'by a cold fire' : 'away from the fire'} → nothing`;
    } else {
      text = 'the flint came up just as it went in. stone does not change.';
      fact = 'flint → nothing';
    }
  }
  if (!s.know.some((k) => k.text === fact)) s.know.push({ ok, text: fact });
  s.result = text;
  if (ok && !seen('solved')) {
    s.seen.push('solved');
    toast(`${icon('black')} <b>you worked it out.</b> bark buried by a fire turns black, and black is sticky. a new idea: <b>haft the flint</b>.`, 6500);
  }
  render();
}

// ---------- the end of the test

function end(): void {
  s.ended = true;
  s.dug = DEEP_AT;
  save();
  setTimeout(() => {
    const card = document.createElement('div');
    card.id = 'end';
    card.innerHTML = `${icon('marks', 'big')}<p><b>the deep ground. two and a half metres down.</b></p><p>a flat stone, and cut into it: marks. made on purpose, by someone who was here before anyone remembers.</p><p class="dim">the rest is still in the ground. this is the end of the test.</p><button type="button" id="again">start again</button>`;
    document.body.appendChild(card);
    document.getElementById('again')!.addEventListener('click', () => {
      try { localStorage.removeItem(KEY); } catch { /* fine */ }
      location.reload();
    });
  }, 600);
}

// ---------- the question at the top

function goalLine(): string {
  if (s.ended) return 'marks, in the deep ground. who made them?';
  if (s.taps === 0) return 'dig. see what is down there.';
  if (!seen('found:bark')) return 'keep digging.';
  if (!seen('lit')) return 'you found bark. put it on the fire.';
  if (s.fire <= 0 && s.have.bark > 0) return 'the fire is out. add bark to keep the stories coming.';
  if (!s.ideas.length) return s.stories < 5 ? 'the band tells stories while the fire burns. let them add up.' : 'spend stories on an idea.';
  if (!seen('ash')) return 'dig deeper. the deeper you go, the older the ground.';
  if (!seen('solved') && s.fire <= 0 && s.pick.where === 'fire') return 'the fire is out. light it first, or the ground there is cold.';
  if (!seen('solved')) return s.know.length ? 'what makes the black? change one thing at a time.' : 'black, in an old fire. what makes it? bury something and see.';
  if (!has('haft')) return s.have.black < 2 ? 'make one more black. then haft the flint.' : 'haft the flint with the black.';
  return 'the hafted flint cuts the hard ground. dig.';
}

// ---------- drawing

const $ = (id: string) => document.getElementById(id)!;

function groundSvg(): string {
  const W = 360, top = 40, H = 210; // 0..2.5 m drawn over top..H
  const y = (m: number) => top + (m / 2.5) * (H - top);
  const known = Math.max(depthM() + 0.25, 0.5);
  const band = (a: number, b: number, fill: string, extra = '') =>
    a < known ? `<rect x="0" y="${y(a)}" width="${W}" height="${y(Math.min(b, known)) - y(a)}" fill="${fill}"/>${extra}` : '';
  const holeD = Math.min(depthM(), 2.5);
  const fireOn = s.fire > 0;
  const firePic = seen('found:bark')
    ? `<g transform="translate(40,${top - 30}) scale(1.25)">${fireOn ? `<g class="flame">${ICON.fire.replace(/<\/?svg[^>]*>/g, '')}</g>` : `<ellipse cx="12" cy="20" rx="10" ry="3" fill="#3a332c"/><path d="M4 20 L20 16 M5 16 L19 21" stroke="#5a4636" stroke-width="2"/>`}</g>`
    : '';
  const people = seen('lit')
    ? `<g fill="#c9a77c" opacity="0.9"><circle cx="88" cy="${top - 18}" r="4"/><rect x="85" y="${top - 14}" width="6" height="12" rx="3"/><circle cx="104" cy="${top - 16}" r="4"/><rect x="101" y="${top - 12}" width="6" height="10" rx="3"/></g>`
    : '';
  const ashSpecks = Array.from({ length: 14 }, (_, k) => `<circle cx="${(k * 53) % W}" cy="${y(1.1 + ((k * 7) % 5) / 10)}" r="1.6" fill="#b0503a" opacity="0.7"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H + 10}" role="img" aria-label="a cut through the ground">
    <rect x="0" y="0" width="${W}" height="${top}" fill="#232a30"/>
    ${band(0, 1, '#6b4a30')}
    ${band(1, 1.75, '#4a4540', seen('ash') ? ashSpecks : '')}
    ${band(1.75, 2.5, '#7a4a35')}
    ${known < 2.5 ? `<rect x="0" y="${y(known)}" width="${W}" height="${H - y(known) + 10}" fill="#120f0c"/><text x="${W / 2}" y="${Math.min(H, y(known) + 26)}" text-anchor="middle" fill="#4a3f34" font-size="14">deeper: unknown</text>` : ''}
    ${seen('ash') ? `<text x="${W - 8}" y="${y(1) + 16}" text-anchor="end" fill="#c9c0b4" font-size="11">old ash</text>` : ''}
    <text x="${W - 8}" y="${y(0) + 16}" text-anchor="end" fill="#d8c3a5" font-size="11">this year's ground</text>
    ${depthM() > 1.5 ? `<text x="${W - 8}" y="${y(1.75) + 16}" text-anchor="end" fill="#e0b9a2" font-size="11">hard clay</text>` : ''}
    <rect x="160" y="${top}" width="40" height="${Math.max(2, y(holeD) - top)}" fill="#0c0a08"/>
    <rect class="holebottom" x="160" y="${y(holeD) - 2}" width="40" height="4" fill="#3b2a1d"/>
    <rect x="0" y="${top - 1}" width="${W}" height="2" fill="#4c3a2a"/>
    ${firePic}${people}
    <g fill="#d8c3a5"><circle cx="180" cy="${top - 20}" r="5"/><rect x="176" y="${top - 15}" width="8" height="14" rx="3"/><path d="M186 ${top - 14} L200 ${top - 2}" stroke="#a88a66" stroke-width="2.5"/></g>
  </svg>
  <div class="depth">depth <b>${depthM().toFixed(2)} m</b></div>`;
}

function haveRow(): string {
  const keys = ['flint', 'bark', 'bone', 'black'].filter((k) => seen(`found:${k}`) || (k === 'black' && seen('ash')));
  const chips = [`<span class="chip" data-k="dirt">${icon('dirt')}<span class="n">${s.dug}</span><span class="w">dirt</span></span>`];
  for (const k of keys) chips.push(`<span class="chip" data-k="${k}">${icon(k)}<span class="n">${s.have[k]}</span><span class="w">${NAME[k]}</span></span>`);
  if (seen('lit')) chips.push(`<span class="chip story" data-k="stories">${icon('stories')}<span class="n">${s.stories}</span><span class="w">stories</span></span>`);
  return chips.join('');
}

function panels(): string {
  const out: string[] = [];
  if (seen('found:bark')) {
    const canAdd = s.have.bark > 0 && s.fire <= FIRE_MAX - BARK_BURN;
    out.push(`<section class="panel"><h2>${icon('fire', 'hic')}the fire</h2>
      <div class="meter"><div data-dyn="fire" class="lit"></div></div>
      <p class="sub" data-dyn="firetext"></p>
      <button type="button" data-act="bark" ${canAdd ? 'class="go"' : 'disabled'}>add bark ${icon('bark', 'bic')} 1</button></section>`);
  }
  const shown = IDEAS.filter((i) => has(i.id) || i.showAt(s));
  if (seen('lit') && shown.length) {
    const rows = shown.map((i) => {
      const cost = `<span class="cost">${Object.entries(i.cost).map(([k, n]) => `${n} ${NAME[k]}`).join(' + ')}</span>`;
      if (has(i.id)) return `<div class="idea done"><div><b>${i.name}</b><span>${i.does}</span></div><em>known</em></div>`;
      const ok = affordable(i);
      return `<div class="idea"><div><b>${i.name}</b><span>${i.does}</span></div><button type="button" data-buy="${i.id}" ${ok ? 'class="go"' : 'disabled'}>${cost}</button></div>`;
    });
    out.push(`<section class="panel"><h2>${icon('stories', 'hic')}ideas</h2><p class="sub">spend stories to learn new ways.</p>${rows.join('')}</section>`);
  }
  if (seen('lump')) {
    const thing = (k: Thing) => `<button type="button" data-what="${k}" class="${s.pick.what === k ? 'on' : ''}" ${s.have[k] < 1 || s.trying ? 'disabled' : ''}>${icon(k, 'bic')}${k}</button>`;
    const place = (k: Where, label: string) => `<button type="button" data-where="${k}" class="${s.pick.where === k ? 'on' : ''}" ${s.trying ? 'disabled' : ''}>${label}</button>`;
    const ready = s.pick.what && s.pick.where && !s.trying && s.have[s.pick.what] > 0;
    const busy = s.trying ? `<div class="meter"><div class="lit" data-dyn="try"></div></div><p class="sub">buried ${s.trying.what} ${s.trying.where === 'fire' ? 'by the fire' : 'away from the fire'}. waiting…</p>` : '';
    out.push(`<section class="panel try"><h2>${icon('black', 'hic')}try something</h2>
      <p class="sub">what makes the black? bury one thing, wait, and dig it up.</p>
      <div class="row"><span class="lab">bury</span>${thing('bark')}${thing('bone')}${thing('flint')}</div>
      ${(['bark', 'bone', 'flint'] as Thing[]).some((k) => s.have[k] < 1) && !s.trying ? `<p class="sub hint">${(['bark', 'bone', 'flint'] as Thing[]).filter((k) => s.have[k] < 1).join(' and ')}: none left. dig for more.</p>` : ''}
      <div class="row"><span class="lab">where</span>${place('fire', `${icon('fire', 'bic')}by the fire${s.fire > 0 ? '' : ' (out)'}`)}${place('away', 'away from it')}</div>
      ${busy || `<button type="button" data-act="try" class="wide ${ready ? 'go' : ''}" ${ready ? '' : 'disabled'}>bury it and wait</button>`}
      ${s.result ? `<p class="result">${s.result}</p>` : ''}</section>`);
  }
  if (s.know.length) {
    out.push(`<section class="panel"><h2>what we know</h2><ul class="know">${s.know.map((k) => `<li class="${k.ok ? 'ok' : 'no'}"><i>${k.ok ? '✓' : '✗'}</i>${k.text}</li>`).join('')}</ul></section>`);
  }
  return out.join('');
}

let lastGoal = '';
const memo: Record<string, string> = {};
/** Replace a part only when it changed, so a button is never swapped out from under a finger. */
function put(id: string, html: string): void {
  if (memo[id] === html) return;
  memo[id] = html;
  $(id).innerHTML = html;
}
function dyn(): void {
  const f = document.querySelector<HTMLElement>('[data-dyn="fire"]');
  if (f) f.style.width = `${Math.round((s.fire / FIRE_MAX) * 100)}%`;
  const ft = document.querySelector<HTMLElement>('[data-dyn="firetext"]');
  if (ft) ft.textContent = s.fire > 0 ? `burning: ${Math.ceil(s.fire)} s left. one story every ${storyEvery()} s.` : 'out. no fire, no stories.';
  const tr = document.querySelector<HTMLElement>('[data-dyn="try"]');
  if (tr && s.trying) tr.style.width = `${Math.round((1 - s.trying.left / TRY_TIME) * 100)}%`;
}
function render(): void {
  put('ground', groundSvg());
  put('have', haveRow());
  put('panels', panels());
  dyn();
  const g = goalLine();
  if (g !== lastGoal) {
    $('goal').textContent = g;
    $('goal').animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 500 });
    lastGoal = g;
  }
  const hard = s.dug >= HARD_AT && !has('haft');
  ($('dig') as HTMLButtonElement).classList.toggle('stuck', hard);
  $('dig').textContent = hard ? 'dig (too hard)' : `dig  +${power()}`;
}

// ---------- input

$('dig').addEventListener('click', dig);
$('panels').addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!b || b.disabled) return;
  if (b.dataset.act === 'bark') addBark();
  else if (b.dataset.act === 'try') tryIt();
  else if (b.dataset.buy) buy(b.dataset.buy);
  else if (b.dataset.what) { s.pick.what = b.dataset.what as Thing; render(); }
  else if (b.dataset.where) { s.pick.where = b.dataset.where as Where; render(); }
});

// ---------- time

let last = performance.now();
let saveClock = 0;
setInterval(() => {
  const now = performance.now();
  const dt = Math.min(2, (now - last) / 1000) * FAST;
  last = now;
  if (s.ended) return;
  let changed = false;
  if (s.fire > 0) {
    s.fire = Math.max(0, s.fire - dt);
    s.storyClock += dt;
    while (s.storyClock >= storyEvery()) {
      s.storyClock -= storyEvery();
      s.stories++;
    }
    changed = true;
  }
  if (s.trying) {
    s.trying.left -= dt;
    if (s.trying.left <= 0) finishTry();
    changed = true;
  }
  if (changed) render();
  saveClock += dt;
  if (saveClock > 2) { saveClock = 0; save(); }
}, 250);
addEventListener('pagehide', save);

render();
if (s.ended) end();
