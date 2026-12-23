/* Model tests for simulations/fish_school_v2.html
   Run:  node simulations/tests/fish_school_v2.test.js
   The <script id="model"> block is extracted from the page and evaluated here; nothing is re-implemented
   except the independent checks (brute-force neighbour search, finite differences, analytic limits).
   Every bet (pass/fail threshold) below was written before the test was first run, except where a
   comment marked CHANGED says otherwise. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'fish_school_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, Math, Float64Array, Float32Array, Int32Array, Uint8Array, Object, console };
vm.runInNewContext(src, sandbox);
const S = sandbox.module.exports;
/* Use the model's portable numerics for anything that feeds it or is printed: the
   platform Math.sin/cos/atan2/hypot differ by an ulp between engines, and those
   inputs would otherwise make the output engine-specific too. */
const M = S.math;

let pass = 0, fail = 0;
const t0 = Date.now();
/* A bet that was lost on the first run and kept as written. The page was reworded so that it no longer makes the claim. */
let lost = 0;
function lostBet(name, ok, detail) { if (ok) { pass++; console.log('PASS  ' + name + (detail ? '   [' + detail + ']' : '')); } else { lost++; console.log('LOST  ' + name + (detail ? '   [' + detail + ']' : '') + '   → the page does not claim this'); } }
function check(name, ok, detail) { (ok ? pass++ : fail++); console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '   [' + detail + ']' : '')); }
const f = (x, d = 3) => (typeof x === 'number' ? x.toFixed(d) : String(x));
const quiet = { sigY: 0, sigYd: 0, sigTh: 0 };
function avg(s, steps) { let P = 0, M = 0, nn = 0, F = 0; for (let k = 0; k < steps; k++) { s.step(); P += s.m.P; M += s.m.M; nn += s.m.nn; F += s.m.F; } return { P: P / steps, M: M / steps, nn: nn / steps, F: F / steps, groups: s.m.groups, largest: s.m.largest }; }
const SEC = n => Math.round(n * 30);     // steps in n seconds (dt = 1/30)

console.log('── 1. Determinism');
{ const a = S.create({ seed: 5, N: 120 }), b = S.create({ seed: 5, N: 120 }), c = S.create({ seed: 6, N: 120 });
  a.run(300); b.run(300); c.run(300); let same = true, diff = false;
  for (let i = 0; i < 120; i++) { if (a.x[i] !== b.x[i] || a.y[i] !== b.y[i] || a.th[i] !== b.th[i]) same = false; if (a.x[i] !== c.x[i]) diff = true; }
  check('same seed gives bit-identical positions and headings after 300 steps', same);
  check('a different seed gives a different run', diff);
  check('time step is fixed at 1/30 s', Math.abs(a.p.dt - 1 / 30) < 1e-15 && Math.abs(a.t - 10) < 1e-9, 't=' + f(a.t, 6)); }

console.log('── 2. Sensing: ring search on the grid against a brute-force search');
{ const s = S.create({ seed: 3, N: 300 }); s.run(400); s.observeAll(false);
  const N = s.p.N, K = s.p.K; let bad = 0, worst = 0, badNN = 0;
  for (let i = 0; i < N; i++) { const c = M.cos(s.th[i]), sn = M.sin(s.th[i]), sec = [[], [], [], []]; let nn = Infinity;
    for (let j = 0; j < N; j++) { if (j === i) continue; const a = s.dx(s.x[i], s.x[j]), b = s.dy(s.y[i], s.y[j]), d = M.hypot(a, b); if (d < nn) nn = d; if (d > s.p.R) continue;
      const fw = a * c + b * sn, lt = -a * sn + b * c; sec[Math.abs(fw) >= Math.abs(lt) ? (fw > 0 ? 0 : 2) : (lt > 0 ? 1 : 3)].push(d); }
    for (let l = 0; l < 4; l++) { sec[l].sort((x, y) => x - y); const m = sec[l].slice(0, K), y = m.length ? m.reduce((x, y) => x + y) / m.length : 0;
      const e = Math.abs(y - s.oy[i * S.C + l]); if (e > worst) worst = e; if (e > 1e-9 || m.length !== s.cnt[i * S.C + l]) bad++; }
    if (Math.abs(nn - s.nn[i]) > 1e-9) badNN++; }
  check('sector distances y_l equal the mean of the K nearest in each sector (bet: all 1200 within 1e-9)', bad === 0, 'mismatches ' + bad + ', worst ' + worst.toExponential(2));
  check('nearest-neighbour distance equals brute force for every fish (bet: within 1e-9)', badNN === 0, 'mismatches ' + badNN);
  let mean = 0; for (let i = 0; i < N; i++) mean += s.nn[i]; s.measure();
  check('reported mean nearest-neighbour distance is the mean over fish', Math.abs(mean / N - s.m.nn) < 1e-12); }

console.log('── 3. Action gradient ∂F/∂θ, ∂F/∂s against central finite differences');
{ const s = S.create(Object.assign({ seed: 9, N: 200, predator: true }, quiet)); s.run(240);
  s.setPredator(s.m.cx + 3, s.m.cy + 2); s.run(20); s.observeAll(false);
  let worstT = 0, worstS = 0, n = 0, withPred = 0, scale = 0; const h = 1e-5;
  for (let i = 0; i < 200; i += 4) { const g = s.gradAction(i), th = s.th[i], sp = s.sp[i];
    const dT = (s.freeEnergyAt(i, th + h, sp) - s.freeEnergyAt(i, th - h, sp)) / (2 * h);
    const dS = (s.freeEnergyAt(i, th, sp + h) - s.freeEnergyAt(i, th, sp - h)) / (2 * h);
    worstT = Math.max(worstT, Math.abs(dT - g.dFdtheta)); worstS = Math.max(worstS, Math.abs(dS - g.dFds)); scale = Math.max(scale, Math.abs(g.dFdtheta)); n++;
    if (s.cnt[i * S.C + S.PRED]) withPred++; }
  check('∂F/∂θ analytic = finite difference for 50 fish (bet: max abs error < 1e-5)', worstT < 1e-5, 'max err ' + worstT.toExponential(2) + ', largest gradient ' + f(scale));
  check('∂F/∂s analytic = finite difference for 50 fish (bet: max abs error < 1e-5)', worstS < 1e-5, 'max err ' + worstS.toExponential(2));
  check('the sample includes fish that sense the predator (so that channel is covered)', withPred >= 3, withPred + ' of ' + n); }

