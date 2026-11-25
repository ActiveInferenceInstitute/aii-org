/* Model tests for simulations/arcade_rally.html.
   Run:  node simulations/tests/arcade_rally.test.js > simulations/tests/arcade_rally.output.txt
   Each bet (the pass/fail threshold) is written here before the test is run. Any bet changed after seeing a
   result is marked CHANGED with the reason. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'arcade_rally.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', src)(mod); const R = mod.exports, K = R.K;

let pass = 0, fail = 0;
function bet(name, ok, detail) { (ok ? pass++ : fail++); console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '\n        ' + detail : '')); }
const f = (x, n) => Number(x).toFixed(n === undefined ? 3 : n);
const gauss = seed => R.gaussSource(seed);
const npdf = (x, m, v) => Math.exp(-0.5 * (x - m) * (x - m) / v) / Math.sqrt(2 * Math.PI * v);

/* ── 1. Kalman recursion against brute-force grid Bayes (one spatial dimension: state = height and speed) ──
   Grid over (y, v) with dy = dv·τ, so that the shear y ← y + vτ moves whole cells and is exact on the grid.
   Bet: after 5 predict/update cycles, posterior means agree to 0.05 px and 0.5 px/s; variances and covariance to 1 %.
   Bet: at every cycle the model's F equals −ln(evidence) summed on the grid to 0.002 nats. */
(function () {
  const tau = 0.05, dv = 2, dy = dv * tau, q = 60, Rv = 36, ys = [231, 224, 240, 236, 251];
  const NV = 281, NY = 1500, v0 = -280, y0 = 150;                     // v ∈ [−280, 280], y ∈ [150, 300): far from the walls
  let p = new Float64Array(NY * NV);
  const b = { y: 220, v: 40, Pyy: 64, Pyv: 0, Pvv: 900 };
  for (let i = 0; i < NY; i++) for (let j = 0; j < NV; j++) p[i * NV + j] = npdf(y0 + i * dy, 220, 64) * npdf(v0 + j * dv, 40, 900) * dy * dv;
  const ker = []; for (let k = -40; k <= 40; k++) ker.push(Math.exp(-0.5 * k * dv * k * dv / q)); const ks = ker.reduce((a, c) => a + c, 0);
  let worstF = 0, worstM = 0, worstV = 0, worstP = 0;
  for (const yo of ys) {
    const sh = new Float64Array(NY * NV);                              // shear
    for (let i = 0; i < NY; i++) for (let j = 0; j < NV; j++) { const s = Math.round((v0 + j * dv) * tau / dy), i2 = i + s; if (i2 >= 0 && i2 < NY) sh[i2 * NV + j] += p[i * NV + j]; }
    const pr = new Float64Array(NY * NV);                              // gusts: convolve along v
    for (let i = 0; i < NY; i++) for (let j = 0; j < NV; j++) { const m = sh[i * NV + j]; if (m < 1e-300) continue; for (let k = -40; k <= 40; k++) { const j2 = j + k; if (j2 >= 0 && j2 < NV) pr[i * NV + j2] += m * ker[k + 40] / ks; } }
    let ev = 0; for (let i = 0; i < NY; i++) { const l = npdf(yo, y0 + i * dy, Rv); for (let j = 0; j < NV; j++) { pr[i * NV + j] *= l; ev += pr[i * NV + j]; } }
    for (let i = 0; i < pr.length; i++) pr[i] /= ev; p = pr;
    R.kfMove(b, tau); R.kfDiffuse(b, q); const d = R.kfUpdate(b, yo, Rv);
    let my = 0, mv = 0; for (let i = 0; i < NY; i++) for (let j = 0; j < NV; j++) { my += p[i * NV + j] * (y0 + i * dy); mv += p[i * NV + j] * (v0 + j * dv); }
    let vy = 0, vv = 0, cv = 0; for (let i = 0; i < NY; i++) for (let j = 0; j < NV; j++) { const a = y0 + i * dy - my, c = v0 + j * dv - mv, w = p[i * NV + j]; vy += w * a * a; vv += w * c * c; cv += w * a * c; }
    worstF = Math.max(worstF, Math.abs(d.F + Math.log(ev))); worstM = Math.max(worstM, Math.abs(my - b.y)); worstV = Math.max(worstV, Math.abs(mv - b.v));
    worstP = Math.max(worstP, Math.abs(vy / b.Pyy - 1), Math.abs(vv / b.Pvv - 1), Math.abs(cv / b.Pyv - 1));
  }
  bet('1a Kalman posterior mean equals grid Bayes (≤0.05 px, ≤0.5 px/s)', worstM <= 0.05 && worstV <= 0.5, 'worst |Δμy| = ' + f(worstM, 4) + ' px, |Δμv| = ' + f(worstV, 4) + ' px/s');
  bet('1b Kalman posterior covariance equals grid Bayes (≤1 %)', worstP <= 0.01, 'worst relative difference = ' + f(100 * worstP, 3) + ' %');
  bet('1c F = ½ε²/S + ½ln(2πS) equals −ln p(y) from the grid (≤0.002 nats)', worstF <= 0.002, 'worst |F + ln evidence| = ' + worstF.toExponential(2) + ' nats');
})();

