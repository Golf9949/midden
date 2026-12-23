{
const $ = (i) => document.getElementById(i), cv = $('map'), g = cv.getContext('2d'), COL = ['#d92338', '#1f6fe0', '#8a2fc0', '#0b8a63'], PALE = ['#f9c9cd', '#c4dcfb', '#e2caf3', '#bfe8d8'], INKC = '#1c1733';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, KEY = 'by-definition-1', q = new URLSearchParams(location.search);
let mem = { runs: 0, wins: 0, best: 0, S: null }; try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY))); } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...mem, S })); } catch {} };
const fresh = () => create(Number(q.get('seed')) || Date.now() % 1e9, mem.runs + 1, Math.min(1.4, 0.9 + 0.1 * mem.wins));
let S = mem.S && !mem.S.over ? mem.S : fresh(), sel = 0, draft = null, who = null, u = 50, busy = false, fast = false, fx = null, drawing = false, tip = '';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const said = (l) => `Every ${WORDS[l.w]} ${LAWS[l.i].text}.`;
const lawEl = (l) => { const e = el('span'); e.append('Every ', Object.assign(el('b', '', WORDS[l.w]), { style: `color:${COL[l.w]}` }), ` ${LAWS[l.i].text}.`); return e; };
let ac; const wake = () => { try { ac ||= new AudioContext(); ac.resume(); } catch {} };
function beep(f, v = 0.05, d = 0.13, type = 'triangle') { if (!ac || ac.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d); }

// ---- What this year's laws will do if you let go now. Nothing beyond this year.
const move = () => (draft && draft.length ? { w: sel, r: draft } : null);
let seen = null, seenKey = '';
function ahead() {
  const key = [S.year, S.laws.length, sel, draft && draft.join()].join('|'); if (key === seenKey) return seen; seenKey = key;
  const T = copy(S), log = [], m = move(), st = m && redraw(T, m.w, m.r); fire(T, st, log); const out = {}, inn = {}, by = {}, law = {}, was = {};
  for (const e of log) { let any = e.gold || e.trade.length; for (const [id, d] of e.ch) { any = 1; if (d < 0) out[id] = (out[id] || 0) + d; else inn[id] = (inn[id] || 0) + d; } by[S.laws[e.li].w] = (by[S.laws[e.li].w] || 0) + e.gold; law[e.li] = (law[e.li] || 0) + (any ? 1 : 0); }
  for (const p of S.ppl) was[p.id] = T.ppl.find((x) => x.id === p.id).t; return (seen = { out, inn, by, law, trade: was, reg: T.reg, st });
}