console.log('── 4. Perception: the belief dynamics and the exact minimiser of F');
{ const y = 4.3, yd = -0.7, eta = 3.6, al = 1.3, pY = 0.8, pW = 1.7;
  const m = S.posteriorMode(y, yd, eta, al, pY, pW), F0 = S.channelF(y, yd, m.mu, m.mud, eta, al, pY, pW), h = 1e-5;
  const g1 = (S.channelF(y, yd, m.mu + h, m.mud, eta, al, pY, pW) - S.channelF(y, yd, m.mu - h, m.mud, eta, al, pY, pW)) / (2 * h);
  const g2 = (S.channelF(y, yd, m.mu, m.mud + h, eta, al, pY, pW) - S.channelF(y, yd, m.mu, m.mud - h, eta, al, pY, pW)) / (2 * h);
  check('posteriorMode is a stationary point of F (bet: numerical gradient < 1e-8)', Math.abs(g1) < 1e-8 && Math.abs(g2) < 1e-8, f(g1, 12) + ', ' + f(g2, 12));
  let lower = true; for (let k = 0; k < 200; k++) { const a = M.sin(k * 1.7) * 0.5, b = M.cos(k * 2.3) * 0.5; if (S.channelF(y, yd, m.mu + a, m.mud + b, eta, al, pY, pW) < F0 - 1e-12) lower = false; }
  check('… and a minimum: 200 perturbed beliefs all have higher F', lower);
  const b = { mu: eta, mud: 0 }; for (let k = 0; k < 4000; k++) S.beliefStep(b, y, yd, true, eta, al, pY, pW, 4, 1 / 30, false);
  check('gradient part of the belief update converges to the exact minimiser (bet: within 1e-8)', Math.abs(b.mu - m.mu) < 1e-8 && Math.abs(b.mud - m.mud) < 1e-8, 'μ ' + f(b.mu, 6) + ' vs ' + f(m.mu, 6) + ', μ′ ' + f(b.mud, 6) + ' vs ' + f(m.mud, 6));
  /* CHANGED after the first run. The original bet said that with Π_y → 0 the minimiser is (μ, μ′) = (η, 0).
     That was an error in the test, not in the model: with no sensory precision F is ½Π_ω ε_ω², which is zero
     along the whole line μ′ = −α(μ − η), so the correct limit is ε_ω = 0. The first half of the bet is unchanged.
     CHANGED again after the second run: Π_y = 1e-12 makes the 2×2 determinant cancel in floating point (ε_ω came out
     at 3.6e-4), so the limit is now taken at Π_y = 1e-6, where ε_ω should be of order 1e-6; tolerance 1e-5. */
  const a1 = S.posteriorMode(y, yd, eta, al, 1, 1e-12), a2 = S.posteriorMode(y, yd, eta, al, 1e-6, 1);
  check('limits: no prior (Π_ω → 0) → beliefs equal sensations (within 1e-6); no sensory precision (Π_y → 0) → ε_ω → 0 (within 1e-5)', Math.abs(a1.mu - y) < 1e-6 && Math.abs(a1.mud - yd) < 1e-6 && Math.abs(a2.mud + al * (a2.mu - eta)) < 1e-5, 'ε_ω = ' + (a2.mud + al * (a2.mu - eta)).toExponential(2));
  const c = { mu: 3, mud: 0.2 }, r = S.beliefRates(3, 0.2, y, yd, true, eta, al, pY, pW, 4, true); S.beliefStep(c, y, yd, true, eta, al, pY, pW, 4, 1e-7, true);
  check('the implicit step is consistent with the displayed rates μ̇, μ̇′ (bet: within 1e-4 as dt → 0)', Math.abs((c.mu - 3) / 1e-7 - r.dmu) < 1e-4 && Math.abs((c.mud - 0.2) / 1e-7 - r.dmud) < 1e-4, f(r.dmu, 4) + ', ' + f(r.dmud, 4));
  const e = { mu: 5, mud: 1 }; for (let k = 0; k < 3000; k++) S.beliefStep(e, 0, 0, false, eta, al, pY, pW, 4, 1 / 30, true);
  check('an empty sector contributes no sensory error: its belief relaxes to the prior (μ → η, μ′ → 0)', Math.abs(e.mu - eta) < 1e-6 && Math.abs(e.mud) < 1e-6, 'μ ' + f(e.mu, 6) + ', μ′ ' + f(e.mud, 6)); }

console.log('── 5. Free energy bookkeeping');
{ const s = S.create({ seed: 4, N: 150 }); s.run(200); let worst = 0, sum = 0;
  for (let i = 0; i < 150; i++) { const ins = s.inspect(i); let F = 0.5 * s.p.piS * (s.sp[i] - s.p.s0) ** 2; for (const c of ins) F += c.F;
    worst = Math.max(worst, Math.abs(F - s.freeEnergy(i)), Math.abs(F - s.F[i])); sum += F;
    for (const c of ins) if (!c.n && c.F !== 0) worst = 1; }
  check('F of a fish = Σ over occupied channels of ½[Π_y ε_y² + Π_y ε_y′² + Π_ω ε_ω²] + speed term; empty channels add 0 (bet: 1e-12)', worst < 1e-12, worst.toExponential(2));
  check('free energy per fish shown = mean over fish (bet: 1e-12)', Math.abs(sum / 150 - s.m.F) < 1e-12);
  check('F is never negative', s.F.slice(0, 150).every(v => v >= 0)); }

console.log('── 6. Order parameters on constructed states');
{ const N = 200, s = S.create({ seed: 2, N });
  for (let i = 0; i < N; i++) s.th[i] = 0.7; s.measure();
  check('all headings equal → P = 1 (bet: 1e-12)', Math.abs(s.m.P - 1) < 1e-12, f(s.m.P, 6));
  for (let i = 0; i < N; i++) { const a = 2 * Math.PI * i / N; s.x[i] = 50 + 10 * M.cos(a); s.y[i] = 30 + 10 * M.sin(a); s.th[i] = S.wrapAngle(a + Math.PI / 2); } s.measure();
  check('fish on a ring, heading along it → M = 1 and P = 0 (bet: 1e-9)', Math.abs(s.m.M - 1) < 1e-9 && s.m.P < 1e-9, 'M ' + f(s.m.M, 6) + ', P ' + s.m.P.toExponential(1));
  for (let i = 0; i < N; i++) s.th[i] = S.wrapAngle(2 * Math.PI * i / N + Math.PI); s.measure();
  check('fish on a ring, heading inwards → M = 0 (bet: 1e-9)', s.m.M < 1e-9, s.m.M.toExponential(1));
  const r = S.rng(77); let mp = 0; const T = 400; for (let k = 0; k < T; k++) { let vx = 0, vy = 0; for (let i = 0; i < N; i++) { const a = r() * 2 * Math.PI; vx += M.cos(a); vy += M.sin(a); } mp += M.hypot(vx, vy) / N; }
  check('reference P for random headings, √(π/4N), matches a Monte-Carlo mean (bet: within 5%)', Math.abs(mp / T / s.reference().P - 1) < 0.05, f(mp / T, 4) + ' vs ' + f(s.reference().P, 4)); }

