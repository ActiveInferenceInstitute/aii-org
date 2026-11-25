// Tests of simulations/arcade.html (the Arcade's front page). Run: node simulations/tests/arcade.test.js
// Bets were written before the first run.
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'arcade.html'), html = fs.readFileSync(file, 'utf8');
const mod = { exports: {} }; new Function('module', html.match(/<script id="model">([\s\S]*?)<\/script>/)[1])(mod);
const { AIF, ARCADE: A } = mod.exports;
let fail = 0; const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };

// Forage miniature: the haze is an exact filtered belief
{ const m = A.maze(4); let sumErr = 0, lit = 0, truthZero = 0, deltaBad = 0, seenN = 0, igErr = 0;
  for (let t = 0; t < 3000; t++) { A.mazeStep(m); sumErr = Math.max(sumErr, Math.abs(AIF.sum(m.b) - 1));
    if (m.seenNow) { seenN++; if (m.b[m.h] !== 1) deltaBad++; } else for (let c = 0; c < m.N; c++) if (m.mask[c]) lit = Math.max(lit, m.b[c]);
    if (!(m.b[m.h] > 0)) truthZero++; }
  ok('miniature maze: belief sums to 1 over 3000 steps (bet: < 1e-12)', sumErr < 1e-12, sumErr.toExponential(2));
  ok('miniature maze: no belief on a visible cell when the hunter is not seen (bet: 0)', lit === 0);
  ok('miniature maze: a seen hunter gives a delta belief (bet: every time)', deltaBad === 0 && seenN > 0, `${seenN} sightings`);
  ok('miniature maze: the true cell never has probability 0 (bet: 0 violations)', truthZero === 0, `${truthZero}`);
  const r = AIF.rng(2); for (let k = 0; k < 200; k++) { const b = AIF.normalise(Array.from({ length: m.N }, () => r())), mask = m.vis(Math.floor(r() * m.N));
    const Am = Array.from({ length: m.N + 1 }, (_, o) => Array.from({ length: m.N }, (_, s) => (mask[s] ? (o === s ? 1 : 0) : (o === m.N ? 1 : 0))));
    igErr = Math.max(igErr, Math.abs(AIF.efe(b, Am, new Array(m.N + 1).fill(1 / (m.N + 1))).epistemic - A.lookGain(b, mask))); }
  ok('miniature maze: the live "expected gain" equals the epistemic value from aif-core with an explicit A (bet: < 1e-10)', igErr < 1e-10, igErr.toExponential(2));
  let conn = true; for (let c = 1; c < m.N; c++) if (A.route(m, 0, c).length === 0) conn = false; ok('miniature maze is connected (bet: every cell reachable)', conn); }

// Rally miniature: the predicted meeting point is where the simulated ball arrives
{ let worst = 0, n = 0, out = 0; const s = A.rally(3);
  for (let k = 0; k < 400; k++) { const copy = { ...s, rnd: () => 0.5 }, pr = A.rallyPredict(copy); let t = 0, y = null; const dt = 1 / 4000;
    const c = { ...copy, bat: -9 };                                    // a copy with the bat out of the way, to see where the ball crosses the line
    while (t < 20) { const x0 = c.x; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y < c.r) { c.y = 2 * c.r - c.y; c.vy = -c.vy; } if (c.y > 1 - c.r) { c.y = 2 * (1 - c.r) - c.y; c.vy = -c.vy; } if (c.x < c.r) { c.x = 2 * c.r - c.x; c.vx = -c.vx; } t += dt; if (c.vx > 0 && c.x >= c.batX - c.r) { y = c.y; break; } }
    worst = Math.max(worst, Math.abs(y - pr.y), Math.abs(t - pr.t)); n++;
    for (let j = 0; j < 97; j++) { A.rallyStep(s, 1 / 120); if (s.y < 0 || s.y > 1 || s.x < 0) out++; } }
  ok('rally: predicted meeting point and time = brute-force simulation of the ball, 400 states (bet: error < 0.005)', worst < 0.005, worst.toExponential(2));
  ok('rally: the ball stays in the court (bet: 0 excursions)', out === 0);
  ok('rally: the bat, moving to the predicted point, returns most balls (bet: hits > 5 × misses)', s.hits > 5 * s.misses && s.hits > 20, `${s.hits} hits, ${s.misses} misses`); }

