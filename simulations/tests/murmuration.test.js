/* Model tests for simulations/murmuration.html
   Run:  node simulations/tests/murmuration.test.js
   The <script id="model"> block is extracted from the page and evaluated here; nothing is re-implemented
   except the independent checks (brute-force neighbour search, finite differences, analytic limits).
   Every threshold below was written before the test was first run, except where a comment marked
   CHANGED says otherwise. Checks marked LIMIT record something the model does not do; the page says so. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'murmuration.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, console };
sandbox.globalThis = sandbox;
vm.runInNewContext(src, sandbox);
const M = sandbox.module.exports;

let pass = 0, fail = 0; const t0 = Date.now();
function check(name, ok, detail) { (ok ? pass++ : fail++); console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '   [' + detail + ']' : '')); }
const f = (x, d = 3) => (typeof x === 'number' ? x.toFixed(d) : String(x));
const DT = 1 / 60, run = (S, sec) => { for (let s = 0, n = Math.round(sec / DT); s < n; s++) M.step(S, DT); };
const MINI = { roost: 0, air: 0, noise: 0, sn: 0, planar: 1, slices: 1, seed: 3 };
const head = (S, i) => Math.atan2(-S.hz[i], S.hx[i]) * 180 / Math.PI;
function pair(g, opt, side) { const S = M.makeFlock(2, Object.assign({}, MINI, { k: 1 }, opt)); M.place(S, 0, 0, 20, 0, 1, 0, 0); M.pin(S, 0, 1, 0, 0); if (side) M.place(S, 1, 0, 20, g, 1, 0, 0); else M.place(S, 1, -g, 20, 0, 1, 0, 0); M.refresh(S); return S; }
function sheet(N, opt, scatter) { const S = M.makeFlock(N, Object.assign({}, MINI, { noise: .3, sn: .25, slices: 2, seed: 4 }, opt)), cols = Math.round(Math.sqrt(N * 1.6));
  for (let i = 0; i < N; i++) { const a = scatter ? (S.rnd() - .5) * scatter : 0; M.place(S, i, (Math.floor(i / cols) + (S.rnd() - .5) * .4) * 2, 20, (i % cols + (S.rnd() - .5) * .4) * 2, Math.cos(a), 0, Math.sin(a)); } M.refresh(S); return S; }

console.log('── 1. Determinism');
{ const a = M.makeFlock(300, { seed: 5 }), b = M.makeFlock(300, { seed: 5 }), c = M.makeFlock(300, { seed: 6 }); run(a, 5); run(b, 5); run(c, 5);
  let same = true, diff = false; for (let i = 0; i < 300; i++) { if (a.px[i] !== b.px[i] || a.hz[i] !== b.hz[i] || a.F[i] !== b.F[i]) same = false; if (a.px[i] !== c.px[i]) diff = true; }
  check('same seed gives bit-identical positions, headings and free energies after 300 steps', same);
  check('a different seed gives a different run', diff); }

console.log('── 2. Neighbours: the grid search against a brute-force search');
{ const S = M.makeFlock(600, { seed: 8 }); run(S, 6); M.refresh(S); let bad = 0;
  for (let i = 0; i < S.n; i++) { const d = []; for (let j = 0; j < S.n; j++) if (j !== i) d.push([Math.hypot(S.px[j] - S.px[i], S.py[j] - S.py[i], S.pz[j] - S.pz[i]), j]); d.sort((p, q) => p[0] - q[0]);
    const want = d.slice(0, 7).map(p => p[1]).sort((p, q) => p - q).join(), got = Array.from(S.nb.subarray(i * M.KMAX, i * M.KMAX + S.nc[i])).sort((p, q) => p - q).join(); if (want !== got) bad++; }
  check('each bird\'s neighbour set is its 7 nearest birds, whatever their distance (bet: at most 1% of 600 birds differ)', bad <= 6, bad + ' differ'); }

console.log('── 3. Equation 4: the push is minus kappa_a times dF/dv, by central finite differences');
{ const S = M.makeFlock(400, { seed: 9, sn: 0 }); run(S, 4); const h = 1e-3; let worst = 0, scale = 0;
  for (let i = 0; i < 400; i += 8) { const k = M.look(S, i), s = S.sp[i], v = [S.hx[i] * s, S.hy[i] * s, S.hz[i] * s], g = [];
    const Fat = w => { const l = Math.hypot(w[0], w[1], w[2]); S.hx[i] = w[0] / l; S.hy[i] = w[1] / l; S.hz[i] = w[2] / l; S.sp[i] = l; const F = M.look(S, i).F; S.hx[i] = v[0] / s; S.hy[i] = v[1] / s; S.hz[i] = v[2] / s; S.sp[i] = s; return F; };
    for (let c = 0; c < 3; c++) { const a = v.slice(), b = v.slice(); a[c] += h; b[c] -= h; g.push((Fat(a) - Fat(b)) / (2 * h)); }
    const e = Math.max(Math.abs(-S.P.ka * g[0] - k.ax), Math.abs(-S.P.ka * g[1] - k.ay), Math.abs(-S.P.ka * g[2] - k.az)); worst = Math.max(worst, e); scale = Math.max(scale, Math.hypot(k.ax, k.ay, k.az)); }
  check('analytic push = −κa ∂F/∂v for 50 birds (bet: max abs error < 1e-2 m/s², in single precision)', worst < 1e-2, 'max err ' + worst.toExponential(2) + ', largest push ' + f(scale, 2)); }

console.log('── 4. Equation 3: beliefs descend F; the resting belief has a closed form');
{ /* a held bird: y fixed, y' = 0. Setting both rates of equation 3 to zero gives mu' = -Px a (mu - eta) / (Py + Px) and
     mu = (y + c eta) / (1 + c) with c = Px a^2 / (Py + Px) + ... solved here numerically from the two linear equations instead. */
  const rest = (y, eta, Py, Px, al, km) => { /* unknowns mu, mv:  mv + km(Py(y-mu) - Px al (mv + al(mu-eta))) = 0 ; Py(0-mv) - Px(mv + al(mu-eta)) = 0 */
    const a11 = -km * Py - km * Px * al * al, a12 = 1 - km * Px * al, b1 = -km * Py * y - km * Px * al * al * eta, a21 = -Px * al, a22 = -Py - Px, b2 = -Px * al * eta, det = a11 * a22 - a12 * a21; return [(b1 * a22 - a12 * b2) / det, (a11 * b2 - a21 * b1) / det]; };
  let worst = 0, between = true; const mus = {};
  for (const [Py, Px] of [[2, 2], [6, 2], [2, 6], [.2, 2]]) { const S = pair(5, { act: 0, Py, Px }); for (let s = 0; s < 1200; s++) { S.px[1] = S.px[0] - 5; S.sp[1] = S.sp[0]; M.step(S, DT); }
    const c = M.look(S, 1).channels[0], r = rest(c.y, S.P.eta, Py, Px, S.P.alpha, S.P.kmu); worst = Math.max(worst, Math.abs(c.mu - r[0]), Math.abs(c.mv - r[1])); if (!(c.mu > S.P.eta && c.mu < c.y)) between = false; mus[Py + '/' + Px] = c.mu; }
  check('a held bird\'s belief comes to rest at the solution of equation 3 set to zero (bet: within 0.01)', worst < .01, 'max err ' + worst.toExponential(2));
  check('the resting belief lies strictly between the expected and the sensed distance', between, Object.keys(mus).map(k => k + '→' + f(mus[k], 2)).join(', '));
  check('more trust in the senses moves the belief toward what is sensed; more trust in the expectation moves it toward η', mus['6/2'] > mus['2/2'] && mus['2/6'] < mus['2/2'] && mus['0.2/2'] < mus['2/2']); }

