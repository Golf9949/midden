// Desire Lines: every rule and number, with no DOM. State is plain JSON.
const N = 6, CAP = 3, ROUNDS = 12;
const TARGET = [0, 5, 12, 27, 42, 90, 160, 280, 380, 650, 1000, 1500, 1800];
// Parts you know from the start; two more join after every run.
const ORDER = ['spring', 'lens', 'market', 'bend', 'whet', 'candle', 'mile', 'hermit', 'bell', 'hive', 'relay', 'drum', 'chest', 'inn'];
const adj = (a, b) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1;
const around = (c) => [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1].filter((x) => x >= 0 && x < N * N);
const turns = (l, i) => i > 0 && i < l.length - 1 && l[i] - l[i - 1] !== l[i + 1] - l[i];
/** f(number, x) gives the new number. x: S state, c tile, l line, i step, p this part, bank(n) pays out now. */
const PARTS = {
  spring: { name: 'Spring', text: '+4', f: (v) => v + 4 },
  lens: { name: 'Lens', text: '×1.5', f: (v) => v * 1.5 },
  market: { name: 'Market', text: '+3 for every line that crosses here', f: (v, x) => v + 3 * x.S.lines.filter((l) => l.includes(x.c)).length },
  whet: { name: 'Whetstone', text: '+1, and 1 more each time anyone passes', f: (v, x) => v + ++x.p.n },
  bend: { name: 'Bend', text: '×2 if the line turns here', f: (v, x) => (turns(x.l, x.i) ? v * 2 : v) },
  mile: { name: 'Milestone', text: '+2 for every step walked so far', f: (v, x) => v + 2 * x.i },
  bell: { name: 'Bell', text: 'Sets off the last part again', f: (v, x) => (x.last ? x.again(v) : v) },
  chest: { name: 'Chest', text: 'Pays out a third of the number, and you keep it', f: (v, x) => { x.bank(v / 3); return v; } },
  relay: { name: 'Relay', text: 'Leaves a third of the number for the next runner here', f: (v, x) => { v += x.p.held || 0; x.p.held = v / 3; return v; } },
  candle: { name: 'Candle', text: '×3, burns out after 6 passes', f: (v, x) => { if (x.p.n >= 6) return v; x.p.n++; return v * 3; } },
  hermit: { name: 'Hermit', text: '×2.5 if no parts are next to it', f: (v, x) => (around(x.c).some((a) => x.S.parts[a]) ? v : v * 2.5) },
  hive: { name: 'Hive', text: '+4 for every part next to it', f: (v, x) => v + 4 * around(x.c).filter((a) => x.S.parts[a]).length },
  drum: { name: 'Drum', text: 'Every third passer gets ×4', f: (v, x) => (++x.p.n % 3 ? v : v * 4) },
  inn: { name: 'Inn', text: 'Adds the round number, twice', f: (v, x) => v + 2 * x.S.round },
};
const FINDS = {
  twins: { name: 'A second pair of boots', text: 'You draw two lines every round.' },
  drift: { name: 'A snow plough', text: 'Five lines fit on a tile instead of three.' },
  bones: { name: 'An older road', text: 'Bare tiles now give as much as the lines that cross them.' },
  lantern: { name: 'A lantern', text: 'Every runner starts with the round number.' },
  crown: { name: 'A crown', text: 'The best runner each round pays double.' },
  spade: { name: 'A spade', text: 'Every choice offers four parts, and you take two.' },
};
const STORMS = {
  drift: { name: 'Snowdrift', text: (a) => `Row ${a + 1} gives nothing this round.` },
  strike: { name: 'Sore feet', text: () => 'Your best runner stays home this round.' },
  wind: { name: 'Headwind', text: () => 'Every runner starts at −6.' },
};
function rnd(S) { S.seed = (S.seed + 0x6d2b79f5) | 0; let t = Math.imul(S.seed ^ (S.seed >>> 15), S.seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const take = (S, a) => a.splice(Math.floor(rnd(S) * a.length), 1)[0];
const cap = (S) => (S.finds.includes('drift') ? 5 : CAP);
const load = (S, c) => S.lines.filter((l) => l.includes(c)).length;
function create(seed, known = ORDER.length) {
  const S = { v: 1, seed, known, spare: 1, round: 1, ink: 6, parts: {}, lines: [], passes: new Array(N * N).fill(0), buried: {}, finds: [], best: -1, picks: 1, offer: [], draws: 1, last: [], storms: {}, total: 0, all: 0, over: false };
  const cells = [...Array(N * N).keys()], f = Object.keys(FINDS);
  for (const need of [5, 9, 13]) S.buried[take(S, cells)] = { find: take(S, f), need };
  for (const r of [4, 8, 12]) S.storms[r] = { k: ['drift', 'strike', 'wind'][Math.floor(rnd(S) * 3)], a: 1 + Math.floor(rnd(S) * (N - 2)) };
  offer(S); return S;
}
function offer(S) {
  const pool = ORDER.slice(0, S.known); S.offer = [];
  const n = S.finds.includes('spade') ? 4 : 3; while (S.offer.length < n) S.offer.push(take(S, pool));
  if (S.round > 1 && S.round % 3 === 0) S.offer[n - 1] = 'ink';
}
const canStep = (S, line, c) => load(S, c) < cap(S) && !line.includes(c) && (!line.length || adj(line[line.length - 1], c));
/** Everyone runs, oldest first. Changes S; call it on a copy to look ahead. */
function run(S) {
  const storm = S.storms[S.round], ev = [], pay = S.lines.map(() => 0); for (const p of Object.values(S.parts)) delete p.held;
  S.lines.forEach((l, li) => {
    if (storm?.k === 'strike' && li === S.best) return;
    let v = (S.finds.includes('lantern') ? S.round : 0) - (storm?.k === 'wind' ? 6 : 0), last = null;
    l.forEach((c, i) => {
      S.passes[c]++; let bank = 0; const before = v;
      if (!(storm?.k === 'drift' && Math.floor(c / N) === storm.a)) {
        const p = S.parts[c]; v += !p && S.finds.includes('bones') ? load(S, c) : 1;
        if (p) {
          const x = { S, c, l, i, p, last, bank: (n) => { bank += Math.max(0, n); } };
          x.again = (n) => PARTS[last.k].f(n, { ...x, c: last.c, i: last.i, p: S.parts[last.c], last: null });
          v = PARTS[p.k].f(v, x); if (p.k !== 'bell') last = { k: p.k, c, i };
        }
      }
      pay[li] += bank; ev.push({ li, i, c, v, up: v - before, bank });
    });
    pay[li] += Math.max(0, v);
  });
  let top = -1; pay.forEach((x, i) => { if (x > 0 && (top < 0 || x > pay[top])) top = i; });
  if (top >= 0 && S.finds.includes('crown')) pay[top] *= 2;
  S.best = top; S.last = pay.map(Math.round); S.total = S.last.reduce((a, b) => a + b, 0); return { ev, pay: S.last, total: S.total };
}
/** After a run: what surfaced, and whether you made it. */
function settle(S) {
  const found = []; for (const [c, b] of Object.entries(S.buried)) if (S.passes[c] >= b.need) { found.push({ c: +c, find: b.find }); S.finds.push(b.find); delete S.buried[c]; }
  S.all += S.total; const need = target(S.round), ok = S.total >= need;
  if (!ok && !S.spare) { S.over = true; return { ok, found }; }
  if (!ok) S.spare--;
  const twice = S.total >= need * 2; S.round++; S.picks = 1 + (twice ? 1 : 0) + (S.finds.includes('spade') ? 1 : 0); S.draws = S.finds.includes('twins') ? 2 : 1; offer(S);
  return { ok, found, twice };
}
const target = (r) => (r <= ROUNDS ? TARGET[r] : Math.round(TARGET[ROUNDS] * 1.8 ** (r - ROUNDS)));
/** Take a part. Parts can go on any tile, over old parts too. */
function place(S, k, c) { if (k === 'ink') S.ink += 2; else S.parts[c] = { k, n: 0 }; S.picks--; if (S.finds.includes('spade') && S.picks) S.offer.splice(S.offer.indexOf(k), 1); else offer(S); }
function draw(S, line) { S.lines.push(line); S.draws--; }
const copy = (S) => JSON.parse(JSON.stringify(S));
if (typeof module !== 'undefined') module.exports = { ORDER, N, ROUNDS, TARGET, PARTS, FINDS, STORMS, adj, around, create, offer, canStep, run, settle, target, place, draw, copy, load, cap };
