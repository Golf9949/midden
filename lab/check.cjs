// Proves every level can be won, then wins them all through the real page. node lab/check.cjs [url] [outDir]
const G = require('./rules.js'), V = require('./levels.js'), { chromium } = require('playwright');
const url = process.argv[2], out = process.argv[3];
const W = V.WARDEN.map((l) => { const L = V.readMap(l.map), x = G.explore(L); return { ...x, L }; });
const M = V.MARGIN.map((m) => { const B = V.readText(m), path = []; let k = 0; const o = G.outlook(B, 0); let p = o.par; while (p > 0) { const n = G.burns(B, k).find((b) => G.outlook(B, b.mask).par === p - 1); path.push(n.W); k = n.mask; p--; } return { par: o.par, path }; });
console.log('warden', W.map((x) => `par ${x.par} live ${(x.share * 100).toFixed(0)}% of ${x.size}`).join(' | ')); console.log('margin', M.map((x) => 'par ' + x.par).join(' | '));
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all([[390, 844], [360, 640]].map(async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => bad.push(e.message));
    await p.goto(url); await p.waitForTimeout(500); const shot = (n) => p.screenshot({ path: `${out}/lab-${w}-${n}.png` }); const text = () => p.locator('#say').textContent();
    for (let i = 0; i < W.length; i++) {
      const { moves, L, par } = W[i], q = await p.locator('#board').boundingBox(), u = q.width / 7; let at = L.p;
      for (let k = 0; k < moves.length; k++) {
        if (!(await p.locator('#next').isHidden())) break; if ((await text()).includes('stop you')) { await p.waitForTimeout(300); continue; }
        at = G.nb(at, moves[k]); const x = q.x + ((at % 7) + 0.5) * u, y = q.y + (Math.floor(at / 7) + 0.5) * u; await p.mouse.move(x, y); await p.mouse.down(); if (k === 5) await shot(`w${i + 1}`); await p.mouse.up(); await p.waitForTimeout(260);
      }
      await p.locator('#next').waitFor({ timeout: 4000 }).catch(() => bad.push(`${w} warden ${i + 1} not won: ${''}`)); const s = await text(); if (!s.includes(`Out in ${par}.`)) bad.push(`${w} warden ${i + 1}: ${s}`);
      if (i === W.length - 1) await shot('w-won'); await p.locator('#next').click(); await p.waitForTimeout(150);
    }
    for (let i = 0; i < M.length; i++) {
      const q = await p.locator('#page').boundingBox(); let n = 0;
      for (const width of M[i].path) {
        const [now, ch] = await p.evaluate(() => { const v = +document.getElementById('page').getAttribute('aria-valuenow'); return [v, (parseFloat(document.getElementById('edge').style.left) - 4) / v]; }); const x = q.x + q.width / 2, y = q.y + 60, to = x + (width - now) * ch;
        await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 20, y); await p.mouse.move(to, y); await p.waitForTimeout(170); if (n++ === 1) await shot(`m${i + 1}`); await p.mouse.up(); await p.waitForTimeout(120);
      }
      const s = await text(); if (!s.includes(`Burned down in ${M[i].par}.`)) bad.push(`${w} margin ${i + 1}: ${s}`); await p.waitForTimeout(400); if (i === 4) await shot('m-won'); const f = await p.evaluate(() => document.getElementById('foot').getBoundingClientRect().bottom <= innerHeight + 1); if (!f) bad.push('footer off screen'); if (i < 4) await p.locator('#next').click();
    }
  }));
  await b.close(); console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'lab-check ok'); process.exit(bad.length ? 1 : 0);
})();
