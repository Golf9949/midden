// Plays whole runs through the page with a real pointer. node roads/check.cjs URL OUTDIR
const { chromium } = require('playwright'); const [, , url, out] = process.argv;
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all([[390, 844, 5], [360, 640, 9]].map(async ([w, h, seed]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => bad.push(e.message)); await p.goto(`${url}?seed=${seed}`); await p.waitForTimeout(500);
    const shot = (n) => p.screenshot({ path: `${out}/r-${w}-${n}.png` }); let a = seed, runs = 0, n = 0, finds = 0, reloaded = false; const R = () => ((a = (a * 16807) % 2147483647) / 2147483647); await shot('open'); const t0 = Date.now();
    while (runs < 2 && Date.now() - t0 < 55000) {
      if (await p.locator('#over').isVisible()) { const t = await p.locator('#over h1').first().textContent(); if (/Snowed|Twelve/.test(t)) { runs++; await shot('end' + runs); } else if (!finds++) await shot('find'); await p.locator('#over button').first().click(); await p.waitForTimeout(60); continue; }
      const q = await p.locator('#board').boundingBox(), u = q.width / 6, at = (c) => [q.x + ((c % 6) + 0.5) * u, q.y + (Math.floor(c / 6) + 0.5) * u], title = await p.locator('#panel h2').textContent(); n++;
      if (title.startsWith('Choose')) { const c = p.locator('.cards button').nth(Math.floor(R() * 3)); await c.click(); if (n === 9) await shot('place'); if ((await p.locator('#panel p').textContent()).includes('again')) await c.click(); else await p.mouse.click(...at(7 + Math.floor(R() * 4) + 6 * Math.floor(R() * 4))); }
      else if (title.startsWith('Draw')) { let c = 7 + Math.floor(R() * 4) + 6 * Math.floor(R() * 4); await p.mouse.move(...at(c)); await p.mouse.down(); const d = R() < 0.5 ? 1 : 6, e = d === 1 ? 6 : 1; for (const s of [d, d, e, e, -d, e, d]) { const x = c + s; if (x < 0 || x > 35 || (Math.abs(s) === 1 && Math.floor(x / 6) !== Math.floor(c / 6))) continue; c = x; await p.mouse.move(...at(c)); } if (n > 10 && n < 14) await shot('draw'); await p.mouse.up(); await p.locator('.go').click({ timeout: 400 }).catch(() => {}); if (runs === 1 && !reloaded) { reloaded = true; await p.waitForTimeout(400); await shot('run'); const r1 = await p.locator('#round').textContent(); await p.reload(); await p.waitForTimeout(400); const r2 = await p.locator('#round').textContent(); if (r1 !== r2) bad.push(`reload: ${r1} -> ${r2}`); } }
      else { await p.mouse.click(...at(0)); await p.waitForTimeout(40); }
      if (!(await p.evaluate(() => [...document.querySelectorAll('#panel button')].every((x) => x.getBoundingClientRect().bottom <= innerHeight + 1)))) bad.push(w + ' panel off screen');
    }
    console.log(w, 'runs', runs, 'finds', finds, Date.now() - t0 + 'ms'); if (runs < 2) bad.push(w + ' did not finish two runs');
  }));
  await b.close(); console.log(bad.length ? 'FAIL ' + [...new Set(bad)].join('\n') : 'roads-check ok'); process.exit(bad.length ? 1 : 0);
})();