// ---- People
function man(x, y, r, t, a = 1) {
  g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(r, r); g.lineJoin = g.lineCap = 'round'; const f = (c, p) => { g.fillStyle = c; g.fill(new Path2D(p)); }, ln = (c, w, p) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(p)); };
  const coat = { smith: '#5a6072', baker: '#f3f0ea', beggar: '#9b6b3d', miser: '#2d6b4a', hermit: '#8d8fa8', bishop: '#b5179e', farmer: '#e07a1f' }[t];
  f('#1c173326', 'M-.7.86A.72.15 0 0 0 .74.86.72.15 0 0 0-.7.86Z'); f(coat, 'M-.56.88C-.6.2-.34-.12 0-.12S.6.2.56.88Z'); ln(INKC, 0.07, 'M-.56.88C-.6.2-.34-.12 0-.12S.6.2.56.88Z');
  g.fillStyle = '#d99a6c'; g.beginPath(); g.arc(0, -0.34, 0.31, 0, 7); g.fill(); ln(INKC, 0.07, 'M-.31-.34A.31.31 0 1 0 .31-.34A.31.31 0 1 0-.31-.34');
  f(INKC, 'M-.14-.34h.07v.09h-.07ZM.08-.34h.07v.09h-.07Z');
  if (t === 'smith') { f('#2b2e3b', 'M-.3.2H.3L.36.86H-.36Z'); ln('#7a4b25', 0.11, 'M.62.62V-.1'); f('#c4cad6', 'M.4-.34H.88V-.06H.4Z'); ln(INKC, 0.05, 'M.4-.34H.88V-.06H.4Z'); }
  if (t === 'baker') { f('#fff', 'M-.34-.5C-.62-.66-.44-1-.2-.92-.1-1.1.16-1.1.22-.92.5-1 .6-.66.34-.5Z'); ln(INKC, 0.06, 'M-.34-.5C-.62-.66-.44-1-.2-.92-.1-1.1.16-1.1.22-.92.5-1 .6-.66.34-.5Z'); f('#e0a04c', 'M.2.34C.3.1.84.1.86.36.8.5.3.5.2.34Z'); ln(INKC, 0.05, 'M.2.34C.3.1.84.1.86.36.8.5.3.5.2.34Z'); }
  if (t === 'beggar') { f('#6f4722', 'M-.42-.22C-.5-.8 0-.96.06-.78.4-.76.48-.5.42-.22L.24-.5H-.24Z'); f('#c8cbd6', 'M.18.36H.8C.76.66.24.66.18.36Z'); ln(INKC, 0.05, 'M.18.36H.8C.76.66.24.66.18.36Z'); }
  if (t === 'miser') { f(INKC, 'M-.46-.56H.46V-.46H-.46ZM-.27-1.04H.27V-.54H-.27Z'); f('#ffcb2e', 'M-.27-.68H.27V-.58H-.27Z'); f('#c99a16', 'M.24.36C.3.24.36.2.42.16L.36.04H.68L.62.16C.86.3.92.66.52.68.16.68.16.5.24.36Z'); ln(INKC, 0.05, 'M.24.36C.3.24.36.2.42.16L.36.04H.68L.62.16C.86.3.92.66.52.68.16.68.16.5.24.36Z'); }
  if (t === 'hermit') { f('#f4f4f8', 'M-.3-.26C-.3.4-.06.5 0 .54.06.5.3.4.3-.26.12-.12-.12-.12-.3-.26Z'); f('#f4f4f8', 'M-.32-.42C-.3-.74.3-.74.32-.42.1-.54-.1-.54-.32-.42Z'); ln('#7a4b25', 0.1, 'M.66.86V-.4C.66-.62.42-.6.44-.42'); }
  if (t === 'bishop') { f('#fff', 'M-.3-.52C-.34-.8-.1-1.06 0-1.14.1-1.06.34-.8.3-.52Z'); ln(INKC, 0.06, 'M-.3-.52C-.34-.8-.1-1.06 0-1.14.1-1.06.34-.8.3-.52Z'); ln('#ffcb2e', 0.09, 'M0-1V-.58M-.14-.8H.14'); ln('#ffcb2e', 0.12, 'M0 .02V.8'); }
  if (t === 'farmer') { f('#f3d36b', 'M-.6-.5C-.3-.62.3-.62.6-.5.3-.38-.3-.38-.6-.5ZM-.24-.54C-.2-.92.2-.92.24-.54Z'); ln(INKC, 0.05, 'M-.6-.5C-.3-.62.3-.62.6-.5'); ln('#7a4b25', 0.09, 'M.66.86V-.2'); ln('#8b93a6', 0.07, 'M.5-.5V-.24H.82V-.5M.66-.5V-.2'); }
  g.restore();
}
const mid = (c) => [((c % N) + 0.5) * u, (Math.floor(c / N) + 0.5) * u];
function tag(x, y, t, bg, fg = '#fff', s = 14) { g.font = `800 ${s}px Figtree,sans-serif`; const w = Math.max(s * 1.35, g.measureText(t).width + s * 0.6); x = Math.max(w / 2, Math.min(N * u - w / 2, x)); y = Math.max(s * 0.7, y); g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - s * 0.66, w, s * 1.32, s * 0.66); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 0.5); }
function paint() {
  const A = busy ? null : ahead(), reg = fx ? fx.reg : A ? A.reg : S.reg, at = (c) => reg.findIndex((r) => r.includes(c)); g.clearRect(0, 0, N * u, N * u);
  for (let c = 0; c < NN; c++) { const x = (c % N) * u, y = Math.floor(c / N) * u, w = at(c); g.fillStyle = w < 0 ? ((c % N) + Math.floor(c / N)) % 2 ? '#fffdf5' : '#fff6dc' : PALE[w]; g.fillRect(x, y, u + 0.5, u + 0.5); }
  for (let c = 0; c < NN; c++) { const w = at(c); if (w < 0) continue; const x = (c % N) * u, y = Math.floor(c / N) * u, d = 2.5; g.strokeStyle = COL[w]; g.lineWidth = 5; g.lineCap = 'square'; g.beginPath(); const same = (dx, dy) => { const a = (c % N) + dx, b = Math.floor(c / N) + dy; return a >= 0 && b >= 0 && a < N && b < N && at(b * N + a) === w; };
    if (!same(0, -1)) { g.moveTo(x + d, y + d); g.lineTo(x + u - d, y + d); } if (!same(0, 1)) { g.moveTo(x + d, y + u - d); g.lineTo(x + u - d, y + u - d); } if (!same(-1, 0)) { g.moveTo(x + d, y + d); g.lineTo(x + d, y + u - d); } if (!same(1, 0)) { g.moveTo(x + u - d, y + d); g.lineTo(x + u - d, y + u - d); } g.stroke(); }
  // Where the word was, if you are moving it: it stays visible until you let the year end.
  if (draft && !fx) for (const c of S.reg[sel]) if (!draft.includes(c)) { const [x, y] = mid(c); g.strokeStyle = COL[sel]; g.globalAlpha = 0.6; g.lineWidth = 2; g.setLineDash([4, 5]); g.strokeRect(x - u / 2 + 5, y - u / 2 + 5, u - 10, u - 10); g.setLineDash([]); g.globalAlpha = 1; }
  reg.forEach((r, w) => { if (r.length) { const c = Math.min(...r); g.fillStyle = COL[w]; g.font = `400 ${Math.max(10, u * 0.21)}px 'Alfa Slab One',serif`; g.textAlign = 'left'; g.textBaseline = 'top'; const t = WORDS[w], wide = r.includes(c + 1) && c % N < N - 1; g.fillText(wide ? t : t[0], (c % N) * u + 7, Math.floor(c / N) * u + 7); } });
  const ppl = fx ? fx.ppl : S.ppl;
  for (const p of [...ppl].sort((a, b) => a.at - b.at)) {
    const [x, y] = mid(p.at), lit = fx?.lit?.has(p.id), top = !beside({ ppl }, p).some((o) => o.c > p.c) && p.c > 2;
    if (who === p.id) { g.fillStyle = '#ffcb2e'; g.beginPath(); g.arc(x, y, u * 0.44, 0, 7); g.fill(); }
    man(x - u * 0.04, y - (lit ? u * 0.07 : 0) + u * 0.02, u * 0.34, p.t, fx?.lit && !lit ? 0.45 : 1);
    if (p.c >= 0) tag(x + u * 0.27, y + u * 0.35, String(p.c), top ? '#ffcb2e' : INKC, top ? INKC : '#fff', Math.max(12, u * 0.25));
    if (A) { const o = A.out[p.id], i = A.inn[p.id], s = Math.max(12, u * 0.23); if (o) tag(x - u * 0.24, y - u * 0.36 + (i ? s * 1.35 : 0), '−' + -o, COL[0], '#fff', s); if (i) tag(x - u * 0.24, y - u * 0.36, '+' + i, COL[3], '#fff', s); if (A.trade[p.id] !== p.t) man(x + u * 0.3, y - u * 0.24, u * 0.16, A.trade[p.id]);
      if (A.st && A.st.k > 1 && A.st.hit.includes(p.id)) tag(x + u * 0.28, y - u * 0.36, '×' + A.st.k, INKC, '#ffcb2e', s); }
  }
  if (fx?.pop) for (const f of fx.pop) { const [x, y] = mid(f.at); g.globalAlpha = Math.max(0, 1 - fx.a * 0.7); tag(x, y - u * (0.2 + fx.a * 0.35), f.t, f.c, f.f || '#fff', f.s || Math.max(14, u * 0.3)); g.globalAlpha = 1; }
}
function fit() { const r = $('wrap').getBoundingClientRect(), z = Math.floor(Math.min(r.width - 16, r.height - 2) / N), k = Math.min(3, devicePixelRatio || 1); if (z < 10) return; u = z; cv.style.width = cv.style.height = z * N + 'px'; cv.width = cv.height = z * N * k; g.setTransform(k, 0, 0, k, 0, 0); paint(); }

