// Finds boards. node lab/gen.cjs warden|margin SLOT SECONDS SEED
const G = require('./rules.js');
const [, , what, slot, secs, seed] = process.argv;
let sd = +seed * 7919; const R = () => { sd = (sd + 0x6d2b79f5) | 0; let t = Math.imul(sd ^ (sd >>> 15), sd | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const until = Date.now() + secs * 1000;
if (what === 'warden') {
  const h = (L, s) => { const m = G.ground(L, s.q); let l = G.way(m, s.p, L.e, true); if (l) return l.length; l = G.way(m, s.p, L.e); return l ? l.length + 3 * l.filter((c) => m[c] === 2).length : 60; };
  const nexts = (L, s) => [0, 1, 2, 3].map((d) => G.step(L, s, d)).filter((t) => t && !t.sunk);
  const val = (L, s, d) => { if (s.w) return -1000 - d; if (!d) return h(L, s); return Math.min(1e6, ...nexts(L, s).map((t) => val(L, t, d - 1))); };
  const play = (L, d, T) => { let s = { p: L.p, q: [] }; for (let i = 0; i < T; i++) { let b = 1e9, c = []; for (const t of nexts(L, s)) { const v = val(L, t, d); if (v < b) { b = v; c = [t]; } else if (v === b) c.push(t); } if (!c.length) return 0; s = c[Math.floor(R() * c.length)]; if (s.w) return 1; } return 0; };
  const stroll = (L, s, T) => { const v = {}; for (let i = 0; i < T; i++) { let b = 1e9, B; for (const t of nexts(L, s)) { if (t.w) return true; const x = h(L, t) + 4 * (v[G.keyOf(t)] || 0); if (x < b) { b = x; B = t; } } if (!B) return false; v[G.keyOf(B)] = (v[G.keyOf(B)] || 0) + 1; s = B; } return false; };
  const theft = (L, par) => { let fr = [[{ p: L.p, q: [] }, '']]; const seen = new Set(); for (let d = 1; d <= par; d++) { const nx = []; for (const [s, w] of fr) for (const t of nexts(L, s)) { const W = new Set(w ? w.split(',').map(Number) : []); if (W.has(t.p)) continue; if (t.w) return false; for (const x of t.q) if (L.b[x] !== 2) W.add(x); const k = [...W].sort((a, b) => a - b).join(), y = G.keyOf(t) + '|' + k; if (seen.has(y)) continue; seen.add(y); if (seen.size > 80000) return false; nx.push([t, k]); } fr = nx; } return true; };
  const want = { 1: { water: 0, walls: 5, par: [5, 8] }, 2: { water: 1, walls: 4, par: [6, 8] }, 3: { water: 1, walls: 6, par: [8, 9] }, 4: { water: 1, walls: 8, par: [10, 12] }, 5: { water: 1, walls: 9, par: [9, 12], door: 1 }, 6: { water: 1, walls: 12, par: [14, 17], door: 1 } }[slot];
  const out = []; let n = 0;
  while (Date.now() < until) {
    const b = new Array(49).fill(0), y = 2 + Math.floor(R() * 2), e = Math.floor(R() * 7), p = 42 + Math.floor(R() * 7);
    for (let i = 0; i < want.walls; i++) b[Math.floor(R() * 49)] = 1;
    if (want.water) for (let x = 0; x < 7; x++) b[y * 7 + x] = 2;
    let t = e; if (want.door) do t = Math.floor(R() * 49); while (Math.abs((t % 7) - e) + Math.floor(t / 7) < 2 || t === p || t >= y * 7);
    b[e] = b[p] = b[t] = 0; const L = { b, p, e, t }; if (!G.way(b, p, t)) continue; n++;
    const x = G.explore(L, 30000); if (x.par < want.par[0] || x.par > want.par[1] || x.size >= 30000) continue;
    const rate = (d) => { let w = 0; for (let i = 0; i < 6; i++) w += play(L, d, x.par + 4); return w / 6; };
    const g = rate(0), l2 = rate(1); let score;
    let s = { p, q: [] }, cut = x.par, sank = 0; for (let i = 0; i < x.par; i++) { if (stroll(L, s, x.par - i + 1)) { cut = i; break; } s = G.step(L, s, x.moves[i]); } const auto = 1 - cut / x.par;
    if (slot === '1') { if (l2 < 0.5 || g > 0.7) continue; score = x.share; }
    if (slot === '2') { if (x.share < 0.7 || l2 < 0.3 || l2 > 0.95) continue; score = x.share + l2 / 2; }
    if (slot === '3') { if (g > 0.2 || x.share < 0.6 || l2 > 0.6) continue; score = x.share - auto; }
    if (slot > '3') { if (g || l2 || rate(2) || x.share < 0.6 || stroll(L, { p, q: [] }, x.par * 2) || !theft(L, x.par)) continue; if (slot === '6' && rate(4) > 0) continue; score = -auto + x.share / 4; }
    out.push({ score, L, par: x.par, share: +x.share.toFixed(2), auto: +auto.toFixed(2), greedy: g, look2: l2, moves: x.moves.join('') });
  }
  out.sort((a, b) => b.score - a.score); console.log(`# warden ${slot}: ${n} maps, ${out.length} fit`);
  for (const o of out.slice(0, 3)) { console.log(`par ${o.par} winnable ${o.share} autopilot ${o.auto} greedy ${o.greedy.toFixed(2)} look2 ${o.look2.toFixed(2)} moves ${o.moves}`); const c = o.L.b.map((v, i) => (i === o.L.p ? '@' : i === o.L.e ? 'E' : i === o.L.t ? '?' : '.#~'[v])); console.log("'" + Array.from({ length: 7 }, (_, r) => c.slice(r * 7, r * 7 + 7).join('')).join('/') + "'"); }
} else {
  // * marks gold; a/b are alternatives
  const T = {
    1: '*i feel fine/well/good and i *miss nothing/little about *you',
    2: '*we never *sold *the *house and/as/because/since we loved/adored it so/too/very much/dearly',
    3: '*i did not touch/hurt/harm/see him and i can/could not say/think/imagine/guess who *wanted *him *dead',
    4: '*i will/shall/could *never forget how much/deeply/dearly/truly i *loved *you or/and the day/hour/night/morning that/when you left me/us',
    5: 'please do not worry/cry *the *doctor *says *i *have *no pain/fever and/but plenty/lots of *time *left to spend/share with you',
  }[slot].split(' ');
  const [lo, hi] = { 1: [0.3, 0.9], 2: [0.12, 0.6], 3: [0, 1], 4: [0.02, 0.15], 5: [0.002, 0.1] }[slot]; const out = []; let n = 0, ok = 0;
  while (Date.now() < until) {
    const words = [], gold = []; T.forEach((t, i) => { const a = t.split('/'); let w = a[Math.floor(R() * a.length)]; if (w[0] === '*') { gold.push(i); w = w.slice(1); } words.push(w); });
    const min = Math.max(9, ...words.map((w) => w.length)) + Math.floor(R() * 2), B = { words, gold, star: Math.floor(R() * (words.length + 1)), min, max: 20 + Math.floor(R() * 7) }; n++;
    const x = G.outlook(B, 0); if (x.par < 3) continue; ok++;
    const goal = ((1 << words.length) - 1) & ~G.goldOf(B); let w = 0, opts = 0, turns = 0; for (let z = 0; z < 60; z++) { let m = 0; for (;;) { if (m === goal) { w++; break; } const o = G.burns(B, m); if (!o.length) break; opts += o.length; turns++; m = o[Math.floor(R() * o.length)].mask; } }
    w /= 60; if (w < lo || w > hi) continue; out.push({ B, par: x.par, rnd: w, opts: opts / turns, first: G.burns(B, 0).length });
  }
  const f = (o) => o.opts + Math.min(o.first, 5) / 3; out.sort((a, b) => f(b) - f(a)); console.log(`# margin ${slot}: ${n} boards, ${ok} solvable, ${out.length} fit`);
  for (const o of out.slice(0, 4)) console.log(`par ${o.par} random ${o.rnd.toFixed(2)} choices ${o.opts.toFixed(1)} first ${o.first} ${JSON.stringify({ ...o.B, words: o.B.words.join(' ') })}`);
}