console.log('── 5. One neighbour: the gap settles at the expected distance, from either side');
{ let worst = 0; const out = []; for (const eta of [1.5, 2.2, 4]) for (const g of [1, 6]) { const S = pair(g, { eta }); run(S, 12); const y = S.px[0] - S.px[1]; worst = Math.max(worst, Math.abs(y - eta)); out.push(f(y, 2)); }
  check('rear bird ends at η for η = 1.5, 2.2, 4 from gaps of 1 m and 6 m (bet: within 0.05 m after 12 s)', worst < .05, out.join(' '));
  const S = pair(6, { act: 0 }); for (let s = 0; s < 300; s++) { S.px[1] = S.px[0] - 6; S.sp[1] = S.sp[0]; M.step(S, DT); } const F0 = M.look(S, 1).F; S.P.act = 1; run(S, 10); const F1 = M.look(S, 1).F;
  check('held 6 m back, F is high; released, F falls to near zero (bet: below 1% of its held value)', F1 < .01 * F0, f(F0, 2) + ' → ' + f(F1, 4)); }

console.log('── 6. Lining up with no rule for it');
{ const S = pair(2.2, {}, true); run(S, 2); const a = 30 * Math.PI / 180; M.pin(S, 0, Math.cos(a), 0, -Math.sin(a)); run(S, 6);
  const d = Math.hypot(S.px[0] - S.px[1], S.pz[0] - S.pz[1]);
  check('beside a neighbour that turns 30°, the free bird turns to within 3° of it in 6 s and keeps its distance within 0.3 m', Math.abs(head(S, 1) - head(S, 0)) < 3 && Math.abs(d - 2.2) < .3, 'headings ' + f(head(S, 0), 1) + '° / ' + f(head(S, 1), 1) + '°, distance ' + f(d, 2));
  const T = sheet(90, {}, 3); run(T, 10); check('90 birds with headings scattered ±86° share a course within 10 s (bet: P > 0.95, one flock)', T.pol > .95 && M.largestGroup(T).groups === 1, 'P = ' + f(T.pol) + ', groups ' + M.largestGroup(T).groups); }