// ---- Panel
const evText = (y) => { const e = S.almanac[y]; return e ? `Year ${y}: ${EVENTS[e][0].toLowerCase()}. ${EVENTS[e][1][0].toUpperCase() + EVENTS[e][1].slice(1)}.` : `Year ${y}: an ordinary year. The bill is ${S.bill[y - 1]}.${y > 1 && y % 2 ? ' You add a law.' : ''}`; };
function head(gold = S.gold, year = S.year) {
  $('gold').textContent = gold; const b = S.bill; $('due').replaceChildren(el('b', '', `Bill: ${b[year - 1]}`), el('br'), year < YEARS ? `then ${b.slice(year, year + 2).join(', ')}` : 'the last one');
  $('year').replaceChildren(el('b', '', `Year ${year} of ${YEARS}`), el('br'), year === YEARS ? 'must be paid' : S.spare ? 'one miss allowed' : 'no misses left');
  $('alm').replaceChildren(...b.map((_, i) => { const y = i + 1, e = S.almanac[y], x = el('button', `${y < year ? 'past ' : y === year ? 'now ' : ''}${e ? 'ev' : ''}`, e ? { drought: 'No work', holiday: 'No tax', amnesty: 'Wipe' }[e] : y); if (e) x.style.flex = 2.7; x.setAttribute('aria-label', evText(y)); x.onclick = () => { if (busy) return; tip = evText(y); who = null; ui(); }; return x; }));
}
function ui() {
  if (busy) return; head(); const A = ahead(), live = lawsOf(S, sel);
  $('words').replaceChildren(...WORDS.map((w, i) => { const b = el('button', '', w), p = el('div', 'pips'); b.style.setProperty('--c', COL[i]); for (let k = 0; k < KEEP; k++) p.append(el('i', k < S.age[i] ? 'on' : '')); b.append(p); b.disabled = !lawsOf(S, i).length; b.setAttribute('aria-pressed', i === sel); b.setAttribute('aria-label', `${w}, border kept ${S.age[i]} years`); b.onclick = () => { if (sel !== i) { if (draft) tip = 'You can redraw one word a year, so the other goes back.'; draft = null; } sel = i; who = null; if (!draft && !tip) tip = ''; ui(); }; return b; }));
  const t = $('text'); t.replaceChildren(); const line = (x, b) => { const p = el('p'); if (b) p.append(el('b', '', b + ' ')); p.append(x); t.append(p); };
  const P = S.ppl.find((p) => p.id === who);
  if (tip) { line(tip); tip = ''; }
  else if (P) { const w = WORDS.filter((_, i) => A.reg[i].includes(P.at)); line(`${TRADES[P.t][1]}. ${P.c} coins after this year’s work.${w.length ? ` Counts as ${w[0] === 'HEIR' ? 'an' : 'a'} ${w[0]}.` : ''}${beside(S, P).some((q) => q.c > P.c) ? '' : ' Yellow purse: nobody beside them is richer.'}`, TRADES[P.t][0]); }
  else if (!draft && S.almanac[S.year] && S.almanac[S.year] !== 'holiday') line(evText(S.year));
  else if (coach()) line(coach());
  if (!P) { for (const l of live) { const n = S.laws.indexOf(l), d = el('p', 'law' + (A.law[n] ? '' : ' off')); d.append(el('span', 'n', n + 1), lawEl(l)); t.append(d); }
    const k = strikes(S, sel); if (live.length) { const c = A.by[sel] || 0, hold = S.almanac[S.year] === 'holiday'; if (hold) line('Tax holiday: nobody pays the crown this year.'); else if (live.some((l) => LAWS[l.i].kind === 'C')) line(`This year they pay ${c}.`, WORDS[sel] + ':'); if (k > 1) line(`Kept for ${S.age[sel]} years, so people new to this word are hit ${k} times.`); } else line('No law mentions this word yet.'); }
  t.scrollTop = 0; $('undo').disabled = !draft; $('go').disabled = false; paint();
}
// First village only: one thing at a time.
function coach() {
  if (S.run > 1) return S.year === 1 && !draft ? 'A new village with its own laws. Tap each word to read them.' : '';
  if (S.year === 1) return !draft ? 'Laws last forever. You decide who they are about. Drag across up to 8 tiles to say who is a thief.' : '';
  if (S.year === 2 && !draft) return 'Each year you may redraw one word. The others stay where they are. Try the saints.';
  if (S.year === 3 && !draft) return 'Next year nobody pays the crown. You will need something left over.';
  if (S.year === 5 && !draft) return 'A word left alone gets heavier: the dots show how many times it will hit people it has never reached.';
  return '';
}
function offerLaw() {
  const o = $('law'); let pick = null; if (!S.offer.length) { o.hidden = true; return; } o.replaceChildren(el('h2', '', 'Pass a law'), el('p', '', 'It can never be repealed. You can only change who it is about.')); const go = el('button', 'go', 'Pass it'); go.disabled = true;
  S.offer.forEach((l) => { const b = el('button', 'offer'); b.append(lawEl(l)); b.setAttribute('aria-pressed', 'false'); b.onclick = () => { pick = l; o.querySelectorAll('.offer').forEach((x) => x.setAttribute('aria-pressed', x === b)); go.disabled = false; }; o.append(b); });
  const look = el('button', 'alt', 'Look at the village first'); look.onclick = () => { o.hidden = true; $('go').textContent = 'Choose a law'; }; go.onclick = () => { wake(); pass(S, pick); sel = pick.w; draft = null; seenKey = ''; o.hidden = true; $('go').textContent = 'End the year'; beep(330, 0.08, 0.3); keep(); ui(); }; o.append(go, look); o.hidden = false;
}
$('undo').onclick = () => { draft = null; ui(); };
$('all').onclick = () => { if (busy) { fast = true; return; } const o = $('law'), l = el('ol'); S.laws.forEach((x) => { const i = el('li'); i.textContent = said(x); l.append(i); }); const b = el('button', 'go', 'Back'); b.onclick = () => { o.hidden = true; if (S.offer.length) offerLaw(); }; o.replaceChildren(el('h2', '', 'The law'), el('p', '', 'Every year, in this order, people from top left to bottom right.'), l, el('p', '', Object.keys(S.almanac).map((y) => evText(+y)).join(' ')), b);
  const restart = el('button', 'alt', 'Give up this village'); restart.onclick = () => { if (restart.dataset.sure === undefined) { restart.dataset.sure = ''; restart.textContent = 'Really give up? Tap again'; return; } S.over = 'lost'; mem.runs++; S = fresh(); reset(); }; o.append(restart); o.hidden = false; };