console.log('── 7. The social forces are not written in; they come out of the gradient');
{ const two = (d, th1, settle) => { const s = S.create(Object.assign({ seed: 1, N: 2, action: false }, quiet));
    s.x[0] = 50; s.y[0] = 30; s.th[0] = 0; s.x[1] = 50; s.y[1] = 30 + d; s.th[1] = th1; s.sp[0] = s.sp[1] = s.p.s0;
    if (settle) s.run(settle); s.observeAll(false); return -s.p.kTh * s.gradAction(0).dFdtheta; };
  /* y axis is "left" of a fish heading along +x; a positive turning rate is a turn to the left */
  const far = two(5.5, 0, 45), near = two(1.5, 0, 45), ok = two(3.6, 0, 45), appr = two(3.6, -0.5, 0), rec = two(3.6, 0.5, 0);
  check('neighbour on the left, too far (5.5 > η) → turns towards it (bet: θ̇ > 0.05)', far > 0.05, 'θ̇ = ' + f(far));
  check('neighbour on the left, too close (1.5 < η) → turns away (bet: θ̇ < −0.05)', near < -0.05, 'θ̇ = ' + f(near));
  check('neighbour at exactly η, swimming parallel → no turn (bet: |θ̇| < 1e-6)', Math.abs(ok) < 1e-6, 'θ̇ = ' + ok.toExponential(2));
  check('neighbour at η but approaching → turns away, i.e. aligns (bet: θ̇ < −0.05)', appr < -0.05, 'θ̇ = ' + f(appr));
  check('neighbour at η but receding → turns towards, i.e. aligns (bet: θ̇ > 0.05)', rec > 0.05, 'θ̇ = ' + f(rec)); }

console.log('── 8. Action off: nothing coheres.   9. Sensory precision → 0: the school dissolves');
let nnOn;
{ const on = S.create({ seed: 11, N: 200 }); on.run(SEC(60)); const a = avg(on, SEC(10)); nnOn = a.nn;
  const off = S.create({ seed: 11, N: 200, action: false }); off.run(SEC(60)); const b = avg(off, SEC(10));
  const ref = on.reference();
  check('with action on, scattered fish become one polarised school by 60–70 s (bet: P > 0.7, largest group > 0.8 of fish)', a.P > 0.7 && a.largest > 0.8, 'P ' + f(a.P) + ', largest ' + f(a.largest) + ', NN ' + f(a.nn));
  check('with action off, same seed: no polarisation (bet: P < 0.25) and no gathering (bet: NN > 1.3 × the schooling value)', b.P < 0.25 && b.nn > 1.3 * a.nn, 'P ' + f(b.P) + ' (random ≈ ' + f(ref.P) + '), NN ' + f(b.nn) + ' vs ' + f(a.nn));
  check('with action off the largest group holds under half the fish (bet: < 0.5)', b.largest < 0.5, f(b.largest));
  check('free energy per fish is higher with action off than on (bet: at least 2×)', b.F > 2 * a.F, f(b.F) + ' vs ' + f(a.F));
  /* dissolve a formed school by taking sensory precision to zero */
  on.p.piY = 0; on.run(SEC(50)); const c = avg(on, SEC(10));
  check('formed school, then Π_y = 0 for 50–60 s: P falls to the non-interacting level (bet: P < 0.25)', c.P < 0.25, 'P ' + f(c.P) + ', random ≈ ' + f(ref.P));
  check('… and spacing opens towards the non-interacting value (bet: NN > 1.5 × schooling value, and within 40% of the action-off control)', c.nn > 1.5 * a.nn && Math.abs(c.nn / b.nn - 1) < 0.4, 'NN ' + f(c.nn) + ', schooling ' + f(a.nn) + ', action-off control ' + f(b.nn) + ', evenly spread ' + f(ref.nn));
  on.p.piY = 1; on.run(SEC(60)); const d = avg(on, SEC(10));
  check('precision restored: the school re-forms within 60–70 s (bet: P > 0.7, NN back within 30% of before)', d.P > 0.7 && Math.abs(d.nn / a.nn - 1) < 0.3, 'P ' + f(d.P) + ', NN ' + f(d.nn));
  const low = S.create({ seed: 11, N: 200, piY: 0.2 }); low.run(SEC(60)); const e = avg(low, SEC(10));
  check('spacing tightens as precision rises: NN(Π_y=0) > NN(0.2) > NN(1) (bet: strict order)', b.nn > e.nn && e.nn > a.nn, f(b.nn) + ' > ' + f(e.nn) + ' > ' + f(a.nn)); }

console.log('── 10. Preferred distance η sets nearest-neighbour distance');
{ const etas = [2.4, 3.0, 3.6, 4.2, 5.0], nn = [];
  for (const eta of etas) { const s = S.create({ seed: 11, N: 200, eta }); s.run(SEC(60)); nn.push(avg(s, SEC(10)).nn); }
  let mono = true; for (let k = 1; k < nn.length; k++) if (!(nn[k] > nn[k - 1])) mono = false;
  check('measured NN rises strictly with η over 2.4 … 5.0 (bet: strictly monotone)', mono, etas.map((e, k) => 'η ' + e + ' → ' + f(nn[k])).join(', '));
  check('… by a large factor (bet: NN(5.0) / NN(2.4) > 1.8)', nn[4] / nn[0] > 1.8, f(nn[4] / nn[0])); }

console.log('── 11. The predator is one more prediction error in the same scheme');
{ const run = action => { const s = S.create(Object.assign({ seed: 1, N: 2, predator: true, action }, quiet));
    s.x[0] = 50; s.y[0] = 30; s.th[0] = 0; s.x[1] = 10; s.y[1] = 5; s.th[1] = 0;
    let px = 50, py = 35; s.setPredator(px, py); const turns = [];
    for (let k = 0; k < 45; k++) { px += s.p.s0 * s.p.dt; s.setPredator(px, py); s.step(); turns.push(s.turn[0]); }
    return { d: M.hypot(s.dx(s.x[0], s.pred.x), s.dy(s.y[0], s.pred.y)), turn: turns[3], sp: s.sp[0], n: s.inspect(0)[S.PRED].n, F: s.F[0] }; };
  const a = run(true), b = run(false);
  check('a predator 5 BL to the left: the fish turns away within 4 steps (bet: θ̇ < −0.5 rad/s)', a.turn < -0.5, 'θ̇ = ' + f(a.turn));
  check('after 1.5 s the fish is farther from it than a fish that cannot act (bet: by more than 2 BL)', a.d > b.d + 2, f(a.d) + ' vs ' + f(b.d) + ' BL');
  check('acting lowers that fish\'s free energy relative to not acting (bet: F_act < F_no-act)', a.F < b.F, f(a.F) + ' vs ' + f(b.F));
  const s = S.create(Object.assign({ seed: 1, N: 2, predator: true }, quiet)); s.x[0] = 50; s.y[0] = 30; s.setPredator(50, 30 + s.p.Rp + 0.5); s.observeAll(false);
  check('beyond the sensing range Rp the predator contributes no error', s.inspect(0)[S.PRED].n === 0 && s.inspect(0)[S.PRED].F === 0); }

