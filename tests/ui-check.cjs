// Plays the built game in a phone browser and checks the UI rules. Usage: node tests/ui-check.cjs [url]
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url + '?dev=reset,seed=77,fast');
  await p.waitForTimeout(300);
  const g = await p.locator('#ground').boundingBox();
  const cw = g.width / 18, rh = g.height / 12;
  const tap = async (c, r) => { const rb = await p.locator('#ground .row').nth(r).boundingBox(); await p.mouse.click(g.x + cw * (c + 0.5), rb.y + rb.height / 2); await p.waitForTimeout(60); };
  const fails = [];
  const check = async (label) => {
    const r = await p.evaluate(() => {
      const text = document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label],[title]')].map((e) => e.getAttribute('aria-label') + e.getAttribute('title')).join(' ');
      const small = [...document.querySelectorAll('button, #supply .q')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && (r.width < 44 || r.height < 44)).length;
      const bands = ['sky', 'air'].map((id) => document.getElementById(id).getBoundingClientRect().height).filter((h) => h < 44).length;
      return { digits: /[0-9]|\p{Nd}/u.test(text), bang: text.includes('!'), small, bands };
    });
    if (r.digits) fails.push(label + ': digits in DOM');
    if (r.bang) fails.push(label + ': ! in DOM');
    if (r.small) fails.push(label + `: ${r.small} small tap targets`);
    if (r.bands) fails.push(label + ': a tap band under 44 px');
  };
  await check('opening');
  for (let k = 0; k < 40; k++) {
    await tap((k * 7) % 17, 1);
    await p.waitForTimeout(250);
    for (let r = 0; r < 4; r++) await tap((k * 7) % 17, r);
    if (k % 5 === 0) await p.mouse.click(g.x + cw * 7, g.y - 20); // air line (pile)
    if (k % 5 === 1) await tap(13, 0);
    if (k % 7 === 0) await p.mouse.click(g.x + cw * 3, g.y - 60); // sky
    const q = p.locator('#supply .q').first();
    if (k % 9 === 0 && (await q.count())) await q.click();
    const btn = p.locator('#acts button').first();
    if (k % 6 === 0 && (await btn.count())) await btn.click();
    await check('step ' + k);
  }
  await p.screenshot({ path: process.env.SHOT || '/tmp/ui-check.png' });
  await b.close();
  if (errors.length) fails.push(...errors.map((e) => 'page error: ' + e));
  if (fails.length) {
    console.log([...new Set(fails)].join('\n'));
    process.exit(1);
  }
  console.log('ui-check ok');
})();