/* ── 2. The Laplace free energy has its minimum at the Kalman posterior mean (predictive coding fixed point) ──
   Bet: gradient descent on laplaceF from the prior mean ends within 0.01 px and 0.05 px/s of the Kalman update. */
(function () {
  const b = { y: 200, v: -50, Pyy: 90, Pyv: 120, Pvv: 1600 }, y = 214, Rv = 49, mu = [b.y, b.v], h = 1e-4;
  for (let it = 0; it < 200000; it++) { const g0 = (R.laplaceF([mu[0] + h, mu[1]], y, b, Rv) - R.laplaceF([mu[0] - h, mu[1]], y, b, Rv)) / (2 * h), g1 = (R.laplaceF([mu[0], mu[1] + h], y, b, Rv) - R.laplaceF([mu[0], mu[1] - h], y, b, Rv)) / (2 * h);
    mu[0] -= 5 * g0; mu[1] -= 5 * g1; }
  const c = Object.assign({}, b); R.kfUpdate(c, y, Rv);
  bet('2  minimum of the Laplace free energy = Kalman posterior mean', Math.abs(mu[0] - c.y) < 0.01 && Math.abs(mu[1] - c.v) < 0.05, 'descent → (' + f(mu[0]) + ', ' + f(mu[1]) + '), Kalman → (' + f(c.y) + ', ' + f(c.v) + ')');
})();

/* ── 3. Covariance in the fog ──
   3a Bet: n prediction steps with no observation reproduce the closed form fogCovariance to relative 1e-9.
   3b Bet: in the running game, the belief covariance at the last step in the fog equals fogCovariance applied to
      the covariance at the last glimpse before it, to relative 1e-9, on every fog crossing of a 120 s game (≥ 40 crossings).
   3c Bet: the closed form matches the variance of 40 000 simulated balls to 3 %. */
(function () {
  const dt = K.DT, q = 80 * 80 * dt, P0 = { Pyy: 30, Pyv: 55, Pvv: 700 }, b = Object.assign({ y: 200, v: 10 }, P0), n = 173;
  for (let i = 0; i < n; i++) { R.kfMove(b, dt); R.kfDiffuse(b, q); if (i === 60) R.kfReflect(b, R.LO); }   // a bounce re-bases the belief and must not change the covariance
  const c = R.fogCovariance(P0, n, q, dt), rel = Math.max(Math.abs(b.Pyy / c.Pyy - 1), Math.abs(b.Pyv / c.Pyv - 1), Math.abs(b.Pvv / c.Pvv - 1));
  bet('3a iterated prediction = closed-form fog covariance (≤1e-9)', rel < 1e-9, 'relative difference ' + rel.toExponential(2));
  const G = R.create({ mode: 'agent', seed: 4, fog: true, sigY: 10, sigA: 80 }); let worst = 0, cross = 0, snap = null, cnt = 0;
  /* (bookkeeping fixed after the first run: a serve starts inside the fog band with the ball at rest, so only crossings entered from outside are counted; the bet is unchanged) */
  for (let i = 0; i < 240 * 120; i++) { const before = { Pyy: G.belief.Pyy, Pyv: G.belief.Pyv, Pvv: G.belief.Pvv }, serves = G.serves, outside = !R.inFog(G) && G.serveTimer === 0; R.step(G); const fog = R.inFog(G) && G.serveTimer === 0;
    if (G.serves !== serves) { snap = null; continue; }
    if (fog && outside) { snap = before; cnt = 0; }
    if (fog && snap) { cnt++; const cf = R.fogCovariance(snap, cnt, G.sigA * G.sigA * dt, dt), r = Math.max(Math.abs(G.belief.Pyy / cf.Pyy - 1), Math.abs(G.belief.Pyv / cf.Pyv - 1), Math.abs(G.belief.Pvv / cf.Pvv - 1)); if (r > worst) worst = r; }
    if (!fog && snap) { cross++; snap = null; } }
  bet('3b in the game, the belief grows in the fog exactly by the process-noise prediction (≤1e-9, ≥40 crossings)', worst < 1e-9 && cross >= 40, cross + ' crossings, worst relative difference ' + worst.toExponential(2));
  const g = gauss(99), N = 40000, m = 240; let sy = 0, syy = 0, sv = 0, svv = 0, syv = 0;
  for (let k = 0; k < N; k++) { let y = Math.sqrt(P0.Pyy) * g(), v = (P0.Pyv / P0.Pyy) * y + Math.sqrt(P0.Pvv - P0.Pyv * P0.Pyv / P0.Pyy) * g();
    for (let i = 0; i < m; i++) { y += v * dt; v += Math.sqrt(q) * g(); } sy += y; syy += y * y; sv += v; svv += v * v; syv += y * v; }
  const c2 = R.fogCovariance(P0, m, q, dt), ey = syy / N - (sy / N) ** 2, evv = svv / N - (sv / N) ** 2, eyv = syv / N - sy * sv / N / N, r2 = Math.max(Math.abs(ey / c2.Pyy - 1), Math.abs(evv / c2.Pvv - 1), Math.abs(eyv / c2.Pyv - 1));
  bet('3c closed-form fog covariance matches 40 000 simulated balls (≤3 %)', r2 < 0.03, 'analytic (' + f(c2.Pyy, 1) + ', ' + f(c2.Pyv, 1) + ', ' + f(c2.Pvv, 1) + '), simulated (' + f(ey, 1) + ', ' + f(eyv, 1) + ', ' + f(evv, 1) + ')');
})();