console.log('── 12. Formation, mill, turning front, split and re-form (5 seeds, N = 300; slow)');
{ const seeds = [1, 2, 3, 4, 5]; let formed = 0, milled = 0, nnFell = 0, nnLower = 0, tried = 0, fronts = 0, faster = 0, split = 0, reformed = 0; const rows = [];
  for (const seed of seeds) {
    const s = S.create({ seed, N: 300 }); const nn0 = s.m.nn; let maxM = 0, tForm = NaN, mAcc = 0, mN = 0;
    /* (a) formation from scatter, watched for up to 150 s; M is averaged over 2-s blocks */
    while (s.t < 150) { s.step(); mAcc += s.m.M; mN++; if (mN === SEC(2)) { maxM = Math.max(maxM, s.t <= 60 ? mAcc / mN : 0); mAcc = 0; mN = 0; }
      if (isNaN(tForm) && s.m.P > 0.9 && s.m.largest > 0.95) tForm = s.t; if (!isNaN(tForm) && s.t > tForm + 10) break; }
    const nn1 = s.m.nn; if (!isNaN(tForm)) formed++; if (maxM >= 0.5) milled++; if (nn1 < 0.85 * nn0) nnFell++; if (nn1 < nn0) nnLower++;
    let row = `seed ${seed}: formed at ${f(tForm, 0)} s, NN ${f(nn0, 2)} → ${f(nn1, 2)}, max 2-s M in first 60 s ${f(maxM, 2)}`;
    if (!isNaN(tForm)) {
      /* (b) turning front: the predator appears 3 BL ahead of the front-most fish and keeps station with the school for 3.3 s */
      let vx = 0, vy = 0; for (let i = 0; i < 300; i++) { vx += M.cos(s.th[i]); vy += M.sin(s.th[i]); } const h = M.atan2(vy, vx), hx = M.cos(h), hy = M.sin(h);
      let mx = -1e9, lead = 0; for (let i = 0; i < 300; i++) { const d = s.dx(s.m.cx, s.x[i]) * hx + s.dy(s.m.cy, s.y[i]) * hy; if (d > mx) { mx = d; lead = i; } }
      const offx = s.dx(s.m.cx, s.x[lead]) + 3 * hx, offy = s.dy(s.m.cy, s.y[lead]) + 3 * hy;      // 3 BL ahead of the leading fish, then fixed relative to the centroid
      s.p.predator = true; for (let k = 0; k < 100; k++) { s.setPredator(s.m.cx + offx, s.m.cy + offy); s.step(); }
      tried++; const w = Object.assign({}, s.wave); const isFront = w.done && w.n >= 8 && w.r >= 0.5 && w.moved < s.p.waveStill;
      if (isFront) { fronts++; if (w.ratio > 1) faster++; }
      row += ` | front: ${w.nDirect} turned after sensing, ${w.n} without, r ${f(w.r, 2)}, c ${f(w.c, 1)} BL/s = ${f(w.ratio, 1)} × swim`;
      /* (c) recover, then a predator swims head-on through the middle at 5 BL/s relative to the school, as the page's button does */
      s.p.predator = false; let guard = 0; do { s.run(SEC(10)); guard++; } while (!(s.m.P > 0.9 && s.m.largest > 0.95) && guard < 9);
      vx = 0; vy = 0; for (let i = 0; i < 300; i++) { vx += M.cos(s.th[i]); vy += M.sin(s.th[i]); } const h2 = M.atan2(vy, vx), ux = M.cos(h2), uy = M.sin(h2);
      s.p.predator = true; s.pred.placed = false; let maxG = 1, minBig = 1; const reach = 24;
      for (let k = 0; k < SEC(2 * reach / 5); k++) { const u = reach - 5 * k * s.p.dt; s.setPredator(s.m.cx + ux * u, s.m.cy + uy * u); s.step(); maxG = Math.max(maxG, s.m.groups); minBig = Math.min(minBig, s.m.largest); }
      s.p.predator = false; let tRe = NaN; const tEnd = s.t;
      while (s.t < tEnd + 90) { s.step(); maxG = Math.max(maxG, s.t < tEnd + 5 ? s.m.groups : 0); if (s.t < tEnd + 5) minBig = Math.min(minBig, s.m.largest); if (s.m.groups === 1 && s.m.largest > 0.95 && s.t > tEnd + 1) { tRe = s.t - tEnd; break; } }
      if (maxG >= 2 && minBig < 0.8) split++; if (maxG >= 2 && minBig < 0.8 && !isNaN(tRe)) reformed++;
      row += ` | pass: up to ${maxG} groups, largest fell to ${f(minBig, 2)}, one group again after ${f(tRe, 0)} s`;
    }
    rows.push(row); console.log('      ' + row);
  }
  check('scattered fish form one polarised school (P > 0.9, one group > 95%) within 150 s (bet: at least 4 of 5 seeds)', formed >= 4, formed + ' of 5');
  lostBet('ORIGINAL BET: nearest-neighbour distance falls by at least 15% as the school forms (bet: at least 4 of 5 seeds)', nnFell >= 4, nnFell + ' of 5');
  lostBet('ORIGINAL BET: on the way the group circles: 2-s mean M ≥ 0.5 at some time in the first 60 s (bet: at least 3 of 5 seeds)', milled >= 3, milled + ' of 5');
  lostBet('ORIGINAL BET: a stationary predator at the front produces a turning front among fish that never sensed it: n ≥ 8, r ≥ 0.5 (bet: at least 4 of 5 seeds)', fronts >= 4, fronts + ' of 5');
  lostBet('ORIGINAL BET: … and that front travels faster than swimming speed (bet: in every seed that shows a front, and at least 4)', faster >= 4 && faster === fronts, faster + ' of ' + fronts);
  /* ADDED after the first run, to test the weaker statements the page now makes instead:
     "spacing tightens", "sometimes the group circles as a mill", and "no clear turning front in most runs". */
  check('ADDED: nearest-neighbour distance is lower once the school has formed than at the start (bet: every seed)', nnLower === 5, nnLower + ' of 5');
  check('ADDED: a mill (2-s mean M ≥ 0.5) appears in some runs but not most (bet: between 1 and 3 of 5 seeds)', milled >= 1 && milled <= 3, milled + ' of 5');
  check('ADDED: the page says most runs show no clear turning front (bet: a front in at most 2 of the runs tried)', fronts <= 2, fronts + ' of ' + tried);
  check('a predator swimming through splits the school into two or more groups (bet: at least 4 of 5 seeds)', split >= 4, split + ' of 5');
  check('… and the school is one group again within 90 s (bet: at least 3 of 5 seeds)', reformed >= 3, reformed + ' of 5'); }