console.log('── 7. The whole flock');
let basePol = 0;
{ const r = M.trial(40, 2000, { seed: 21 }); basePol = r.pol;
  check('2,000 birds over the roost: flying together above 0.8, one flock, mean F below 1 (averaged over the last 20 s of 40)', r.pol > .8 && r.share > .95 && r.F < 1, 'P = ' + f(r.pol, 2) + ', share ' + f(r.share, 2) + ', F = ' + f(r.F, 2) + ', nearest neighbour ' + f(r.spacing, 2) + ' m');
  const lo = M.trial(40, 2000, { seed: 21, Py: .2 }); check('the page\'s figures for sensory precision 2 and 0.2 (0.88 and 0.84) are these runs, to two places', f(r.pol, 2) === '0.88' && f(lo.pol, 2) === '0.84', f(r.pol, 2) + ' and ' + f(lo.pol, 2));
  const k1 = M.trial(40, 2000, { seed: 21, k: 1 }), k2 = M.trial(40, 2000, { seed: 21, k: 2 });
  check('with one neighbour the birds pair off (bet: largest linked set under 10%); with two most are linked (bet: over 80%)', k1.share < .1 && k2.share > .8, f(k1.share, 2) + ' and ' + f(k2.share, 2));
  const e4 = M.trial(40, 2000, { seed: 21, eta: 4 }); check('expecting 4 m instead of 2.2 m spreads the flock (bet: nearest-neighbour distance at least 1.5 times larger)', e4.spacing > 1.5 * r.spacing, f(r.spacing, 2) + ' → ' + f(e4.spacing, 2) + ' m'); }
{ const S = M.makeFlock(2000, { seed: 21 }); run(S, 20); const F0 = S.Fbar, n0 = M.spacing(S); S.P.act = 0; run(S, 20); const F1 = S.Fbar, n1 = M.spacing(S); S.P.act = 1; run(S, 10); const F2 = S.Fbar;
  check('action off for 20 s: F per bird rises above 10 and neighbours drift apart; back on for 10 s: F below 1', F0 < 1 && F1 > 10 && n1 > n0 && F2 < 1, 'F ' + f(F0, 2) + ' → ' + f(F1, 1) + ' → ' + f(F2, 2) + ', nearest neighbour ' + f(n0, 2) + ' → ' + f(n1, 2) + ' m'); }
{ const S = M.makeFlock(1500, { seed: 5 }); run(S, 15); const F0 = S.Fbar; M.sendFalcon(S, [95, 46, 75]); let peak = 0, gone = -1; for (let s = 0; s < 3600; s++) { M.step(S, DT); if (S.Fbar > peak) peak = S.Fbar; if (gone < 0 && !S.falcon.on) gone = s * DT; }
  check('the falcon: mean F peaks at more than 20 times its calm value, the falcon leaves, and F is back under 3 times calm by 60 s', peak > 20 * F0 && gone > 0 && S.Fbar < 3 * F0, 'calm ' + f(F0, 2) + ', peak ' + f(peak, 1) + ' (×' + f(peak / F0, 0) + '), falcon gone at ' + f(gone, 0) + ' s, F at 60 s ' + f(S.Fbar, 2)); }