/* ── 4. Innovation statistics ──
   Collect normalised innovations ε/√S from a long agent game (with paddle hits and bounces).
   4a Bet (trust right): mean of ε²/S within [0.93, 1.07] (dimension of the observation is 1); |mean ε/√S| < 0.05; lag-1 autocorrelation |r| < 0.05.
   4b Bet (assumed precision ×16): mean ε²/S > 2 and lag-1 autocorrelation < −0.1 (over-correction).
   4c Bet (assumed precision ÷16): mean ε²/S < 0.6 and lag-1 autocorrelation > +0.1 (sluggish). */
function innovations(trust, seconds) { const G = R.create({ mode: 'agent', seed: 21, sigY: 12, sigA: 70, trust }); const z = []; let last = null;
  for (let i = 0; i < 240 * seconds; i++) { const s = G.serves; R.step(G); if (G.serves !== s) { last = G.last; z.push(NaN); } if (G.last && G.last !== last) { last = G.last; z.push(last.eps / Math.sqrt(last.S)); } }
  let n = 0, m1 = 0, m2 = 0; for (const x of z) if (!isNaN(x)) { n++; m1 += x; m2 += x * x; } m1 /= n; m2 /= n;
  let c = 0, nc = 0; for (let i = 1; i < z.length; i++) if (!isNaN(z[i]) && !isNaN(z[i - 1])) { c += (z[i] - m1) * (z[i - 1] - m1); nc++; }
  return { n, mean: m1, nis: m2, r1: (c / nc) / (m2 - m1 * m1) }; }
(function () {
  const a = innovations(0, 1500), b = innovations(2, 600), c = innovations(-2, 600);
  bet('4a trust right: innovations consistent and white', a.nis > 0.93 && a.nis < 1.07 && Math.abs(a.mean) < 0.05 && Math.abs(a.r1) < 0.05, a.n + ' glimpses: mean ε²/S = ' + f(a.nis) + ', mean ε/√S = ' + f(a.mean) + ', lag-1 r = ' + f(a.r1));
  bet('4b eyes over-trusted (precision ×16): ε²/S > 2 and innovations anticorrelated', b.nis > 2 && b.r1 < -0.1, 'mean ε²/S = ' + f(b.nis) + ', lag-1 r = ' + f(b.r1));
  bet('4c prediction over-trusted (precision ÷16): ε²/S < 0.6 and innovations correlated', c.nis < 0.6 && c.r1 > 0.1, 'mean ε²/S = ' + f(c.nis) + ', lag-1 r = ' + f(c.r1));
})();

/* ── 5. Reflection handling against simulated bounces ──
   100 000 balls drawn from a Gaussian belief are flown step by step with walls and gusts for T = 2.3 s (several bounces).
   5a Bet: each of 20 histogram bins of the final height matches foldedMass to 0.006.
   5b Bet: mean of the folded prediction within 1 px, s.d. within 2 % (foldedMoments ∘ intercept).
   5c Bet: the paddle position minimising the simulated mean squared miss is within 1.5 px of that mean, and
      E[(y − a)²] = Var + (mean − a)² holds to 1 % at three test positions. */