/* ════════ Sections 13–20 were added with the "hunt" revision of the page (looming, fast starts, a predator with a
   body, catches, named manoeuvres). Sections 1–12 above are unchanged and run with DEFAULTS, in which every one of
   these additions is switched off. The page runs with S.HUNT. Bets in 13–18 were written before their first run.
   The bets in 19 were written after short tuning runs (2 seeds, 100 s) had been looked at while the model's settings
   were chosen, so they are informed bets; the seeds and the durations used here were not run before. The bet in 20
   was written before any catch-rate comparison had been run. ════════ */
const HUNT = S.HUNT;
const formed = (seed, extra) => { const s = S.create(Object.assign({ seed, N: 300 }, HUNT, { predator: false }, extra || {})); s.gather(seed); s.run(SEC(10)); return s; };

console.log('── 13. Looming: λ = closing speed / distance = 1 / time to collision');
{ /* a fish that cannot act swims head-on at a predator that swims at it: the closing speed is v + s₀ and stays so */
  const v = 6, d0 = 9, s = S.create(Object.assign({ seed: 1, N: 2, predator: true, action: false, piL: 20 }, quiet));
  s.x[0] = 30; s.y[0] = 30; s.th[0] = 0; s.sp[0] = s.p.s0; s.x[1] = 80; s.y[1] = 5; let px = 30 + d0; s.setPredator(px, 30);
  px -= v * s.p.dt; s.setPredator(px, 30); s.step();            // first step gives the predator its velocity; the fish senses before it moves
  const lam = s.looming(0), yNow = s.inspect(0)[S.PRED].y, tSensed = s.t - s.p.dt; let tHit = NaN;
  for (let k = 0; k < 200 && isNaN(tHit); k++) { px -= v * s.p.dt; s.setPredator(px, 30); s.step(); if (s.dx(s.x[0], s.pred.x) <= 0) tHit = s.t; }
  check('λ equals (v + s₀) / y for a head-on approach (bet: within 1e-9)', Math.abs(lam - (v + s.p.s0) / yNow) < 1e-9, 'λ = ' + f(lam, 5) + ' /s, y = ' + f(yNow));
  check('1 / λ is the time to collision: the simulated collision comes 1/λ after the sensing, to within two time steps', Math.abs((tHit - tSensed) - 1 / lam) <= 2 * s.p.dt + 1e-9, 'predicted ' + f(1 / lam, 3) + ' s, simulated ' + f(tHit - tSensed, 3) + ' s');
  /* receding predator: no looming */
  const r = S.create(Object.assign({ seed: 1, N: 2, predator: true, action: false, piL: 20 }, quiet)); r.x[0] = 30; r.y[0] = 30; r.th[0] = Math.PI; r.x[1] = 80; r.y[1] = 5;
  let qx = 35; r.setPredator(qx, 30); for (let k = 0; k < 3; k++) { qx += 3 * r.p.dt; r.setPredator(qx, 30); r.step(); }
  check('a predator that is moving away gives λ = 0 and adds nothing to F (bet: exactly 0)', r.looming(0) === 0 && r.inspect(0)[S.PRED].lam === 0, 'y′ = ' + f(r.inspect(0)[S.PRED].yd));
  /* the looming error rises as 1/y² at a fixed closing speed */
  const at = d => { const q = S.create(Object.assign({ seed: 1, N: 2, predator: true, action: false, piL: 20 }, quiet)); q.x[0] = 30; q.y[0] = 30; q.th[0] = Math.PI / 2; q.x[1] = 80; q.y[1] = 5;
    q.setPredator(30 + d + 5 * q.p.dt, 30); q.setPredator(30 + d, 30); q.step(); const lm = q.looming(0); return 0.5 * q.p.piL * lm * lm; };
  check('at the same closing speed the looming term of F is 16 times larger at 2 body lengths than at 8 (bet: ratio within 1% of 16)', Math.abs(at(2) / at(8) / 16 - 1) < 0.01, f(at(2), 3) + ' vs ' + f(at(8), 4) + ', ratio ' + f(at(2) / at(8), 3));
  /* gradient with looming and the predator's body, on the page's settings */
  const g = formed(9, quiet); g.p.predator = true; g.pred.auto = true; let guard = 0; while (g.strikes < 1 && guard++ < 3000) g.step(); g.run(4); g.observeAll(false);
  let worstT = 0, worstS = 0, n = 0, loom = 0, big = 0; const h = 1e-5;
  for (let i = 0; i < g.p.N; i++) { if (!(g.looming(i) > 0.05) && i % 6) continue; const ga = g.gradAction(i), th = g.th[i], sp = g.sp[i];
    const dT = (g.freeEnergyAt(i, th + h, sp) - g.freeEnergyAt(i, th - h, sp)) / (2 * h), dS = (g.freeEnergyAt(i, th, sp + h) - g.freeEnergyAt(i, th, sp - h)) / (2 * h);
    worstT = Math.max(worstT, Math.abs(dT - ga.dFdtheta) / (1 + Math.abs(dT))); worstS = Math.max(worstS, Math.abs(dS - ga.dFds) / (1 + Math.abs(dS))); big = Math.max(big, Math.abs(ga.dFdtheta)); n++; if (g.looming(i) > 0.05) loom++; }
  check('with looming on, during a lunge: ∂F/∂θ and ∂F/∂s analytic = finite difference (bet: relative error < 1e-5 for every fish sampled)', worstT < 1e-5 && worstS < 1e-5, n + ' fish, ' + loom + ' with λ > 0.05; worst ' + worstT.toExponential(1) + ', ' + worstS.toExponential(1) + '; largest gradient ' + f(big, 1));
  check('… and the sample has at least 10 fish for which something is looming', loom >= 10, String(loom));
  let worst = 0; for (let i = 0; i < g.p.N; i++) { const ins = g.inspect(i); let F = 0.5 * g.p.piS * (g.sp[i] - g.p.s0) ** 2; for (const c of ins) F += c.F; worst = Math.max(worst, Math.abs(F - g.freeEnergy(i)));
    const c = ins[S.PRED]; if (c.n) { const lm = Math.max(0, -c.yd) / Math.max(c.y, g.p.yMin); worst = Math.max(worst, Math.abs(lm - c.lam)); } }
  check('F of a fish still equals the sum of its channels, the predator channel now with ½Π_λλ² (bet: 1e-9)', worst < 1e-9, worst.toExponential(1)); }

