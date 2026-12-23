// Balance: node roads/bot.cjs RUNS KIND(random|new|greedy) [free]. free ignores targets, to see what is reachable.
const G = require('./rules.js'); const [, , runs, kind, free] = process.argv; let sd = 7; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
if (free) G.TARGET.fill(0);
const walk = (S) => { const l = []; let c = Math.floor(R() * 36); for (let k = 0; k < S.ink; k++) { if (!G.canStep(S, l, c)) break; l.push(c); const o = G.around(c).filter((x) => G.canStep(S, l, x)); if (!o.length) break; c = o[Math.floor(R() * o.length)]; } return l; };
const score = (S) => { const T = G.copy(S); return G.run(T).total; };
const end = {}, tot = [], used = {}, finds = {}; let wins = 0; const t0 = Date.now();
for (let r = 0; r < runs; r++) {
  const S = G.create(r + 1, +(process.env.KNOWN || 14));
  let dump = +process.env.DUMP;
  while (!S.over && S.round <= G.ROUNDS) {
    if (S.round === dump) { require('fs').writeFileSync(process.env.OUT, JSON.stringify(S)); dump = 0; }
    while (S.picks > 0) {
      let b = null; const cs = kind === 'greedy' ? [...Array(36).keys()] : Array.from({ length: kind === 'new' ? 4 : 1 }, () => Math.floor(R() * 36));
      for (const k of kind === 'random' ? [S.offer[Math.floor(R() * S.offer.length)]] : S.offer) for (const c of k === 'ink' ? [0] : cs) { const T = G.copy(S); if (k === 'ink') T.ink += 2; else T.parts[c] = { k, n: 0 }; const v = (S.lines.length ? score(T) : 0) + (k === 'ink' ? G.target(S.round) * 0.25 : 0) + R(); if (!b || v > b.v) b = { v, k, c }; }
      used[b.k] = (used[b.k] || 0) + 1; G.place(S, b.k, b.c);
    }
    while (S.draws > 0) { let b = null; for (let i = 0; i < { random: 1, new: 6, greedy: 90 }[kind]; i++) { const l = walk(S); if (l.length < 2) continue; const T = G.copy(S); T.lines.push(l); const v = G.run(T).total; if (!b || v > b.v) b = { v, l }; } if (b) G.draw(S, b.l); else S.draws--; }
    (tot[S.round] ||= []).push(G.run(S).total); G.settle(S).found.forEach((f) => (finds[f.find] = (finds[f.find] || 0) + 1));
  }
  if (S.over) end[S.round] = (end[S.round] || 0) + 1; else wins++;
}
const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
console.log(`${kind}${free ? ' free' : ''}: won ${wins}/${runs}, died in round ${JSON.stringify(end)} ${Date.now() - t0}ms\n  totals p20/p50/p80: ${tot.slice(1).map((a, i) => `r${i + 1} ${q(a, 0.2)}/${q(a, 0.5)}/${q(a, 0.8)}`).join('  ')}\n  finds ${JSON.stringify(finds)} parts ${JSON.stringify(used)}`);