(function () {
  const dt = K.DT, sigA = 90, q = sigA * sigA * dt, b = { y: 150, v: 310, Pyy: 400, Pyv: 300, Pvv: 6400 }, T = 2.3 + 0.37 * dt, n = Math.floor(T / dt + 1e-9), tau = T - n * dt, N = 100000, g = gauss(5), out = new Float64Array(N);
  const sa = Math.sqrt(b.Pyy), cb = b.Pyv / b.Pyy, sr = Math.sqrt(b.Pvv - b.Pyv * b.Pyv / b.Pyy); let bounces = 0;
  for (let k = 0; k < N; k++) { const e = sa * g(); let u = b.y + e, v = b.v + cb * e + sr * g(); let y = R.fold(u); v *= R.foldSign(u);
    const fly = t => { y += v * t; for (;;) { if (y < R.LO) { y = 2 * R.LO - y; v = -v; bounces++; } else if (y > R.HI) { y = 2 * R.HI - y; v = -v; bounces++; } else break; } };
    for (let i = 0; i < n; i++) { fly(dt); v += Math.sqrt(q) * g(); } fly(tau); out[k] = y; }
  const im = R.intercept(b, T, q, dt), s = Math.sqrt(im.var), fm = R.foldedMoments(im.mean, s); let worst = 0;
  for (let i = 0; i < 20; i++) { const a = R.LO + i * R.L / 20, c = a + R.L / 20; let cnt = 0; for (let k = 0; k < N; k++) if (out[k] >= a && out[k] < c) cnt++; worst = Math.max(worst, Math.abs(cnt / N - R.foldedMass(im.mean, s, a, c))); }
  let m = 0, m2 = 0; for (let k = 0; k < N; k++) { m += out[k]; m2 += out[k] * out[k]; } m /= N; const sd = Math.sqrt(m2 / N - m * m);
  bet('5a folded predictive distribution matches simulated bounces (20 bins, ≤0.006)', worst <= 0.006, 'mean bounces per ball ' + f(bounces / N, 2) + '; worst bin difference ' + f(worst, 4));
  bet('5b folded mean and s.d. match simulation (≤1 px, ≤2 %)', Math.abs(m - fm.mean) <= 1 && Math.abs(sd / Math.sqrt(fm.var) - 1) <= 0.02, 'model ' + f(fm.mean, 2) + ' ± ' + f(Math.sqrt(fm.var), 2) + ' px; simulated ' + f(m, 2) + ' ± ' + f(sd, 2) + ' px (unfolded prediction ' + f(im.mean, 1) + ' ± ' + f(s, 1) + ')');
  let bestA = 0, bestE = Infinity; const msq = a => { let e = 0; for (let k = 0; k < N; k += 4) e += (out[k] - a) * (out[k] - a); return e / (N / 4); };
  for (let a = R.LO; a <= R.HI; a += 0.5) { const e = msq(a); if (e < bestE) { bestE = e; bestA = a; } }
  let idOk = true; const det = []; for (const a of [60, 220, 400]) { const lhs = msq(a), rhs = fm.var + (fm.mean - a) * (fm.mean - a); det.push(f(lhs, 0) + ' vs ' + f(rhs, 0)); if (Math.abs(lhs / rhs - 1) > 0.01) idOk = false; }
  bet('5c the folded mean minimises the expected squared miss (≤1.5 px; identity ≤1 %)', Math.abs(bestA - fm.mean) <= 1.5 && idOk, 'simulated minimiser ' + f(bestA, 1) + ' px, model mean ' + f(fm.mean, 2) + ' px; E[(y−a)²] simulated vs Var+(mean−a)²: ' + det.join('; '));
})();

/* ── 6. The prediction in the running game is calibrated ──
   Agent against the wall, 3000 s. At the start of each approach (just after its own hit, a whole court there and back
   ahead, through the side wall and the bounces) record the predictive distribution; at arrival record where the ball crossed.
   6a Bet: the probability integral transform P(y_T ≤ observed) has mean within [0.47, 0.53] and puts 0.80 ± 0.04 of its mass in [0.1, 0.9] (≥ 800 approaches).
   6b Bet: the predictive s.d. at arrival is smaller than at the start of the approach in ≥ 95 % of approaches ("the band narrows").
   6c Bet: P(out of reach) and P(miss if the paddle stays) always lie in [0, 1], and out-of-reach ≤ stay. */