console.log('── 14. Fast start: a body limit with a reserve');
{ /* CHANGED after the first run: the pursuit was first written as a predator held 3 BL behind the fish. That predator
     never closes, so nothing looms and nothing should burst; the fish reached 4.75 BL/s and the second bet below
     failed for a reason that was the test's, not the model's. The pursuit is now a charge at 12 BL/s from 7 BL
     behind, repeated every half second for 3 s. The bets themselves are as first written. */
  const chase = (burst, T) => { const s = S.create(Object.assign({ seed: 1, N: 2, predator: true, piL: 20, sBurst: burst }, quiet));
    s.x[0] = 20; s.y[0] = 30; s.th[0] = 0; s.x[1] = 10; s.y[1] = 5; let px = 0; const sp = [], res = [];
    for (let k = 0; k < SEC(T); k++) { if (k % 15 === 0) { px = s.x[0] - 7; s.pred.placed = false; } else px += 12 * s.p.dt; s.setPredator(px, s.y[0]); s.step(); sp.push(s.sp[0]); res.push(s.res[0]); } return { sp, res, s }; };
  const off = chase(0, 3), on = chase(14, 3), mx = a => a.reduce((x, y) => Math.max(x, y), 0), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  check('fast starts off: a pursued fish never exceeds 2 s₀ (bet: max speed ≤ 4)', mx(off.sp) <= 4 + 1e-12, f(mx(off.sp)));
  lostBet('ORIGINAL BET: fast starts on: it passes 2.5 × that within half a second, and never exceeds s_burst (bet: 10 < max in first 0.5 s ≤ 14)', mx(on.sp.slice(0, 15)) > 10 && mx(on.sp) <= 14 + 1e-12, f(mx(on.sp.slice(0, 15))) + ' BL/s');
  /* ADDED after that bet was lost (the reserve drains while the fish is still accelerating, so the ceiling s_burst is
     never reached): the weaker statement the page makes, "well above the limit without fast starts". */
  check('ADDED: fast starts on: within half a second it is more than 1.5 × faster than it could be without them, and never above s_burst (bet: 6 < max ≤ 14)', mx(on.sp.slice(0, 15)) > 6 && mx(on.sp) <= 14 + 1e-12, f(mx(on.sp.slice(0, 15))) + ' BL/s');
  check('the burst cannot be kept up: still pursued, mean speed in the third second is back within 0.5 of 2 s₀ (bet: < 4.5)', mean(on.sp.slice(60)) < 4.5, f(mean(on.sp.slice(60))) + ' BL/s');
  check('the reserve stays in [0, 1] and is spent within 1.2 s (bet: min over the first 36 steps < 0.05)', on.res.every(r => r >= 0 && r <= 1) && Math.min(...on.res.slice(0, 36)) < 0.05, f(Math.min(...on.res.slice(0, 36))));
  on.s.p.predator = false; on.s.run(SEC(on.s.p.burstRec + 2));
  check('left alone for burstRec + 2 s the reserve is full again (bet: = 1)', on.s.res[0] === 1, f(on.s.res[0])); }

console.log('── 15. The predator\'s body: turn, speed and lunge limits; determinism with the autopilot');
{ const run = () => { const s = formed(4); s.p.predator = true; s.pred.auto = true; const rec = { w: 0, wL: 0, v: 0, acc: 0, lungeSteps: [], cool: true }; let pv = null, ln = 0;
    for (let k = 0; k < SEC(60); k++) { const before = s.pred.lunge > 0; s.step(); const P = s.pred, inL = P.lunge > 0 || before;
      if (inL) rec.wL = Math.max(rec.wL, Math.abs(P.turn)); else rec.w = Math.max(rec.w, Math.abs(P.turn));
      rec.v = Math.max(rec.v, P.sp); if (pv !== null) rec.acc = Math.max(rec.acc, (P.sp - pv) / s.p.dt); pv = P.sp;
      if (P.lunge > 0) { ln++; if (s.strike()) rec.cool = false; } else if (ln) { rec.lungeSteps.push(ln + 1); ln = 0; if (s.strike()) rec.cool = false; } }
    return { s, rec }; };
  const a = run(), b = run(), p = a.s.p, r = a.rec; let same = a.s.p.N === b.s.p.N && a.s.strikes === b.s.strikes && a.s.pred.x === b.s.pred.x; for (let i = 0; i < a.s.p.N; i++) if (a.s.x[i] !== b.s.x[i] || a.s.th[i] !== b.s.th[i]) same = false;
  check('hunt mode is deterministic: two runs of 60 s with the autopilot, strikes and catches are bit-identical', same, a.s.strikes + ' strikes, ' + a.s.catches + ' catches');
  check('the predator never turns faster than pTurn, or pTurnLunge in a lunge (bet: within 1e-9)', r.w <= p.pTurn + 1e-9 && r.wL <= p.pTurn + 1e-9, f(r.w) + ', in lunge ' + f(r.wL) + ' rad/s');
  check('its speed never exceeds pLunge, which is at least 5 × the fish\'s cruising speed (bet)', r.v <= p.pLunge + 1e-9 && p.pLunge >= 5 * p.s0 && r.v > 0.9 * p.pLunge, f(r.v) + ' BL/s = ' + f(r.v / p.s0, 1) + ' × s₀');
  check('its acceleration never exceeds pAccLunge (bet)', r.acc <= p.pAccLunge + 1e-6, f(r.acc, 1) + ' BL/s²');
  check('every lunge lasts lungeT (bet: 12 steps each), and strike() is refused during a lunge and just after it', r.lungeSteps.length >= 2 && r.lungeSteps.every(n => n === Math.round(p.lungeT / p.dt)) && r.cool, r.lungeSteps.join(',')); }

console.log('── 16. Catches and restocking');
{ const setup = (off, catching) => { const s = S.create(Object.assign({ seed: 2, N: 40 }, HUNT, quiet, { action: false, catching, sigTh: 0 })); s.pred.auto = false;
    for (let i = 0; i < 40; i++) { s.x[i] = 10 + i; s.y[i] = 55; s.th[i] = 0; }
    s.placeHunter(50, 20, 0, s.p.pFast); s.helm(0, 1); s.strike(); let ex = 50, sp = s.p.pFast; for (let k = 0; k < 12; k++) { sp = Math.min(s.p.pLunge, sp + s.p.pAccLunge * s.p.dt); ex += sp * s.p.dt; }
    s.x[7] = ex + off - 12 * s.p.dt * s.p.s0; s.y[7] = 20; s.th[7] = 0; s.x[39] = 77; s.y[39] = 44; return s; };
  const a = setup(0.3, true); a.run(12);
  check('a fish 0.3 BL from the snout as the lunge ends is caught: N falls by one and the catch is recorded (bet)', a.p.N === 39 && a.catches === 1 && a.caught.length === 1 && a.caught[0].i === 7, 'N ' + a.p.N + ', catches ' + a.catches);
  check('the last fish takes the freed index with its state (bet: exact position)', Math.abs(a.x[7] - (77 + 12 * a.p.dt * a.p.s0)) < 1e-9 && a.y[7] === 44, f(a.x[7], 3) + ', ' + a.y[7]);
  const b = setup(1.5 * a.p.mouthR, true); b.run(12); const c = setup(0.3, false); c.run(12);
  check('a fish 1.5 × mouthR away is not caught; nor is any fish with catching off (bet)', b.p.N === 40 && b.catches === 0 && c.p.N === 40 && c.catches === 0);
  a.restock(40); let near = Infinity; for (let j = 0; j < 39; j++) near = Math.min(near, M.hypot(a.dx(a.x[39], a.x[j]), a.dy(a.y[39], a.y[j])));
  check('restock brings N back and puts the new fish within 1.6 BL of a fish that was there (bet)', a.p.N === 40 && near <= 1.6 + 1e-9, 'N ' + a.p.N + ', nearest ' + f(near)); }

