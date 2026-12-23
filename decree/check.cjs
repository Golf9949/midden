// Plays runs through the page with a real pointer. node decree/check.cjs URL OUTDIR
const { chromium } = require('playwright'), G = require('./rules.js'), [, , url, out] = process.argv;
(async () => { const b = await chromium.launch(), bad = [];
  await Promise.all([[390, 844, 1], [360, 640, 2], [1100, 800, 3]].map(async ([w, h, k]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.setDefaultTimeout(500); p.setDefaultNavigationTimeout(15000); p.on('pageerror', (e) => bad.push(w + ' ' + e.message)); await p.goto(url + '?seed=' + (40 + k)); await p.waitForTimeout(600); const shot = (n) => p.screenshot({ path: `${out}/d-${w}-${n}.png` }); await shot('open');
    const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('by-definition-1'))?.S), rng = { seed: k * 99 }; let ends = 0, n = 0, re = 0, late = 0; const t0 = Date.now(), names = [];
    while (ends < 2 && Date.now() - t0 < 80000) {
      try {
      if (await p.locator('#end').isVisible()) { ends++; names.push(await p.locator('#end h2').textContent()); await shot('end' + ends); await p.locator('#end .go').click(); await p.waitForTimeout(150); continue; }
      if (await p.locator('#law').isVisible()) { await p.locator('.offer').nth(G.ri(rng, 3)).click(); if (n < 5) await shot('law'); await p.locator('#law .go').click(); await p.waitForTimeout(80); continue; }
      if ((await p.locator('#go').textContent()) !== 'End the year') { await p.locator('#go').click().catch(() => {}); await p.waitForTimeout(40); continue; }
      let S = await st(); if (!S) S = G.create(40 + k, 1, 0.9); const m = G.tryMoves(S, rng, 60, 0.4).m; const q = await p.locator('#map').boundingBox(), u = q.width / 7, at = (c) => [q.x + ((c % 7) + 0.5) * u, q.y + (Math.floor(c / 7) + 0.5) * u];
      if (m) { if (await p.locator('#law').isVisible()) continue; await p.locator('#words button').nth(m.w).click(); const first = m.r[0]; await p.mouse.move(...at(first)); await p.mouse.down(); const near = G.SIDE[first].find((c) => m.r.includes(c)); if (near !== undefined) await p.mouse.move(...at(near)); await p.mouse.up();
        for (const c of m.r) { const d = G.SIDE[c].find((x) => m.r.indexOf(x) < m.r.indexOf(c) && m.r.includes(x)); if (d === undefined || c === near) continue; await p.mouse.move(...at(d)); await p.mouse.down(); await p.mouse.move(...at(c)); await p.mouse.up(); } if ([0, 1, 4, 8].includes(n)) await shot('y' + (n + 1)); }
      if (!(await p.evaluate(() => [...document.querySelectorAll('#panel button')].every((x) => { const r = x.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; })))) bad.push(w + ' panel off screen');
      const y = await p.locator('#year b').textContent(); await p.locator('#go').click(); if (n === 4) { await p.waitForTimeout(500); await shot('fire'); } if (n === 6 && !re++) { await p.waitForTimeout(100); await p.reload(); await p.waitForTimeout(300); if ((await p.locator('#year b').textContent()) === y) bad.push(w + ' year lost on reload'); } n++;
      } catch (e) { if (e.name !== 'TimeoutError') throw e; late++; }
    }
    console.log(w, names.join(' | '), n, 'years', late, 'covered taps', Date.now() - t0 + 'ms'); if (ends < 2) bad.push(w + ' did not finish two runs'); }));
  await b.close(); console.log(bad.length ? 'FAIL ' + [...new Set(bad)].join('\n') : 'decree-check ok'); process.exit(bad.length ? 1 : 0); })();