(function () {
  const G = R.create({ mode: 'agent', seed: 8, sigY: 10, sigA: 80 }); const pit = []; let cur = null, narrowed = 0, total = 0, okP = true;
  for (let i = 0; i < 240 * 3000; i++) { const n0 = G.evBase + G.events.length; R.step(G);
    const A = G.agentPred; if (!(A.pOut >= 0 && A.pOut <= 1 && A.pStay >= 0 && A.pStay <= 1 && A.pOut <= A.pStay + 1e-9)) okP = false;
    for (let j = n0; j < G.evBase + G.events.length; j++) { const e = G.events[j - G.evBase];
      if (e.type === 'hit' || e.type === 'miss') { if (cur) { pit.push(R.foldedMass(cur.u, cur.s, R.LO, e.rec.yInt)); total++; if (e.rec.sdEnd < e.rec.sd0) narrowed++; } cur = e.type === 'hit' ? { u: G.pred.u, s: G.pred.s } : null; } } }
  const mean = pit.reduce((a, c) => a + c, 0) / pit.length, mid = pit.filter(x => x >= 0.1 && x <= 0.9).length / pit.length;
  bet('6a predicted crossing distribution is calibrated in the game', pit.length >= 800 && mean > 0.47 && mean < 0.53 && Math.abs(mid - 0.8) <= 0.04, pit.length + ' approaches: mean PIT ' + f(mean) + ', share in [0.1, 0.9] = ' + f(mid));
  bet('6b the intercept band narrows during the approach (≥95 %)', narrowed / total >= 0.95, narrowed + ' of ' + total);
  bet('6c miss probabilities are probabilities, and out-of-reach ≤ stay', okP, '');
})();

/* ── 7. Tracking error is least at the true precision ──
   Bet: for three settings of (noise, gusts), over trust −3…3 in steps of 0.5, the least RMS error is at trust 0,
   and the error at trust ±2 is at least 3 % above it. Also the belief's step size per glimpse (jitter) rises with trust.
   CHANGED after the first run: the sample was 30 episodes (90 simulated seconds), and with it the minimum fell at trust +0.5 in one
   setting, by 0.2 % (7.379 against 7.397 px). The optimum at the true precision is a statement about the expected error, so the
   sample was raised to 150 episodes (450 s), on the page as well. The bet itself (minimum at trust 0; ≥3 % worse at ±2) is unchanged.
   The first run also exposed a real defect: glimpses near a wall were assigned to the nearest mirror image, which biased the speed
   estimate when noise was high (minimum at ×4 for noise 30). The model was changed so that the agent hears each bounce and the
   filter is exact; the bet was not loosened. */
(function () {
  const trusts = []; for (let t = -3; t <= 3.01; t += 0.5) trusts.push(t); let ok = true, okJ = true; const det = [];
  for (const [sy, sa] of [[10, 50], [30, 40], [6, 160]]) { const r = R.trackingExperiment({ sigY: sy, sigA: sa, seed: 7, trusts, episodes: 150, seconds: 3 }), best = r.reduce((p, c) => c.rms < p.rms ? c : p), at = t => r.find(x => x.trust === t);
    if (best.trust !== 0 || at(2).rms < 1.03 * best.rms || at(-2).rms < 1.03 * best.rms) ok = false; if (!(at(2).jitter > at(0).jitter && at(0).jitter > at(-2).jitter)) okJ = false;
    det.push('noise ' + sy + ', gusts ' + sa + ': rms ' + f(at(-2).rms, 2) + ' / ' + f(at(0).rms, 2) + ' / ' + f(at(2).rms, 2) + ' px at ÷16 / true / ×16; jitter ' + f(at(-2).jitter, 2) + ' / ' + f(at(0).jitter, 2) + ' / ' + f(at(2).jitter, 2)); }
  bet('7a tracking error minimal at the true precision, ≥3 % worse at ÷16 and ×16', ok, det.join('\n        '));
  bet('7b belief jitter per glimpse rises with trust in the eyes', okJ, '');
})();

/* ── 8. Physics: determinism, frame-rate independence, no tunnelling ──
   8a Bet: two games with the same seed give identical states and event logs after 60 s; a different seed differs.
   8b Bet: advancing by 1/60 s, 1/144 s or irregular frame times gives exactly the same state at the same step count.
   8c Bet: with the horizontal speed forced to 3 × the game's maximum and violent gusts, over 300 s the ball is never outside the
      court or beyond a paddle plane, every miss has |offset| > reach and every hit |offset| ≤ reach, and the number of
      direction reversals equals the number of hit + wall events. */