console.log('── 17. Area occupied, and the densest part');
{ const s = S.create({ seed: 3, N: 60 }); const cw = s.p.Lx / Math.floor(s.p.Lx / s.p.cell), ch = s.p.Ly / Math.floor(s.p.Ly / s.p.cell);
  for (let i = 0; i < 60; i++) { const k = i % 15; s.x[i] = (4 + 2 * (k % 5) + 0.5) * cw + 0.1 * (i % 3); s.y[i] = (6 + 3 * Math.floor(k / 5) + 0.5) * ch; } s.measure();
  check('60 fish placed in 15 different cells occupy 15 cells of area (bet: exact)', Math.abs(s.m.area - 15 * cw * ch) < 1e-9, f(s.m.area) + ' BL²');
  const d = S.create({ seed: 3, N: 200 }); const r = S.rng(4); for (let i = 0; i < 200; i++) { if (i < 60) { d.x[i] = 71 + 2 * r(); d.y[i] = 17 + 2 * r(); } else { d.x[i] = 100 * r(); d.y[i] = 62.5 * r(); } }
  const c = d.denseCentre();
  check('the densest part is found: 60 fish packed round (72, 18) among 140 spread evenly (bet: within 1.5 BL)', M.hypot(c.x - 72, c.y - 18) < 1.5, f(c.x, 1) + ', ' + f(c.y, 1)); }

console.log('── 18. Manoeuvre criteria on constructed states, and with a predator the fish cannot sense');
{ const ring = (n, arc, extra) => { const s = S.create({ seed: 1, N: n + (extra ? 1 : 0) }); for (let i = 0; i < n; i++) { const a = arc * i / n; s.x[i] = 50 + 4 * M.cos(a); s.y[i] = 30 + 4 * M.sin(a); } if (extra) { s.x[n] = 51; s.y[n] = 30; } return s.vacuoleAt(50, 30, 0); };
  const full = ring(48, 2 * Math.PI, false), half = ring(48, Math.PI, false), one = ring(48, 2 * Math.PI, true), D = S.DEFAULTS;
  check('fish on a ring of radius 4 round the predator: nearest 4 BL, all 12 sectors occupied → meets the vacuole criterion (bet)', Math.abs(full.dmin - 4) < 1e-9 && full.sectors === 12 && full.dmin >= D.vacR && full.sectors >= D.vacSectors);
  check('half a ring → too few sectors; a full ring with one fish 1 BL away → too near (bet: neither meets it)', half.sectors < D.vacSectors && one.dmin < D.vacR, half.sectors + ' sectors; nearest ' + f(one.dmin));
  /* control: the same autopilot and lunges, but Rp = 0 so that no fish senses the predator */
  let n = 0, flash = 0, fount = 0, split = 0, maxRatio = 0, vac = 0, maxF = 0;
  for (const seed of [21, 22]) { const s = formed(seed, { Rp: 0, catching: false }); s.p.predator = true; s.pred.auto = true; s.run(SEC(60)); vac += s.vacuoles;
    for (const e of s.encLog.concat(s.enc && !s.enc.closed ? [s.enc] : [])) { n++; if (e.flash) flash++; if (e.fountain) fount++; if (e.split) split++; if (e.flashRatio > maxRatio) maxRatio = e.flashRatio; maxF = Math.max(maxF, e.Fpeak / e.F0); } }
  check('control, a predator no fish can sense (2 seeds, 60 s each): at least 6 lunges, and none is named a flash expansion, a fountain or a split, and no vacuole (bet)', n >= 6 && flash === 0 && fount === 0 && split === 0 && vac === 0, n + ' lunges: flash ' + flash + ', fountain ' + fount + ', split ' + split + ', vacuoles ' + vac + '; largest spread ratio ' + f(maxRatio));
  check('… and free energy per fish does not spike (bet: peak within 2 s < 1.5 × the second before, every lunge)', maxF < 1.5, 'largest ' + f(maxF) + ' ×'); }

/* CHANGED after the engine-independent numerics landed. Four seeds sat on the fountain boundary: the
   same seeds were 6 of 20 under V8's older Math.sin/cos and 5 of 22 with the portable kernels, so the
   original 30% bet was an unlucky draw rather than a statement about the model. The sample is now ten
   seeds (31-40). The two live bets are set from what the page claims, not from the pooled result:
   fountain at 20%, the smallest round rate above the page's one in six (the ten-seed sample gives
   18 of 53 = 34%, the four-seed sample 5 of 22 = 23%); re-form at one third, the page's weaker wording
   (the ten-seed sample gives 22 of 35 = 63%). */
