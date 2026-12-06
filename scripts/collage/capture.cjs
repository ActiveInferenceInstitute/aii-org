// Screenshots of this site's simulations and the drawn cards, for the page-header collages.
//   node scripts/collage/capture.cjs
// Writes .cache/sims/*.png and .cache/cards/*.png next to this file. Needs Playwright with Chromium.
// The simulations are animated, so each run catches slightly different moments: check the crops in
// collage.py (table F) after re-capturing.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const CACHE = path.join(__dirname, '.cache');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json',
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };

// Serve the repository from memory, so no local web server is needed.
const serve = ctx => ctx.route('http://site.test/**', route => {
  let file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
  if (file.endsWith(path.sep) || file.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
  route.fulfill({ status: 200, contentType: TYPES[file.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file) });
});

// Whole-window shots (1440×900): page, then the file name.
const pages = ['cochlea_v2', 'fish_school_v2', 'active_inference_network_v2', 'living_ink_v2', 'murmuration',
  'harvester_ants', 'perception_flips', 'arcade_rally', 'ant_colony_v2'];
// Single-canvas shots: [file, page, selector, wait in ms, buttons to press first].
const canvases = [
  ['woodlice', 'woodlice', '#view', 9000, []],
  ['woodlice-peek', 'woodlice', '#view', 3000, ['#peek']],
  ['harvester-nest', 'harvester_ants', '#view', 4000, ['[data-sp="12"]']],
  ['harvester-later', 'harvester_ants', '#view', 12000, ['[data-sp="12"]']],
  ['starlings', 'murmuration', '#sky', 3000, []],
  ['starlings-later', 'murmuration', '#sky', 8000, []],
  ['ant-trails', 'ant_colony_v2', 'canvas', 6000, []],
  ['blankets', 'hierarchical_blankets_v2', 'canvas', 4000, []],
  ['tree', 'self_evidencing_tree_v2', 'canvas', 5000, []],
  ['tmaze', 't_maze_fep_v2', 'canvas', 4000, []],
];
const cards = { 'cards-a.html': ['pomdp', 'eqs', 'blanket'], 'cards-b.html': ['gauss', 'pc', 'amat', 'learn', 'land', 'card'] };

(async () => {
  for (const d of ['sims', 'cards']) fs.mkdirSync(path.join(CACHE, d), { recursive: true });
  const browser = await chromium.launch();
  const fresh = async (opts) => { const ctx = await browser.newContext(opts); await serve(ctx); return [ctx, await ctx.newPage()]; };

  for (const name of pages) {
    const [ctx, pg] = await fresh({ viewport: { width: 1440, height: 900 } });
    await pg.goto(`http://site.test/simulations/${name}.html`); await pg.waitForTimeout(1500);
    for (const label of ['Start', 'Begin', 'Play', 'Run']) {
      const b = pg.locator(`button:has-text("${label}")`).first();
      if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
    }
    await pg.waitForTimeout(5000); await pg.screenshot({ path: path.join(CACHE, 'sims', `${name}.png`) }); console.log('sims/' + name);
    await ctx.close();
  }
  { // the catalogue's fog staircase
    const [ctx, pg] = await fresh({ viewport: { width: 1440, height: 900 } });
    await pg.goto('http://site.test/pages/simulations.html#walk-throughs'); await pg.waitForTimeout(2500);
    await pg.evaluate(() => window.scrollBy(0, 1800)); await pg.waitForTimeout(2500);
    await pg.screenshot({ path: path.join(CACHE, 'sims', 'staircase.png') }); console.log('sims/staircase'); await ctx.close();
  }
  for (const [file, name, sel, wait, clicks] of canvases) {
    const [ctx, pg] = await fresh({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
    await pg.goto(`http://site.test/simulations/${name}.html`); await pg.waitForTimeout(1500);
    for (const c of clicks) await pg.locator(c).first().click().catch(() => console.log('could not press', c));
    const el = pg.locator(sel).first(); await el.scrollIntoViewIfNeeded().catch(() => {});
    await pg.waitForTimeout(wait); await el.screenshot({ path: path.join(CACHE, 'sims', `${file}.png`) }); console.log('sims/' + file);
    await ctx.close();
  }
  for (const [html, ids] of Object.entries(cards)) {
    const [ctx, pg] = await fresh({ viewport: { width: 1200, height: 800 } });
    await pg.goto('file://' + path.join(__dirname, html)); await pg.waitForTimeout(500);
    for (const id of ids) {
      await pg.evaluate(id => document.querySelectorAll('.card').forEach(c => { c.style.display = c.id === id ? 'block' : 'none'; }), id);
      await pg.locator('#' + id).screenshot({ path: path.join(CACHE, 'cards', `${id}.png`) }); console.log('cards/' + id);
    }
    await ctx.close();
  }
  await browser.close();
})();