(function () {
  const sig = G => [G.step, G.bx, G.by, G.bv, G.vx, G.pr, G.pl, G.belief.y, G.belief.Pyy, G.score.hits, G.score.misses, G.evBase + G.events.length].join(',');
  const run = seed => { const G = R.create({ mode: 'agent', seed, fog: true, sigY: 14, sigA: 90 }); for (let i = 0; i < 240 * 60; i++) R.step(G); return sig(G); };
  bet('8a deterministic by seed', run(3) === run(3) && run(3) !== run(4), '');
  const target = 240 * 20, adv = dts => { const G = R.create({ mode: 'agent', seed: 6, fog: true, sigA: 90 }); let i = 0; while (G.step < target - 30) R.advance(G, dts[i++ % dts.length]); while (G.step < target) R.step(G); return sig(G); };
  const s60 = adv([1 / 60]), s144 = adv([1 / 144]), sirr = adv([0.004, 0.031, 0.016, 0.009, 0.05, 0.0167]);
  bet('8b independent of frame rate (60 Hz, 144 Hz, irregular)', s60 === s144 && s60 === sirr, '');
  let okIn = true, okEv = true, rev = 0, evs = 0, hits = 0, misses = 0; const G = R.create({ mode: 'versus', seed: 12, sigA: 200, sigY: 5, matchTo: 0 });   // matchTo: 0 added when matches gained an end (first to K.MATCH); the bet is unchanged
  for (let i = 0; i < 240 * 300; i++) { G.humanTarget = G.by + ((i >> 9) % 2 ? 30 : -30) * ((i >> 12) % 3 === 0 ? 3 : 1); G.vx = Math.sign(G.vx) * 3 * K.VXMAX; const vx0 = G.vx, n0 = G.evBase + G.events.length, sv = G.serves; R.step(G);
    if (G.bx < K.PL - 1e-9 || G.bx > K.PR + 1e-9 || G.by < R.LO - 1e-9 || G.by > R.HI + 1e-9) okIn = false;
    for (let j = n0; j < G.evBase + G.events.length; j++) { const e = G.events[j - G.evBase]; if (e.type === 'hit') { hits++; evs++; if (Math.abs(e.off) > K.HALF + K.R) okEv = false; } if (e.type === 'miss') { misses++; if (Math.abs(e.off) <= K.HALF + K.R) okEv = false; } if (e.type === 'wall') evs++; }
    if (G.serves === sv && Math.sign(G.vx) !== Math.sign(vx0)) rev++; }
  bet('8c no tunnelling at 3 × maximum speed (' + 3 * K.VXMAX + ' px/s, ' + f(3 * K.VXMAX * K.DT, 1) + ' px per step)', okIn && okEv && rev === evs && hits > 100 && misses > 10, hits + ' hits, ' + misses + ' misses, ' + rev + ' reversals for ' + evs + ' hit/wall events');
})();

/* ── 9. What the page says the agent does ──
   9a Bet: with default settings the agent, alone against the wall for 600 s, returns ≥ 97 % of balls.
   9b Bet: in fog, the belief s.d. just before the first glimpse after the fog is on average ≥ 2 × the median s.d. before ordinary glimpses,
      and the free energy of that first glimpse is on average higher than that of ordinary glimpses.
   9c Bet: with trust set to ×64 and noise 30 the paddle's path is longer (it trembles): mean |paddle speed| ≥ 1.3 × that with trust right, same seed.
   9d Bet: the coach's sentence for a constructed fog record reports the distance moved (61 px). */
(function () {
  let G = R.create({ mode: 'agent', seed: 2 }); for (let i = 0; i < 240 * 600; i++) R.step(G);
  bet('9a agent returns ≥97 % of balls at default settings', G.score.hits / (G.score.hits + G.score.misses) >= 0.97, G.score.hits + ' hits, ' + G.score.misses + ' misses');
  G = R.create({ mode: 'agent', seed: 2, fog: true, sigA: 80 }); const sdR = [], FR = [], sdO = [], FO = []; let last = null;
  for (let i = 0; i < 240 * 600; i++) { const n0 = G.evBase + G.events.length; R.step(G); let re = false; for (let j = n0; j < G.evBase + G.events.length; j++) if (G.events[j - G.evBase].type === 'reappear') re = true;
    if (G.last && G.last !== last) { last = G.last; (re ? sdR : sdO).push(last.sdPrior); (re ? FR : FO).push(last.F); } }
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  bet('9b belief is wider and free energy higher at the first glimpse after fog', avg(sdR) >= 2 * med(sdO) && avg(FR) > avg(FO), sdR.length + ' reappearances: mean s.d. ' + f(avg(sdR), 1) + ' px vs median ' + f(med(sdO), 1) + ' px; mean F ' + f(avg(FR), 2) + ' vs ' + f(avg(FO), 2) + ' nats');
  const travel = trust => { const g = R.create({ mode: 'agent', seed: 5, sigY: 30, sigA: 40, trust }); let s = 0; for (let i = 0; i < 240 * 300; i++) { R.step(g); s += Math.abs(g.agentU || 0); } return s / (240 * 300); };
  const t0 = travel(0), t3 = travel(3);
  bet('9c over-trusting noisy eyes makes the paddle tremble (≥1.3 × mean speed)', t3 >= 1.3 * t0, 'mean |paddle speed| ' + f(t3, 1) + ' px/s at ×64 vs ' + f(t0, 1) + ' px/s when right');
  const s = R.describe({ hit: false, missBy: 70, tPad: 0, tPred: 0.5, fog: { done: true, yIn: 100, yOut: 161, padOut: 110, predOut: 150 } }, 4);
  bet('9d coach sentence computed from the play', /followed the last seen position; the ball had moved 61 px further/.test(s) && /11 px/.test(s), s);
})();

