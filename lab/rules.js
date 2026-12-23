// The rules of both prototypes, with no DOM. Used by the page and by gen.cjs.
// ---- The Warden: 7x7, 0 land, 1 wall, 2 water. State {p, q}: where you are, his stones oldest first.
const N = 7, STONES = 3, THIRD = 3, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const nb = (c, d) => { const x = (c % N) + DIRS[d][0], y = Math.floor(c / N) + DIRS[d][1]; return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
const ground = (L, q) => { const m = L.b.slice(); for (const c of q) m[c] = L.b[c] === 2 ? 0 : 1; return m; };
/** Shortest way from p to e, first direction first. dry: water blocks (the truth). Otherwise it doesn't (his belief). */
function way(m, p, e, dry) {
  const D = new Array(49).fill(-1), Q = [e]; D[e] = 0;
  for (let i = 0; i < Q.length; i++) for (let d = 0; d < 4; d++) { const c = nb(Q[i], d); if (c >= 0 && m[c] !== 1 && !(dry && m[c] === 2) && D[c] < 0) { D[c] = D[Q[i]] + 1; Q.push(c); } }
  if (D[p] < 0) return null;
  const o = [];
  while (p !== e) { for (let d = 0; d < 4; d++) { const c = nb(p, d); if (c >= 0 && D[c] >= 0 && D[c] === D[p] - 1) { p = c; break; } } o.push(p); }
  return o;
}
/** One step. null: you can't. sunk: he would lift the stone you'd be standing on. */
function step(L, s, d) {
  const m = ground(L, s.q), c = nb(s.p, d);
  if (c < 0 || m[c] || (L.t !== L.e && c === L.t)) return null;
  if (c === L.e) return { p: c, q: s.q, w: true };
  const l = way(m, c, L.t);
  if (!l || l.length < THIRD || (l[THIRD - 1] === L.t && L.t === L.e)) return { p: c, q: s.q, line: l };
  const t = l[THIRD - 1];
  let q = [...s.q.filter((x) => x !== t), t], up = -1;
  if (q.length > STONES) { up = q[0]; q = q.slice(1); }
  const n = { p: c, q, line: l, drop: t, up };
  if (up === c) n.sunk = true;
  return n;
}
const keyOf = (s) => s.p + ':' + s.q.join();
/** Every position you can reach, and from which of them you can still get out. */
function explore(L, cap = 60000) {
  const s0 = { p: L.p, q: [] }, S = [s0], id = new Map([[keyOf(s0), 0]]), dep = [0], par = [null], back = [[]], live = new Set(); let end = -1;
  for (let i = 0; i < S.length && S.length < cap; i++) {
    if (S[i].w) { live.add(i); if (end < 0) end = i; continue; }
    for (let d = 0; d < 4; d++) { const t = step(L, S[i], d); if (!t || t.sunk) continue; const k = keyOf(t); let j = id.get(k); if (j === undefined) { j = S.length; id.set(k, j); S.push(t); dep.push(dep[i] + 1); par.push([i, d]); back.push([]); } back[j].push(i); }
  }
  const Q = [...live]; while (Q.length) for (const j of back[Q.pop()]) if (!live.has(j)) { live.add(j); Q.push(j); }
  const moves = []; for (let z = end; z > 0; z = par[z][0]) moves.unshift(par[z][1]);
  return { par: end < 0 ? -1 : dep[end], moves, size: S.length, share: live.size / S.length, alive: (s) => { const i = id.get(keyOf(s)); return i !== undefined && live.has(i); } };
}
/** The last steps, once nothing he does can stop you (three squares or fewer). */
function bolt(L, s) {
  const l = way(ground(L, s.q), s.p, L.e, true); if (!l || l.length > 3) return null;
  let t = s; const o = [];
  for (const c of l) { const d = [0, 1, 2, 3].find((k) => nb(t.p, k) === c); t = step(L, t, d); if (!t || t.sunk) return null; o.push(d); }
  return t.w ? o : null;
}

// ---- Margin: words in fixed-width type with a star among them.
/** Where everything lands at this width: [index or -1 for the star, row, start, end]. */
function wrap(B, mask, W) {
  let r = 0, c = 0; const o = [];
  const put = (i, n) => { if (c && c + 1 + n > W) { r++; c = 0; } const s = c ? c + 1 : 0; o.push([i, r, s, s + n]); c = s + n; };
  B.words.forEach((w, i) => { if (i === B.star) put(-1, 1); if (!((mask >> i) & 1)) put(i, w.length); });
  if (B.star === B.words.length) put(-1, 1);
  return o;
}
function touching(B, mask, W) {
  const o = wrap(B, mask, W), s = o.find((x) => x[0] < 0); let b = 0;
  for (const [i, r, a, z] of o) if (i >= 0 && Math.abs(r - s[1]) === 1 && a <= s[2] && s[2] < z) b |= 1 << i;
  return b;
}
const goldOf = (B) => B.gold.reduce((a, i) => a | (1 << i), 0);
function burns(B, mask) {
  const g = goldOf(B), S = new Map();
  for (let W = B.min; W <= B.max; W++) { const b = touching(B, mask, W); if (b && !(b & g) && !S.has(b)) S.set(b, W); }
  return [...S].map(([b, W]) => ({ mask: mask | b, W }));
}
/** From here: fewest burns to finish (-1: impossible), and every word some future burn can reach. */
function outlook(B, mask) {
  const goal = ((1 << B.words.length) - 1) & ~goldOf(B), dep = new Map([[mask, 0]]), Q = [mask]; let can = mask;
  for (let i = 0; i < Q.length; i++) for (const n of burns(B, Q[i])) { can |= n.mask; if (!dep.has(n.mask)) { dep.set(n.mask, dep.get(Q[i]) + 1); Q.push(n.mask); } }
  return { par: dep.has(goal) ? dep.get(goal) : -1, stuck: goal & ~can, size: dep.size };
}
if (typeof module !== 'undefined') module.exports = { N, nb, ground, way, step, keyOf, explore, bolt, wrap, touching, goldOf, burns, outlook };
