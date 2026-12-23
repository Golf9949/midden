// By Definition: every rule and number, no DOM. State is plain JSON.
// A year: everyone works, you may add a law and redraw one word, the laws fire oldest first, the bill falls due.
const N = 7, NN = 49, YEARS = 12, INK = 8, KEEP = 5;
const WORDS = ['THIEF', 'SAINT', 'HEIR', 'GUEST'];
const SIDE = [...Array(NN).keys()].map((c) => [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1].filter((x) => x >= 0 && x < NN));
const NEAR = [...Array(NN).keys()].map((c) => [...Array(NN).keys()].filter((d) => d !== c && Math.max(Math.abs((c % N) - (d % N)), Math.abs(Math.floor(c / N) - Math.floor(d / N))) === 1));
const beside = (S, p) => NEAR[p.at].map((c) => S.ppl.find((q) => q.at === c)).filter(Boolean);
const TRADES = {
  smith: ['Smith', 'earns 3', (S, p) => { p.c += 3; }],
  baker: ['Baker', 'earns 1 for each person beside them, up to 4', (S, p) => { p.c += Math.min(4, beside(S, p).length); }],
  beggar: ['Beggar', 'gets 2 from passers-by for each richer person beside them, up to 5', (S, p) => { p.c += Math.min(5, 2 * beside(S, p).filter((q) => q.c > p.c).length); }],
  miser: ['Miser', 'earns 1 for every 3 coins they have, up to 4', (S, p) => { p.c += Math.min(4, Math.floor(p.c / 3)); }],
  hermit: ['Hermit', 'earns 5 if at most one person is beside them', (S, p) => { if (beside(S, p).length <= 1) p.c += 5; }],
  bishop: ['Bishop', 'takes 1 from each person beside them', (S, p) => { for (const q of beside(S, p)) if (q.c > 0) { q.c--; p.c++; } }],
  farmer: ['Farmer', 'earns 6 in odd years', (S, p) => { if (S.year % 2) p.c += 6; }],
};
const FIRST = ['smith', 'baker', 'beggar', 'miser', 'hermit'];
const work = (S, p) => TRADES[p.t][2](S, p);
const pay = (S, p, x) => { if (S.almanac[S.year] === 'holiday') return; x = Math.max(0, Math.min(x, p.c)); p.c -= x; S.gold += x; };
const richest = (S, p) => beside(S, p).reduce((b, q) => (!b || q.c > b.c ? q : b), null);
// kind: C fills the crown, G grows the village, M moves coins or trades. on: the words this law may be about.
const LAWS = [
  { kind: 'C', on: [0, 3], text: 'pays the crown 3', f: (S, p) => pay(S, p, 3) },
  { kind: 'C', on: [2, 0], text: 'pays the crown half of what they have', f: (S, p) => pay(S, p, Math.floor(p.c / 2)) },
  { kind: 'C', on: [2, 1], text: 'pays the crown all but 2, unless someone beside them is richer', f: (S, p) => { if (!beside(S, p).some((q) => q.c > p.c)) pay(S, p, p.c - 2); } },
  { kind: 'G', on: [1, 3], text: 'finds 1 coin for everyone beside them', f: (S, p) => { for (const q of beside(S, p)) q.c++; } },
  { kind: 'G', on: [3, 1], text: 'makes everyone beside them work again', f: (S, p) => { for (const q of beside(S, p)) work(S, q); } },
  { kind: 'G', on: [1, 3], text: 'with fewer than 5 coins finds 4', f: (S, p) => { if (p.c < 5) p.c += 4; } },
  { kind: 'G', on: [2, 3], text: 'with more than 9 coins earns 4', f: (S, p) => { if (p.c > 9) p.c += 4; } },
  { kind: 'G', on: [3, 2], text: 'earns 3 for each person beside them with the same trade', f: (S, p) => { p.c += 3 * beside(S, p).filter((q) => q.t === p.t).length; } },
  { kind: 'M', on: [0, 2], text: 'takes half the coins of the richest person beside them', f: (S, p) => { const q = richest(S, p); if (q) { const x = Math.ceil(q.c / 2); q.c -= x; p.c += x; } } },
  { kind: 'M', on: [0, 3], text: 'takes 2 from everyone beside them', f: (S, p) => { for (const q of beside(S, p)) { const x = Math.min(2, q.c); q.c -= x; p.c += x; } } },
  { kind: 'M', on: [1, 3], text: 'teaches their trade to everyone beside them', f: (S, p) => { for (const q of beside(S, p)) q.t = p.t; } },
  // From the second run on, two more after each run.
  { kind: 'C', on: [0, 2], text: 'pays the crown all they have, and ends up a beggar', f: (S, p) => { if (S.almanac[S.year] === 'holiday') return; pay(S, p, p.c); p.t = 'beggar'; } },
  { kind: 'G', on: [1, 2], text: 'earns 5 if at most one person is beside them', f: (S, p) => { if (beside(S, p).length <= 1) p.c += 5; } },
  { kind: 'C', on: [3, 1], text: 'pays the crown 2 for each person beside them', f: (S, p) => pay(S, p, 2 * beside(S, p).length) },
  { kind: 'M', on: [1, 3], text: 'shares all coins evenly with everyone beside them', f: (S, p) => { const o = [p, ...beside(S, p)], t = o.reduce((a, q) => a + q.c, 0), e = Math.floor(t / o.length); for (const q of o) q.c = e; p.c += t - e * o.length; } },
  { kind: 'M', on: [0, 2], text: 'learns the trade of the richest person beside them', f: (S, p) => { const q = richest(S, p); if (q) p.t = q.t; } },
];
const EVENTS = { drought: ['Drought', 'nobody works at the start of the year'], holiday: ['Tax holiday', 'nobody pays the crown'], amnesty: ['Amnesty', 'every border is wiped at the start of the year'] };
function rnd(S) { S.seed = (S.seed + 0x6d2b79f5) | 0; let t = Math.imul(S.seed ^ (S.seed >>> 15), S.seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const ri = (S, n) => Math.floor(rnd(S) * n), pull = (S, a) => a.splice(ri(S, a.length), 1)[0];
const copy = (S) => JSON.parse(JSON.stringify(S));
// The first village is drawn by hand: one obvious knot, and people at the edges for later.
const OPENING = ['. . h . . . s', '. . . . . . .', 'g . s b . . m', '. . g m . . .', '. . b s . . .', '. . . . . g .', 'm . h . . . b'];
const KEY = { s: 'smith', b: 'baker', g: 'beggar', m: 'miser', h: 'hermit' };
/** run: 1 is the fixed opening. Later runs deal their own laws, trades and almanac. */
function create(seed, run = 1, hard = 1) {
  const S = { v: 1, seed, run, hard, year: 1, gold: 10, spare: 1, ppl: [], reg: [[], [], [], []], age: [0, 0, 0, 0], met: [[], [], [], []], laws: [], almanac: {}, offer: [], bill: [], over: null, hist: [], big: null };
  if (run === 1) {
    OPENING.forEach((r, y) => r.split(' ').forEach((k, x) => { if (KEY[k]) S.ppl.push({ id: S.ppl.length, at: y * N + x, t: KEY[k], c: 4 + ((x + y * 2) % 3) }); }));
    S.laws = [{ i: 0, w: 0 }, { i: 3, w: 1 }, { i: 2, w: 2 }]; S.almanac = { 4: 'holiday', 7: 'drought', 10: 'amnesty' };
  } else {
    const at = [...Array(NN).keys()], kinds = [...FIRST, 'bishop', 'farmer']; while (kinds.length > 5) pull(S, kinds);
    for (let i = 0; i < 16; i++) S.ppl.push({ id: i, at: pull(S, at), t: kinds[i % 5], c: 3 + ri(S, 4) });
    const known = LAWS.map((_, i) => i).slice(0, pool(S)); const free = [0, 1, 2, 3];
    for (const k of ['C', 'C', 'G']) { const o = known.filter((i) => LAWS[i].kind === k && !S.laws.some((l) => l.i === i) && LAWS[i].on.some((w) => free.includes(w))); const i = o[ri(S, o.length)], w = LAWS[i].on.filter((x) => free.includes(x)); const ww = w[ri(S, w.length)]; free.splice(free.indexOf(ww), 1); S.laws.push({ i, w: ww }); }
    const e = Object.keys(EVENTS); for (const y of [3 + ri(S, 2), 6 + ri(S, 2), 9 + ri(S, 2)]) S.almanac[y] = pull(S, e);
  }
  S.bill = bills(S); begin(S); return S;
}
const pool = (S) => Math.min(LAWS.length, 11 + 2 * (S.run - 1));
/** The new year: amnesty, work, and in years 3, 5, 7, 9, 11 three laws to choose from. */
function begin(S) {
  if (S.almanac[S.year] === 'amnesty') { S.reg = [[], [], [], []]; S.age = [0, 0, 0, 0]; }
  if (S.almanac[S.year] !== 'drought') for (const p of inOrder(S)) work(S, p);
  S.offer = [];
  if (S.year > 1 && S.year % 2) {
    const has = (i) => S.laws.some((l) => l.i === i) || S.offer.some((l) => l.i === i);
    if (S.run === 1 && S.year === 3) S.offer = [{ i: 4, w: 3 }, { i: 7, w: 3 }, { i: 9, w: 3 }];
    else for (const k of ['G', 'M', S.year % 4 === 1 ? 'C' : 'G']) { let o = LAWS.map((_, i) => i).filter((i) => i < pool(S) && !has(i) && LAWS[i].kind === k); if (!o.length) o = LAWS.map((_, i) => i).filter((i) => i < pool(S) && !has(i)); if (!o.length) break; const i = o[ri(S, o.length)]; S.offer.push({ i, w: LAWS[i].on[ri(S, 2)] }); }
  }
}
const inOrder = (S) => [...S.ppl].sort((a, b) => a.at - b.at);
const pass = (S, l) => { S.laws.push(l); S.offer = []; };
const lawsOf = (S, w) => S.laws.filter((l) => l.w === w);
const strikes = (S, w) => Math.max(1, Math.min(KEEP, S.age[w]));
/** Redraw one word. Its stored years strike people it has never reached before. Returns who is struck. */
function redraw(S, w, r) {
  const k = strikes(S, w), old = S.reg[w], hit = S.ppl.filter((p) => r.includes(p.at) && !old.includes(p.at) && !S.met[w].includes(p.id)).map((p) => p.id);
  S.reg = S.reg.map((x, i) => (i === w ? [...r] : x.filter((c) => !r.includes(c)))); S.age[w] = 0; return { w, k, hit };
}
/** All laws, oldest first, people in reading order. log gets one entry per law and person. */
function fire(S, strike, log) {
  S.laws.forEach((l, li) => { for (const p of inOrder(S).filter((q) => S.reg[l.w].includes(q.at))) {
    const k = strike && strike.w === l.w && strike.hit.includes(p.id) ? strike.k : 1, was = log && S.ppl.map((q) => [q.c, q.t]), g = S.gold;
    for (let z = 0; z < k; z++) LAWS[l.i].f(S, p);
    if (log) log.push({ li, p: p.id, k, gold: S.gold - g, ch: S.ppl.map((q, j) => [q.id, q.c - was[j][0]]).filter((x) => x[1]), trade: S.ppl.filter((q, j) => q.t !== was[j][1]).map((q) => [q.id, q.t]) });
  } });
  for (let w = 0; w < 4; w++) for (const p of S.ppl) if (S.reg[w].includes(p.at) && !S.met[w].includes(p.id)) S.met[w].push(p.id);
}
/** End the year: move is {w, r} or null. */
function endYear(S, move, log) {
  const had = S.gold; fire(S, move && move.r.length ? redraw(S, move.w, move.r) : null, log);
  const due = S.bill[S.year - 1], ok = S.gold >= due, res = { year: S.year, had: S.gold, came: S.gold - had, due, ok }; S.gold -= due;
  if (!ok) { S.gold = 0; if (S.spare && S.year < YEARS) S.spare--; else S.over = 'lost'; }
  S.hist.push(res); for (let w = 0; w < 4; w++) S.age[w] = S.reg[w].length ? S.age[w] + 1 : 0;
  if (!S.over && S.year === YEARS) S.over = 'won'; if (!S.over) { S.year++; begin(S); } return res;
}
// ---- Bills: a fixed shape, sized to what a simple regent would raise in this very village.
const SHAPE = [0.2, 0.3, 0.42, 0.55, 0.69, 0.84, 1, 1.17, 1.36, 1.57, 1.8, 2.05];
const patch = (S, at, n = INK) => { const r = [at]; let g = 0; while (r.length < n && g++ < 60) { const o = SIDE[r[ri(S, r.length)]].filter((x) => !r.includes(x)); if (o.length) r.push(o[ri(S, o.length)]); } return r; };
const wealth = (S) => S.ppl.reduce((a, p) => a + p.c, 0);
function tryMoves(S, rng, n, h) { const live = [0, 1, 2, 3].filter((w) => lawsOf(S, w).length), offs = S.offer.length ? S.offer : [null]; let b = null; for (let i = 0; i < n; i++) { const law = offs[ri(rng, offs.length)], ws = law && !live.includes(law.w) ? [...live, law.w] : live, m = rnd(rng) < 0.06 ? null : { w: ws[ri(rng, ws.length)], r: patch(rng, rnd(rng) < 0.5 ? ri(rng, NN) : S.ppl[ri(rng, S.ppl.length)].at) }; const T = copy(S); if (law) pass(T, law); fire(T, m && redraw(T, m.w, m.r)); const v = T.gold + h * wealth(T); if (!b || v > b.v) b = { law, m, v }; } return b; }
function bills(S) { const inc = [], rng = { seed: S.seed * 31 + 7 }; for (let z = 0; z < 25; z++) { const T = copy(S); T.bill = Array(YEARS).fill(0); begin(T); while (!T.over) { const b = tryMoves(T, rng, 14, 0.4); if (b.law) pass(T, b.law); endYear(T, b.m); } inc.push(T.gold + 0.3 * wealth(T)); } inc.sort((a, b) => a - b); return SHAPE.map((x) => Math.max(3, Math.round((x * inc[12] * S.hard) / YEARS))); }
if (typeof module !== 'undefined') module.exports = { N, NN, YEARS, INK, KEEP, WORDS, SIDE, NEAR, TRADES, LAWS, EVENTS, beside, create, begin, pass, lawsOf, strikes, redraw, fire, endYear, copy, tryMoves, patch, wealth, ri, rnd, bills };
