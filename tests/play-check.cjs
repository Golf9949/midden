// Plays the built game with a real pointer in a phone browser, screenshots each stage, and fails on page errors
// or anything off screen. Usage: node tests/play-check.cjs [url] [outDir] [WxH]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || '.reports';
const [w, h] = (process.argv[4] || '390x844').split('x').map(Number);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  const fails = [];
  p.on('pageerror', (e) => fails.push(e.message));
  p.on('console', (m) => m.type() === 'error' && fails.push(m.text()));
  await p.goto(url + '?reset&dev&seed=7');
  await p.waitForTimeout(700);
  const shot = (n) => p.screenshot({ path: `${out}/${w}-${n}.png` });
  const st = () => p.evaluate(() => { const s = window.midden.s, me = s.people.find((q) => q.live && !q.dead); return { gen: s.gen, phase: s.phase, food: s.food, clock: s.clock, bushes: s.bushes, river: s.river, me: me && { x: me.x, y: me.y, carry: me.carry } }; });
  const cx = w / 2, cy = h * 0.7;
  const walk = async (x, y) => {
    for (let i = 0; i < 80; i++) {
      const s = await st();
      if (!s.me || !['ready', 'day'].includes(s.phase)) return false;
      const dx = x - s.me.x, dy = y - s.me.y, d = Math.hypot(dx, dy);
      if (d < 9) return true;
      await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + (dx / d) * 40, cy + (dy / d) * 40);
      await p.waitForTimeout(Math.min(400, Math.max(16, (d / 150) * 800)));
      await p.mouse.up();
    }
    return false;
  };
  const fits = async (label) => {
    const bad = await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => e.offsetParent && !e.closest('.strip') && !e.closest('#report')).map((e) => [e.textContent || e.id, e.getBoundingClientRect()]).filter(([, r]) => r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.height < 44).map(([t]) => t));
    if (bad.length) fails.push(`${label}: off screen or too small: ${bad}`);
  };
  await shot('01-open');
  await walk(285, 262); await shot('02-berry'); await walk(200, 330); await shot('03-home');
  while ((await st()).gen === 1 && (await walk(285, 262)) && (await walk(200, 330)));
  await p.waitForFunction(() => window.midden.s.gen === 2);
  await p.waitForTimeout(500); await shot('04-gen2');
  while ((await st()).gen === 2 && (await walk(130, 565)) && (await walk(110, 440)) && (await p.waitForTimeout(500), await walk(200, 330))) await shot('05-gen2');
  await p.waitForSelector('#sheet:not([hidden])', { timeout: 20000 });
  await p.waitForTimeout(700); await shot('06-choose'); await fits('choose');
  await p.locator('.fam').nth(1).click(); await p.waitForTimeout(400); await shot('07-family'); await fits('family');
  await p.locator('.go').first().click();
  await walk(300, 540); await p.waitForTimeout(500); await walk(300, 440); await p.waitForTimeout(500); await shot('08-teach'); await fits('teach');
  await p.locator('#teach').click();
  await p.waitForSelector('.notion, .fam', { timeout: 20000 });
  await p.locator('.notion').first().waitFor({ timeout: 1000 }).catch(() => {});
  await p.waitForTimeout(500); await shot('09-notion'); await fits('notion');
  await b.close();
  if (fails.length) { console.log([...new Set(fails)].join('\n')); process.exit(1); }
  console.log('play-check ok');
})();