// ---- The year plays out
const wait = (ms) => new Promise((r) => setTimeout(r, fast ? Math.min(ms, 40) : ms));
async function pops(pop, ms, more) { Object.assign(fx, { pop, a: 0 }, more); const n = calm || fast ? 1 : Math.max(3, Math.round(ms / 28)); for (let i = 0; i <= n; i++) { fx.a = i / n; paint(); await wait(ms / n); } fx.pop = null; }
$('go').onclick = async () => {
  wake(); if (busy) { fast = true; return; } if (S.offer.length) return offerLaw(); if (drawing) return;
  if (S.run === 1 && S.year === 1 && !draft) { tip = 'First say who is a thief: drag across some people.'; return ui(); }
  busy = true; fast = false; who = null; const m = move(), old = copy(S), log = [], year = S.year; let gold = S.gold; const T = copy(S); if (m) redraw(T, m.w, m.r); fx = { ppl: old.ppl, reg: T.reg }; const res = endYear(S, m, log); draft = null; seenKey = ''; keep();
  $('go').textContent = 'Hurry'; $('undo').disabled = true; const t = $('text');
  for (let li = 0; li < old.laws.length; li++) {
    const l = old.laws[li], es = log.filter((e) => e.li === li), d = {}, k = {}; let got = 0; for (const e of es) { got += e.gold; if (e.k > 1) k[e.p] = e.k; for (const [id, x] of e.ch) d[id] = (d[id] || 0) + x; for (const [id, tr] of e.trade) { fx.ppl.find((p) => p.id === id).t = tr; d[id] ||= 0; } }
    if (!Object.keys(d).length && !got) continue; const p = el('p'); p.append(lawEl(l)); t.replaceChildren(p); const pop = Object.entries(d).map(([id, x]) => { const o = fx.ppl.find((q) => q.id === +id); o.c += x; return x ? { at: o.at, t: (x > 0 ? '+' : '−') + Math.abs(x), c: x > 0 ? COL[3] : COL[0] } : null; }).filter(Boolean);
    for (const id in k) pop.push({ at: fx.ppl.find((q) => q.id === +id).at - 0, t: '×' + k[id], c: INKC, f: '#ffcb2e', s: u * 0.42 }); gold += got; if (got) { head(gold, year); t.append(el('p', '', `The crown gets ${got}.`)); beep(392 + Math.min(500, got * 6), 0.08, 0.25); } else beep(262, 0.04); await pops(pop, Math.min(900, 420 + pop.length * 45), { lit: new Set(es.map((e) => e.p)) });
  }
  fx.lit = null; const left = Math.max(0, gold - res.due); t.replaceChildren(el('p', '', res.ok ? `The bill of ${res.due} is paid. ${left} left.` : `The bill was ${res.due}. You had ${gold}.${S.over ? '' : ' That was the one miss you are allowed.'}`)); head(left, year); beep(res.ok ? 523 : 110, 0.1, 0.45); paint(); await wait(res.ok ? 700 : 1500);
  if (!S.over) { const now = Object.fromEntries(S.ppl.map((p) => [p.id, p.c])), pop = fx.ppl.filter((p) => now[p.id] !== p.c).map((p) => { const x = now[p.id] - p.c; p.c = now[p.id]; return { at: p.at, t: (x > 0 ? '+' : '−') + Math.abs(x), c: '#e8ae00', f: INKC }; }); fx.reg = S.reg; const e = S.almanac[S.year]; head(S.gold); t.replaceChildren(el('p', '', e ? evText(S.year) : 'A new year. Everyone goes to work.')); await pops(pop, e ? 1500 : 750); }
  fx = null; busy = false; $('go').textContent = 'End the year'; if (S.over) return over(res); sel = lawsOf(S, sel).length ? sel : 0; ui(); if (S.offer.length) offerLaw();
};
function over(res) {
  const o = $('end'), win = S.over === 'won'; mem.runs++; if (win) mem.wins++; mem.best = Math.max(mem.best, S.hist.length - (win ? 0 : 1)); keep(); const came = S.hist.reduce((a, h) => (h.came > a.came ? h : a), S.hist[0]);
  o.replaceChildren(el('h2', '', win ? 'Twelve years, and nobody could repeal a thing.' : `The crown is broke in year ${S.year}.`), el('p', '', win ? `You kept ${S.gold} coins after the last bill.` : `The bill was ${res.due}, and there were ${res.had} coins to pay it.`), el('p', '', `Your best year was year ${came.year}, when ${came.came} came in.`), el('p', '', 'The laws you leave behind:'));
  const l = el('ol'); S.laws.forEach((x) => l.append(el('li', '', said(x)))); const b = el('button', 'go', 'Next village'); b.onclick = () => { S = fresh(); reset(); }; const more = pool({ run: mem.runs + 1 }) > pool({ run: mem.runs });
  o.append(l, el('p', '', mem.runs === 1 ? 'The next village has other people, other laws, and other words for them.' : more ? 'Two new laws can turn up from now on.' : ''), b); o.hidden = false; o.scrollTop = 0;
}
function reset() { $('end').hidden = $('law').hidden = true; sel = S.laws[0].w; draft = null; who = null; tip = ''; fx = null; busy = false; seenKey = ''; $('go').textContent = 'End the year'; keep(); ui(); fit(); if (S.offer.length) offerLaw(); }