/* ── 10. The dish demonstration: does the stated rule really learn? ──
   The rule's constants (block length, perturbation size, step size) were tuned on seeds 100–139. The bet below was then
   written, and is tested on seeds 1–30, which were not used for tuning.
   Bet 10a: with predictable feedback after hits, mean rally length in the last 1500 balls is ≥ 4 × that in the first 1500, and rises in ≥ 27 of 30 runs.
   Bet 10b: in the control (random feedback always), mean rally length in the last bin is < 2 × that in the first bin.
   Bet 10c: final mean rally length with predictable feedback ≥ 4 × the control's.
   Bet 10d: mean surprise per ball falls by ≥ 25 % with predictable feedback and changes by < 5 % in the control. */
(function () {
  const d = R.dishStudy({ seeds: 30, seed: 1 }), nb = d.stimulus.mean.length, s0 = d.stimulus.mean[0], s1 = d.stimulus.mean[nb - 1], c0 = d.control.mean[0], c1 = d.control.mean[nb - 1], up = d.stimulus.runs.filter(r => r.bins[nb - 1] > r.bins[0]).length;
  bet('10a rally length rises under the stated rule (≥4 ×, ≥27/30 runs)', s1 >= 4 * s0 && up >= 27, 'mean rally ' + f(s0, 2) + ' → ' + f(s1, 2) + '; rose in ' + up + ' of 30 runs');
  bet('10b control does not learn (<2 ×)', c1 < 2 * c0, 'mean rally ' + f(c0, 2) + ' → ' + f(c1, 2));
  bet('10c predictable feedback beats control (≥4 ×)', s1 >= 4 * c1, f(s1, 2) + ' vs ' + f(c1, 2));
  const S0 = d.stimulus.surprise[0], S1 = d.stimulus.surprise[nb - 1], C0 = d.control.surprise[0], C1 = d.control.surprise[nb - 1];
  bet('10d surprise falls with predictable feedback (≥25 %), not in the control (<5 %)', S1 <= 0.75 * S0 && Math.abs(C1 / C0 - 1) < 0.05, 'surprise per ball ' + f(S0, 2) + ' → ' + f(S1, 2) + '; control ' + f(C0, 2) + ' → ' + f(C1, 2));
})();

/* ── 11. Skill levels and the match (added for "You against the agent") ──
   The bets below were written before the levels' parameters were chosen; the parameters (K.SKILL) were then set so that the
   bets hold, and the opponent script was not altered afterwards. The opponent is a scripted, human-like follower, not a person:
   it sees the ball where the screen draws it (true height plus the game's sensory noise), reacts 0.2 s late (48 steps), moves its
   paddle at no more than 600 px/s, and simply tracks the visible ball. Default settings (noise 10, gusts 50, no fog).
   Matches are first to K.MATCH points; 60 seeded matches per level (seeds 1–60).
   11a Bet (Club, the default against the agent): the follower wins between 25 % and 60 % of all points.
   11b Bet (Master): the agent wins ≥ 85 % of points and ≥ 90 % of matches.
   11c Bet (Novice): the follower wins ≥ 65 % of points and ≥ 75 % of matches.
   11d Bet: every match ends with exactly one side on K.MATCH and the other below it; after the end the state does not change in
       1000 further steps; a 'match' event names the winner.
   11e Bet: Master is the model as it was (u_max 220 px/s, noise × 1, no delay), and create() without a skill gives Master.
   11f Bet (delay is exact): at every step of a Club game the target the reflex acted on equals the target the agent's prediction
       gave exactly `delay` steps earlier (difference 0), and the paddle never moves faster than the level's u_max (≤ 1e-9).
   History, as it came out. First parameters tried (Novice 110 px/s, Club 160 px/s, first to 7): 11a FAILED (16.7 % to the follower) and
   11c FAILED (44.4 %). After a scan on seeds 101–130, which this test does not use (Novice 70, Club 110, first to 5): 11a passed (42.8 %) and
   11c FAILED by a hair (64.9 % against the bet of 65 %; 49 of 60 matches). The bet was kept and Novice's top speed lowered to 60 px/s.
   The scan also showed that the top speed does most of the work: noise and delay at these sizes move the share by a few points only.
   11g Bet: the agent's glimpses have s.d. = noise × σ_y (within 5 %) and the assumed sensory variance equals (noise × σ_y)² at trust 0. */
function follower(G) { const hist = []; let hp = K.H / 2; return () => { hist.push(G.by + (G.seenOff || 0)); const seen = hist.length > 48 ? hist[hist.length - 49] : K.H / 2; if (hist.length > 200) hist.splice(0, 100);
  const m = 600 * K.DT; hp += Math.max(-m, Math.min(m, seen - hp)); hp = Math.max(K.HALF, Math.min(K.H - K.HALF, hp)); G.humanTarget = hp; }; }