// Hill miniature: the direct plan fails, the indirect one succeeds
{ const maxDirect = A.hillDirect(60), h = A.hill(); let t = 0, reached = false; while (t < 60) { A.hillStep(h, 1 / 120); t += 1 / 120; if (h.done > 0) { reached = true; break; } }
  ok('hill: with the engine always pushing towards the flag the car never arrives (bet: furthest point < goal)', maxDirect < h.goal, `furthest ${maxDirect.toFixed(3)}, goal ${h.goal}`);
  ok('hill: the driver that first backs away reaches the flag (bet: within 60 s of model time)', reached, `t = ${t.toFixed(1)}`);
  ok('hill: on the way it goes away from the goal first (bet: lowest x < −0.3)', h.minX < -0.3, h.minX.toFixed(3)); }

(async () => {
  const { chromium } = require('playwright'); const b = await chromium.launch(), errs = [];
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto('file://' + file); await page.waitForTimeout(1500);
  ok('page: title is "The Active Inference Arcade" (bet)', (await page.title()).startsWith('The Active Inference Arcade') && (await page.textContent('h1')).trim() === 'The Active Inference Arcade');
  const hrefs = await page.$$eval('.game a.btn', as => as.map(a => a.getAttribute('href')));
  ok('page: the three Play links go to arcade_maze.html, arcade_rally.html, arcade_hill.html (bet: exactly these, in order)', JSON.stringify(hrefs) === JSON.stringify(['arcade_maze.html', 'arcade_rally.html', 'arcade_hill.html']), hrefs.join(', '));
  const local = await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')).filter(h => !/^(https?:|#)/.test(h)));
  const mine = local.filter(h => !fs.existsSync(path.join(__dirname, '..', h)));
  console.log('INFO local links whose target does not exist yet (the two other games are being built separately): ' + (mine.join(', ') || 'none'));
  ok('page: every local link resolves, apart from the two sibling games (bet: nothing else missing)', mine.every(h => h === 'arcade_rally.html' || h === 'arcade_hill.html'), mine.join(', '));
  const t0 = await page.evaluate(() => window.ARCADE_VIEW.screens.map(s => s.clock)); await page.waitForTimeout(700); const t1 = await page.evaluate(() => window.ARCADE_VIEW.screens.map(s => s.clock));
  ok('page: all three miniatures are running (bet: each clock advances)', t1.every((v, i) => v > t0[i]), t1.map(v => v.toFixed(1)).join(' '));
  const painted = await page.evaluate(() => window.ARCADE_VIEW.screens.map(s => { const d = s.ctx.getImageData(0, 0, s.cv.width, s.cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] > 240) n++; return n; }));
  ok('page: each canvas has bright drawing on it (bet: > 200 bright samples each)', painted.every(n => n > 200), painted.join(' '));
  await page.click('#bPause'); const p0 = await page.evaluate(() => window.ARCADE_VIEW.screens.map(s => s.clock)); await page.waitForTimeout(400); const p1 = await page.evaluate(() => window.ARCADE_VIEW.screens.map(s => s.clock));
  ok('page: the pause button stops all three (bet: clocks unchanged)', JSON.stringify(p0) === JSON.stringify(p1)); await page.click('#bPause');
  const live = await page.textContent('#lv'), I = await page.evaluate(() => window.ARCADE_VIEW.screens[0].state.I); ok('page: the live line under the equation is filled from the model (bet: contains "nats")', /nats/.test(live) && I >= 0, live.slice(0, 70));
  for (const w of [390, 320]) { const ph = await b.newPage({ viewport: { width: w, height: 844 } }); ph.on('pageerror', e => errs.push('pageerror: ' + e.message)); await ph.goto('file://' + file); await ph.waitForTimeout(500);
    const sw = await ph.evaluate(() => document.documentElement.scrollWidth); ok(`page: no horizontal scroll at ${w} px (bet: scrollWidth ≤ ${w})`, sw <= w, `${sw}`); await ph.close(); }
  const rm = await (await b.newContext({ reducedMotion: 'reduce' })).newPage(); await rm.goto('file://' + file); await rm.waitForTimeout(500);
  ok('page: with reduced motion the screens start paused, already drawn (bet: paused)', await rm.evaluate(() => window.ARCADE_VIEW.paused));
  const ext = (html.match(/(src|href)="(https?:)?\/\/[^"]+"/g) || []).filter(x => !/href="https:\/\/(doi\.org|arxiv\.org)/.test(x));
  ok('page: no external requests (bet: only DOI/arXiv links)', ext.length === 0, ext.join(' '));
  ok('page: zero page errors and console errors (bet: 0)', errs.length === 0, errs.join(' ; '));
  await b.close(); console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})();