// ---- Drawing a border: drag across tiles. A new drag starts over, unless it begins inside your new border.
const cell = (e) => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / u), y = Math.floor((e.clientY - r.top) / u); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
let start = -1, last = -1, before = null;
function add(c) { if (c < 0 || draft.includes(c)) return; if (draft.length >= INK) { tip = `A word covers ${INK} tiles at most.`; return; } if (!draft.length || SIDE[c].some((d) => draft.includes(d))) { draft.push(c); beep(300 + draft.length * 40, 0.03, 0.07); } }
cv.onpointerdown = (e) => { wake(); if (busy) { fast = true; return; } const c = cell(e); if (c < 0) return; try { cv.setPointerCapture(e.pointerId); } catch {} drawing = true; start = last = c; before = draft; };
cv.onpointermove = (e) => { if (!drawing || busy) return; const c = cell(e); if (c < 0 || c === last) return; if (!lawsOf(S, sel).length) return;
  if (last === start && draft === before) { draft = before && before.includes(start) ? [...before] : []; who = null; add(start); }
  let p = last; for (let i = 0; i < 12 && p !== c; i++) { const dx = (c % N) - (p % N), dy = Math.floor(c / N) - Math.floor(p / N); p += Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * N; add(p); } last = c; ui(); };
cv.onpointerup = (e) => { if (!drawing) return; drawing = false; if (busy) return; if (draft === before) { const p = S.ppl.find((x) => x.at === start); who = p && who !== p.id ? p.id : null; if (!p && draft && draft.includes(start) && draft.length > 1) { const r = draft.filter((x) => x !== start), seenT = [r[0]]; for (const x of seenT) for (const d of SIDE[x]) if (r.includes(d) && !seenT.includes(d)) seenT.push(d); if (seenT.length === r.length) draft = r; } } ui(); };
cv.onpointercancel = () => { drawing = false; };
new ResizeObserver(fit).observe($('wrap')); document.fonts?.ready.then(() => paint());
sel = S.laws[0].w; ui(); fit(); if (S.offer.length) offerLaw();
}