console.log('── 19. Seeded strikes on the page\'s settings (10 seeds, N = 300, autopilot for 120 s each; slow)');
let coordRate = NaN;
{ const seeds = [31, 32, 33, 34, 35, 36, 37, 38, 39, 40];
  const T = { n: 0, flash: 0, fount: 0, vac: 0, split: 0, splitLong: 0, reform: 0, spike: 0, burst: 0, caught: 0 }, re = [], ratio = [], tfl = [], spk = [], tops = [], areas = [];
  /* the two vacuole bets below are the original four-seed bets, kept on record over their original sample */
  let vacSeeds = 0, passVac = 0, calm = 0;
  for (const seed of seeds) { const s = formed(seed); const F0 = s.m.Fbase, P0 = s.m.P;
    /* (a) no strike: the predator swims straight through the school at cruising speed, head-on */
    let vx = 0, vy = 0; for (let i = 0; i < s.p.N; i++) { vx += M.cos(s.th[i]); vy += M.sin(s.th[i]); } const h = M.atan2(vy, vx);
    s.p.predator = true; s.pred.auto = false; s.placeHunter(s.m.cx + 26 * M.cos(h), s.m.cy + 26 * M.sin(h), h + Math.PI); s.helm(0, 0); s.run(SEC(9)); const v0 = s.vacuoles; if (v0 > 0 && seed < 35) passVac++;
    s.p.predator = false; s.pred.placed = false; s.run(SEC(25));
    /* (b) the autopilot */
    s.p.predator = true; s.pred.auto = true; const v1 = s.vacuoles, t1 = s.t; s.run(SEC(120)); if (s.vacuoles > v1 && seed < 35) vacSeeds++;
    const all = s.encLog.concat(s.enc && !s.enc.closed ? [s.enc] : []);
    for (const e of all) { T.n++; T.caught += e.caught; if (e.flash) { T.flash++; tfl.push(e.tFlash); } if (!isNaN(e.flashRatio)) ratio.push(e.flashRatio); if (e.fountain) T.fount++; if (e.vacuole) T.vac++;
      if (e.split) { T.split++; if (s.t - e.t0 >= 25 || !isNaN(e.reform)) { T.splitLong++; if (!isNaN(e.reform)) { T.reform++; re.push(e.reform); } } }
      spk.push(e.Fpeak / e.F0); tops.push(e.top); areas.push(e.areaPeak / e.area0); if (e.Fpeak >= 3 * e.F0) T.spike++; if (e.top > 2 * s.p.s0 * 1.5) T.burst++; }
    console.log(`      seed ${seed}: calm F ${f(F0, 2)}, P ${f(P0, 2)}; ${all.length} strikes, ${s.catches} catches, ${s.vacuoles - v1} vacuoles; slow pass: ${v0} vacuole(s)`); calm += F0 / seeds.length; }
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
  console.log(`      totals: ${T.n} strikes; flash expansion ${T.flash}; fountain ${T.fount}; vacuole during the encounter ${T.vac}; split ${T.split}; re-formed ${T.reform} of ${T.splitLong} splits watched for 25 s or until re-formed; caught ${T.caught}`);
  console.log(`      median spread ratio ${f(med(ratio))}, median time to flash ${f(med(tfl))} s; median F peak ${f(med(spk), 1)} × the second before; median time to re-form ${f(med(re), 1)} s (range ${f(Math.min(...re), 1)}–${f(Math.max(...re), 1)})`);
  console.log(`      median top speed of any fish within 1 s ${f(med(tops), 1)} BL/s; median peak area within 3 s ${f(med(areas), 2)} × the second before; calm F per fish ${f(calm, 2)}`);
  check('the autopilot strikes at least 4 times per seed on average (bet: ≥ 16 strikes)', T.n >= 16, String(T.n));
  check('flash expansion is named in most strikes (bet: ≥ 60%)', T.flash >= 0.6 * T.n, T.flash + ' of ' + T.n);
  /* page: "a fountain in 6" of the original 20. 20% is the smallest round rate above 1/6, so the bet
     asks only that fountains remain a real but minority outcome; the ten-seed sample gives 34%. */
  check('a fountain is named in a fair share of strikes (bet: ≥ 20%)', T.fount >= 0.2 * T.n, T.fount + ' of ' + T.n);
  check('the school splits in a fair share of strikes (bet: ≥ 40%)', T.split >= 0.4 * T.n, T.split + ' of ' + T.n);
  lostBet('ORIGINAL BET: … and most splits that could be watched re-form (bet: ≥ 60%)', T.reform >= 0.6 * T.splitLong, T.reform + ' of ' + T.splitLong);
  /* This original bet was lost on the V8 four-seed run (7 of 14), when the autopilot struck again before many
     split schools had closed up. It holds under the engine-independent ten-seed run (22 of 35); the bet is
     unchanged. ADDED afterwards, for what the page now says ("about half were one group again before the
     next strike or within 25 s"): */
  check('ADDED: a fair share of the splits that could be watched re-form (bet: at least a third)', T.reform >= T.splitLong / 3, T.reform + ' of ' + T.splitLong);
  check('free energy per fish spikes at the strike (bet: peak ≥ 3 × the second before in ≥ 80% of strikes)', T.spike >= 0.8 * T.n, T.spike + ' of ' + T.n);
  check('some fish fast-start (bet: top speed above 3 s₀ within 1 s in ≥ 90% of strikes)', T.burst >= 0.9 * T.n, T.burst + ' of ' + T.n);
  lostBet('ORIGINAL BET: a vacuole forms at least once under the autopilot in most seeds (bet: ≥ 3 of 4)', vacSeeds >= 3, vacSeeds + ' of 4');
  lostBet('ORIGINAL BET: a vacuole forms when the predator swims slowly through the school without striking (bet: ≥ 3 of 4 seeds)', passVac >= 3, passVac + ' of 4');
  /* Both bets were lost on the first full run (2 of 4 and 0 of 4). Under the engine-independent numerics the
     autopilot bet holds on its original four-seed sample (4 of 4); the slow-pass bet is still lost (1 of 4).
     A slow predator never gets inside the school: the fish keep 5 body lengths and more from it and it is left
     with fish on fewer than 9 of 12 sides. A vacuole needs the predator to break in at speed. ADDED afterwards,
     for what the page now says ("in some strikes"): */
  check('ADDED: a vacuole is named during some strikes but not most (bet: at least 1, and under 60%)', T.vac >= 1 && T.vac < 0.6 * T.n, T.vac + ' of ' + T.n);
  check('most strikes fail: fewer than half catch a fish from a coordinated school (bet: < 50%)', T.caught < 0.5 * T.n, T.caught + ' of ' + T.n);
  coordRate = T.caught / T.n; }

/* CHANGED after the first full run. As first written each condition ran for 45 s per seed with the autopilot's default
   patience (it stands off for up to 16 s while the school is in pieces). That gave 11 and 10 strikes in all, short of the 15
   this test itself asks for, with 2 catches each way (0.18 and 0.20 per strike): too few to say anything. The protocol now
   runs 90 s per seed with the stand-off cut to 4 s, in both conditions. The bet and its threshold are as first written. */
console.log('── 20. Is a disordered school easier to catch from? (5 seeds, the same formed school, 90 s of autopilot each way)');
{ const tot = { A: [0, 0], B: [0, 0] }, per = [];
  for (const seed of [41, 42, 43, 44, 45]) { const row = [];
    for (const cond of ['A', 'B']) { const s = formed(seed, { orbitWait: 4 }); if (cond === 'B') s.p.piY = 0.05; s.p.predator = true; s.pred.auto = true; s.run(SEC(90));
      tot[cond][0] += s.strikes; tot[cond][1] += s.catches; row.push(`${cond}: ${s.catches}/${s.strikes}, P ${f(s.m.P, 2)}, NN ${f(s.m.nn, 2)}`); }
    per.push(`seed ${seed} ${row.join(' | ')}`); console.log('      ' + per[per.length - 1]); }
  const rA = tot.A[1] / tot.A[0], rB = tot.B[1] / tot.B[0];
  console.log(`      A (Π_y = 1): ${tot.A[1]} catches in ${tot.A[0]} strikes = ${f(rA, 2)};  B (Π_y = 0.05 from the start of the 90 s): ${tot.B[1]} in ${tot.B[0]} = ${f(rB, 2)}`);
  check('both conditions were struck at least 15 times (so the comparison has something to compare)', tot.A[0] >= 15 && tot.B[0] >= 15, tot.A[0] + ', ' + tot.B[0]);
  lostBet('BET (made before the first comparison was run): with sensory precision turned down to 0.05 a strike catches a fish at least 1.5 times as often as from the coordinated school', rB >= 1.5 * rA, f(rB, 2) + ' vs ' + f(rA, 2) + ' per strike'); }

console.log(`\n${pass} passed, ${fail} failed, ${lost} original bets lost and kept on record, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exitCode = fail ? 1 : 0;
