// Balance. node decree/bot.cjs casual|greedy|valued|plan RUNS RUNNUMBER HARD
const G = require('./rules.js'), [, , pol, runs, run = 1, hard = 1] = process.argv, t0 = Date.now(), end = {}, inc = []; let w = 0, n = 0; const left = [];
const step = (T, b) => { if (b.law) G.pass(T, b.law); return G.endYear(T, b.m); };
for (let s = 1; s <= +runs && Date.now() - t0 < 70000; s++) { const S = G.create(s * 101, +run, +hard), rng = { seed: s * 7 + 1 }, from = {}; n++;
  while (!S.over) { let b; if (pol !== 'plan') b = G.tryMoves(S, rng, { casual: 6, greedy: 120, valued: 120 }[pol], pol === 'greedy' ? 0 : 0.4);
    else { const top = []; for (let i = 0; i < 9; i++) top.push(G.tryMoves(S, rng, 18, [0, 0.4, 0.8][i % 3])); for (const x of top) { x.s = 0; for (let z = 0; z < 3; z++) { const T = G.copy(S); step(T, x); for (let d = 0; d < 3 && !T.over; d++) step(T, G.tryMoves(T, rng, 6, 0.4)); x.s += (T.over === 'lost' ? -4 : 0) + T.spare + Math.min(4, (T.gold + 0.4 * G.wealth(T)) / S.bill[Math.min(11, T.year - 1)]); } if (!b || x.s > b.s) b = x; } }
    if (b.law) G.pass(S, b.law); const log = []; G.endYear(S, b.m, log); for (const e of log) if (e.gold) from[e.p] = (from[e.p] || 0) + e.gold; }
  if (S.over === 'won') { w++; left.push(S.gold / S.bill[11]); } else end[S.year] = (end[S.year] || 0) + 1; const v = Object.values(from).sort((a, b) => b - a), t = v.reduce((a, b) => a + b, 0); if (t) inc.push(v.slice(0, 6).reduce((a, b) => a + b, 0) / t); }
inc.sort((a, b) => a - b); left.sort((a, b) => a - b); console.log(`run ${run} hard ${hard} ${pol}: won ${w}/${n} (${Math.round(100 * w / n)}%) lost ${JSON.stringify(end)} leftover ${(left[left.length >> 1] || 0).toFixed(1)} bills | six biggest payers bring ${Math.round(100 * inc[inc.length >> 1])}% ${Date.now() - t0}ms`);