console.log('── 8. LIMIT: a turn does not cross a sheet of birds');
{ const N = 160, S = sheet(N, {}); run(S, 10); let z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { z0 = Math.min(z0, S.pz[i]); z1 = Math.max(z1, S.pz[i]); }
  const a = 35 * Math.PI / 180, edge = [], far = []; for (let i = 0; i < N; i++) { const u = (S.pz[i] - z0) / (z1 - z0); if (u < .12) edge.push(i); if (u > .85) far.push(i); }
  edge.forEach(i => M.pin(S, i, Math.cos(a), 0, -Math.sin(a))); let most = 0;
  for (let s = 0; s < 900; s++) { M.step(S, DT); if (s === 240) edge.forEach(i => M.pin(S, i)); let th = 0; far.forEach(i => th += head(S, i)); most = Math.max(most, Math.abs(th / far.length)); }
  check('one edge held 35° off course for 4 s: the far edge turns by less than 10° in 15 s, and the flock splits (the page states this)', most < 10 && M.largestGroup(S).groups > 1, 'far edge turned at most ' + f(most, 1) + '°, groups ' + M.largestGroup(S).groups); }

console.log('── 9. The page');
{ const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  check('the model block touches no DOM', !/document\.|querySelector|getElementById|requestAnimationFrame/.test(src));
  check('the page keeps to active inference: no other framework is named', !/\bCRR\b|rupture|regenerat|coherence/i.test(html));
  check('every equation the page shows is in the model: the three errors, the two belief rates and the push', /EY = y - mu; EV = yd - mv; EX = mv \+ alpha \* \(mu - eta\)/.test(src) && /m \+ dt \* \(mv \+ kmu \* \(Py \* EY - Px \* alpha \* EX\)\)/.test(src) && /mv \+ dt \* kmu \* \(Py \* EV - Px \* EX\)/.test(src) && /const w = Py \* EV; ax \+= w \* rx/.test(src));
  const dois = (body.match(/href="https:\/\/doi\.org\/[^"]+"/g) || []); check('sources carry DOI links (bet: at least 15) and the three recordings are listed', dois.length >= 15 && (body.match(/data-clipsrc/g) || []).length === 3, dois.length + ' DOIs');
  const frames = [...html.matchAll(/data-v="([\w-]+)" data-start="(\d+)" data-end="(\d+)"/g)]; check('three clips, each with a start before its end and a listed recording', frames.length === 3 && frames.every(m => +m[2] < +m[3] && body.includes('watch?v=' + m[1])), frames.map(m => m[1] + ' ' + m[2] + '–' + m[3]).join(', '));
  check('the page says what it is not', /not evidence for it/.test(body) && /does not show what real starlings compute/.test(body)); }

console.log(`\n${pass} passed, ${fail} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exitCode = fail ? 1 : 0;