function matches(skill, n) { let you = 0, agent = 0, wonYou = 0, okEnd = true, frozen = true, named = true, steps = 0;
  for (let seed = 1; seed <= n; seed++) { const G = R.create({ mode: 'versus', seed, skill }), f = follower(G); let i = 0;
    while (!G.over && i < 240 * 1200) { f(); R.step(G); i++; } steps += i;
    const a = G.score.you, b = G.score.agent; you += a; agent += b; if (a > b) wonYou++;
    if (!G.over || Math.max(a, b) !== K.MATCH || Math.min(a, b) >= K.MATCH || G.over !== (a > b ? 'you' : 'agent')) okEnd = false;
    if (!G.events.some(e => e.type === 'match' && e.winner === G.over)) named = false;
    const sig = [G.step, G.bx, G.by, G.pl, G.pr, a, b].join(','); for (let k = 0; k < 1000; k++) { f(); R.step(G); } if (sig !== [G.step, G.bx, G.by, G.pl, G.pr, G.score.you, G.score.agent].join(',')) frozen = false; }
  return { you, agent, share: you / (you + agent), wonYou, n, okEnd, frozen, named, secs: steps * K.DT / n }; }
(function () {
  const N = 60, c = matches('club', N), m = matches('master', N), v = matches('novice', N);
  const line = r => 'follower ' + r.you + ' points, agent ' + r.agent + ' (' + f(100 * r.share, 1) + ' % to the follower); follower won ' + r.wonYou + ' of ' + r.n + ' matches; mean match ' + f(r.secs, 0) + ' s';
  bet('11a Club: the scripted follower wins 25–60 % of points', c.share >= 0.25 && c.share <= 0.60, line(c));
  bet('11b Master: the agent wins ≥85 % of points and ≥90 % of matches', 1 - m.share >= 0.85 && (N - m.wonYou) / N >= 0.9, line(m));
  bet('11c Novice: the follower wins ≥65 % of points and ≥75 % of matches', v.share >= 0.65 && v.wonYou / N >= 0.75, line(v));
  bet('11d every match ends at ' + K.MATCH + ', names its winner and then stands still', [c, m, v].every(r => r.okEnd && r.frozen && r.named), '');
  const M = K.SKILL.master, G0 = R.create({ mode: 'versus', seed: 3 });
  bet('11e Master is the full model and is the default of create()', M.uMax === 220 && M.noise === 1 && M.delay === 0 && G0.skill === 'master', 'master: u_max ' + M.uMax + ' px/s, noise × ' + M.noise + ', delay ' + M.delay + ' steps');
  const G = R.create({ mode: 'versus', seed: 9, skill: 'club' }), fo = follower(G), sk = K.SKILL.club, tg = []; let worst = 0, vmax = 0, checked = 0;
  for (let i = 0; i < 240 * 120 && !G.over; i++) { fo(); const p0 = G.pr; tg.push(G.agentPred.target); R.step(G); if (G.over) break;
    if (tg.length > sk.delay) { worst = Math.max(worst, Math.abs(G.agentActed - tg[tg.length - 1 - sk.delay])); checked++; } vmax = Math.max(vmax, Math.abs(G.pr - p0) / K.DT); }
  bet('11f the reflex acts on the prediction held `delay` steps earlier, exactly, and respects u_max', worst === 0 && checked > 1000 && vmax <= sk.uMax + 1e-9, 'club: delay ' + sk.delay + ' steps (' + f(1000 * sk.delay * K.DT, 0) + ' ms), ' + checked + ' steps checked, worst difference ' + worst + ' px; fastest paddle ' + f(vmax, 1) + ' px/s for u_max ' + sk.uMax);
  const H = R.create({ mode: 'agent', seed: 5, skill: 'novice' }), nz = K.SKILL.novice.noise; let s2 = 0, n = 0, last = null;
  for (let i = 0; i < 240 * 400; i++) { const y = H.by; R.step(H); if (H.last && H.last !== last && H.step % K.OBS === 0 && H.serveTimer === 0) { last = H.last; const e = last.yobs - H.by; s2 += e * e; n++; } }
  const sd = Math.sqrt(s2 / n);
  bet('11g the level\'s sensory noise is real and the assumed precision matches it', Math.abs(sd / (nz * H.sigY) - 1) < 0.05 && Math.abs(R.assumedR(H) - nz * nz * H.sigY * H.sigY) < 1e-9, 'novice: glimpse s.d. ' + f(sd, 2) + ' px for ' + nz + ' × ' + H.sigY + ' px; assumed variance ' + f(R.assumedR(H), 1) + ' px²');
})();

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
