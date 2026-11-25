// Checks of simulations/living_ink_v2.html. Each bet (the pass threshold) is written in the test name and was fixed
// before the first run unless a comment says otherwise. Run: node simulations/tests/living_ink_v2.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'living_ink_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, console };
vm.runInNewContext(src, sandbox); const M = sandbox.module.exports;
let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const f = (x, d = 4) => (typeof x === 'number' ? x.toFixed(d) : String(x));

// 0. Structure
ok('model block has no DOM access (bet: no "document", no "getElementById")', !/document\.|getElementById|querySelector/.test(src));
{ const a = M.rng(9), b = M.rng(9); let same = true; for (let i = 0; i < 100; i++) if (a() !== b()) same = false; ok('seeded generator replays exactly (bet: identical)', same); }

// 1. Shapes: gradient = finite difference of ℑ; density integrates to 1; closed forms agree with quadrature
for (const kind of ['one', 'two', 'ring']) {
  const sh = M.shape(kind), r = M.rng(11); let e = 0;
  for (let k = 0; k < 400; k++) { const x = (r() - 0.5) * 20, y = (r() - 0.5) * 14, h = 1e-5; sh.grad(x, y); const g0 = sh.G[0], g1 = sh.G[1];
    e = Math.max(e, Math.abs(g0 - (sh.I(x + h, y) - sh.I(x - h, y)) / (2 * h)), Math.abs(g1 - (sh.I(x, y + h) - sh.I(x, y - h)) / (2 * h))); }
  ok(`${kind}: closed-form gradient of surprisal equals finite difference (bet: < 1e-5)`, e < 1e-5, e.toExponential(2));
  const qd = M.quadMoments(sh);
  ok(`${kind}: exp(−ℑ) integrates to 1 by quadrature (bet: |mass − 1| < 1e-4)`, Math.abs(qd.mass - 1) < 1e-4, f(qd.mass, 6));
  if (sh.exact.cov) ok(`${kind}: closed-form covariance equals quadrature (bet: < 1e-3)`, Math.max(...sh.exact.cov.map((c, i) => Math.abs(c - qd.cov[i]))) < 1e-3, qd.cov.map(c => f(c)).join(' '));
  if (sh.exact.h !== undefined) ok(`${kind}: entropy ln(2πe)+½ln|Σ| equals −∫p ln p by quadrature (bet: < 1e-4)`, Math.abs(sh.exact.h - qd.h) < 1e-4, `${f(sh.exact.h, 5)} vs ${f(qd.h, 5)}`);
  const b = M.binnedSteady(sh);
  ok(`${kind}: steady state lies inside the dish (bet: mass outside < 1e-4)`, 1 - b.massInDish < 1e-4, (1 - b.massInDish).toExponential(2));
}
ok('erf(1) (bet: within 2e-7 of 0.8427007929)', Math.abs(M.erf(1) - 0.8427007929) < 2e-7);

// 2. Passive water: mean squared displacement = 4Γt (free space)
{ const s = M.createSim({ N: 4000, mode: 'passive', gamma: 0.8, walls: false, seed: 1 }); M.drop(s, 0, 0, 4000); M.run(s, 500);
  const st = M.stats(s), th = 4 * 0.8 * 5;
  ok('passive: <|x − x0|²> = 4Γt at t = 5, Γ = 0.8 (bet: within 5%)', Math.abs(st.msd / th - 1) < 0.05, `${f(st.msd)} vs ${f(th)}`);
  ok('passive: model reports 4∫Γdt = 16 (bet: < 1e-9)', Math.abs(st.fourGammaT - th) < 1e-9, f(st.fourGammaT, 10)); }

// 3. Passive water: binned entropy follows the Gaussian prediction, and that prediction tends to ln(2πeσ²)
{ const s = M.createSim({ N: 12000, mode: 'passive', gamma: 1, seed: 2 }); M.drop(s, 0, 0, 12000); let worst = 0, prev = -1, mono = true, out = [];
  for (const t of [0.5, 1, 2, 4]) { M.run(s, Math.round((t - s.t) / M.DT)); const st = M.stats(s), th = M.passiveTheory(s); worst = Math.max(worst, Math.abs(st.H - th.H)); out.push(`t=${t}: ${f(st.H, 3)}/${f(th.H, 3)}`); if (th.H < prev) mono = false; prev = th.H; }
  ok('passive: measured bin entropy equals the reflected-Gaussian prediction at t = 0.5, 1, 2, 4 (bet: within 0.04 nats)', worst < 0.04, out.join('  '));
  const th = M.passiveTheory(s);
  ok('passive: σ² = σ0² + 2Γt (bet: σ² = 8.25 at t = 4, < 1e-9)', Math.abs(th.sigma2 - 8.25) < 1e-9, f(th.sigma2, 10));
  ok('passive: binned prediction is within 0.03 nats of ln(2πeσ²) once σ² ≥ 4 and the walls are far', Math.abs(th.H - th.hGauss) < 0.03, `${f(th.H)} vs ${f(th.hGauss)}`);
  ok('passive: predicted entropy rises monotonically (bet: true)', mono);
  // long run: tends to the maximum ln(640)
  // (run settings changed before any result was seen, to shorten the run: Γ = 3 for 100 time units gives the same Γt = 300)
  s.gamma = 3; M.run(s, 10000); const st = M.stats(s), th2 = M.passiveTheory(s);
  ok('passive with walls: prediction tends to ln 640 = 6.4615 (bet: within 1e-3 once Γt ≈ 304)', Math.abs(th2.H - Math.log(640)) < 1e-3, f(th2.H, 5));
  ok('passive with walls: measured entropy rises to ln 640 (bet: within 0.06 nats; plug-in bias ≈ −0.027)', Math.abs(st.H - Math.log(640)) < 0.06, `${f(st.H)} (bias estimate ${f(st.bias)})`); }
{ const out = new Float64Array(20); M.axisMasses(3.3, 2.7, 10, 20, out); const sum = out.reduce((a, b) => a + b, 0);
  ok('method of images conserves probability (bet: |Σ − 1| < 1e-6)', Math.abs(sum - 1) < 1e-6, sum.toExponential(8)); }

// 4. Same noise in both modes
{ const a = M.createSim({ N: 500, mode: 'passive', seed: 3, walls: false }), b = M.createSim({ N: 500, mode: 'self', q: 1.3, seed: 3, walls: false });
  M.drop(a, 5, 5, 500); M.drop(b, 5, 5, 500); const x0 = Array.from(b.x), y0 = Array.from(b.y); M.step(a); M.step(b); let e = 0; const out = [0, 0];
  for (let i = 0; i < 500; i++) { M.flow(b.shape, b.gamma, b.q, x0[i], y0[i], out); e = Math.max(e, Math.abs(b.x[i] - a.x[i] - out[0] * M.DT), Math.abs(b.y[i] - a.y[i] - out[1] * M.DT)); }
  ok('same seed: after one step the two modes differ by exactly flow × dt (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  M.run(a, 200); M.run(b, 200); let d = 0; for (let i = 0; i < 500; i++) d = Math.max(d, Math.abs(a.wx[i] - b.wx[i]), Math.abs(a.wy[i] - b.wy[i]));
  ok('same seed: accumulated fluctuations identical in both modes after 201 steps (bet: exactly 0)', d === 0, String(d));
  const sb = M.stats(b); ok('self-organising: summed fluctuations still obey <|w|²> = 4Γt (bet: within 12% with 500 particles)', Math.abs(sb.noiseMsd / sb.fourGammaT - 1) < 0.12, `${f(sb.noiseMsd)} vs ${f(sb.fourGammaT)}`); }

// 5. Ornstein–Uhlenbeck case: stationary covariance is Σ whatever q
const Sig = [5, 1.5, 2.5];
function eulerCov(gamma, q, dt) { // exact stationary covariance of the Euler scheme, by iterating S ← (I − A dt) S (I − A dt)ᵀ + 2Γ dt
  const det = 5 * 2.5 - 2.25, P = [[2.5 / det, -1.5 / det], [-1.5 / det, 5 / det]];
  const A = [[gamma * P[0][0] + q * P[1][0], gamma * P[0][1] + q * P[1][1]], [-q * P[0][0] + gamma * P[1][0], -q * P[0][1] + gamma * P[1][1]]];
  const B = [[1 - A[0][0] * dt, -A[0][1] * dt], [-A[1][0] * dt, 1 - A[1][1] * dt]]; let S = [[5, 1.5], [1.5, 2.5]];
  for (let k = 0; k < 200000; k++) { const T = [[B[0][0] * S[0][0] + B[0][1] * S[1][0], B[0][0] * S[0][1] + B[0][1] * S[1][1]], [B[1][0] * S[0][0] + B[1][1] * S[1][0], B[1][0] * S[0][1] + B[1][1] * S[1][1]]];
    S = [[T[0][0] * B[0][0] + T[0][1] * B[0][1] + 2 * gamma * dt, T[0][0] * B[1][0] + T[0][1] * B[1][1]], [T[1][0] * B[0][0] + T[1][1] * B[0][1], T[1][0] * B[1][0] + T[1][1] * B[1][1] + 2 * gamma * dt]]; }
  return [S[0][0], S[0][1], S[1][1]]; }
{ // continuous-time Lyapunov identity AΣ + ΣAᵀ = 2Γ for A = (Γ − Q)Σ⁻¹: algebraic, any q
  let e = 0; for (const q of [0, 1, 3, -2]) { const g = 1.3, det = 10.25, P = [[2.5 / det, -1.5 / det], [-1.5 / det, 5 / det]], S = [[5, 1.5], [1.5, 2.5]];
    const Mx = [[g, q], [-q, g]]; const A = [[Mx[0][0] * P[0][0] + Mx[0][1] * P[1][0], Mx[0][0] * P[0][1] + Mx[0][1] * P[1][1]], [Mx[1][0] * P[0][0] + Mx[1][1] * P[1][0], Mx[1][0] * P[0][1] + Mx[1][1] * P[1][1]]];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { let v = 0; for (let k = 0; k < 2; k++) v += A[i][k] * S[k][j] + S[i][k] * A[j][k]; e = Math.max(e, Math.abs(v - (i === j ? 2 * g : 0))); } }
  ok('OU: Lyapunov equation AΣ + ΣAᵀ = 2Γ holds for every q tried (bet: < 1e-12)', e < 1e-12, e.toExponential(2)); }
const steady = {}; // measured steady-state summaries per q, reused below
for (const q of [0, 1, 3]) {
  const s = M.createSim({ N: 6000, mode: 'self', gamma: 1, q, walls: false, seed: 7 }); M.drop(s, 5, 5, 6000); M.run(s, 2500);
  const acc = [0, 0, 0]; let L = 0, H = 0, I = 0; const snaps = 20;
  for (let k = 0; k < snaps; k++) { M.run(s, 200); const st = M.stats(s); st.cov.forEach((c, i) => { acc[i] += c / snaps; }); L += st.turning / snaps; H += st.H / snaps; I += st.meanSurprisal / snaps; }
  steady[q] = { cov: acc, L, H, I };
  const eu = eulerCov(1, q, M.DT);
  ok(`OU q=${q}: Euler scheme's own stationary covariance is within 0.08 of Σ (bet)`, Math.max(...eu.map((c, i) => Math.abs(c - Sig[i]))) < 0.08, eu.map(c => f(c)).join(' '));
  ok(`OU q=${q}: measured stationary covariance equals Σ = [5, 1.5, 2.5] (bet: each entry within 0.12)`, Math.max(...acc.map((c, i) => Math.abs(c - Sig[i]))) < 0.12, acc.map(c => f(c)).join(' '));
}
ok('OU: covariance unchanged as q goes 0 → 3 (bet: entries differ by < 0.15)', Math.max(...steady[0].cov.map((c, i) => Math.abs(c - steady[3].cov[i]))) < 0.15, steady[0].cov.map((c, i) => f(c - steady[3].cov[i])).join(' '));
{ const s = M.createSim({ N: 6000, mode: 'self', gamma: 3, q: 0, walls: false, seed: 8 }); M.drop(s, 5, 5, 6000); M.run(s, 1500); const acc = [0, 0, 0];
  for (let k = 0; k < 20; k++) { M.run(s, 100); M.stats(s).cov.forEach((c, i) => { acc[i] += c / 20; }); }
  ok('OU: tripling the noise Γ leaves the stationary covariance at Σ (bet: each entry within 0.15)', Math.max(...acc.map((c, i) => Math.abs(c - Sig[i]))) < 0.15, acc.map(c => f(c)).join(' ')); }

// 6. Mean turning E[x ∧ f] = 2q
{ let worst = 0; const out = []; for (const q of [0, 1, 3]) { worst = Math.max(worst, Math.abs(steady[q].L - 2 * q) - 0.05 * 2 * q); out.push(`q=${q}: ${f(steady[q].L, 3)}`); }
  ok('OU: mean turning <x ∧ f> = 2q (bet: |error| < 0.05 + 5% of 2q)', worst < 0.05, out.join('  '));
  const slope = (steady[3].L - steady[0].L) / 3; ok('OU: turning is proportional to q with slope 2 (bet: 2 ± 0.1)', Math.abs(slope - 2) < 0.1, f(slope, 3));
  // independent estimate from the path itself: mean of (x ∧ Δx)/dt
  const s = M.createSim({ N: 4000, mode: 'self', gamma: 1, q: 2, walls: false, seed: 12 }); M.drop(s, 0, 0, 4000, 2); M.run(s, 1500); let a = 0; const K = 1500;
  for (let k = 0; k < K; k++) { const x = Float64Array.from(s.x), y = Float64Array.from(s.y); M.step(s); let b = 0; for (let i = 0; i < 4000; i++) b += x[i] * (s.y[i] - y[i]) - y[i] * (s.x[i] - x[i]); a += b / 4000 / M.DT / K; }
  ok('OU q=2: angular momentum measured from the paths, <x ∧ Δx>/dt = 2q = 4 (bet: within 0.25)', Math.abs(a - 4) < 0.25, f(a, 3)); }

// 7. Non-Gaussian steady states: histogram matches p*, with and without solenoidal flow; turning = 2q
for (const kind of ['two', 'ring']) for (const q of [0, 2]) {
  const s = M.createSim({ N: 12000, mode: 'self', gamma: 1, q, shape: kind, seed: 21 }); M.drop(s, 0, 3, 12000, 1.5); M.run(s, 4000);
  const ref = M.binnedSteady(M.shape(kind)); const cnt = new Float64Array(640); let L = 0; const snaps = 10;
  for (let k = 0; k < snaps; k++) { M.run(s, 300); const st = M.stats(s); for (let i = 0; i < 640; i++) cnt[i] += st.counts[i]; L += st.turning / snaps; }
  let tot = 0; cnt.forEach(c => { tot += c; }); let kl = 0, H = 0; for (let i = 0; i < 640; i++) if (cnt[i]) { const p = cnt[i] / tot; kl += p * Math.log(p / ref.p[i]); H -= p * Math.log(p); }
  ok(`${kind} q=${q}: histogram of ink matches p* (bet: KL < 0.02 nats)`, kl < 0.02, f(kl));
  ok(`${kind} q=${q}: measured entropy equals entropy of binned p* (bet: within 0.05 nats)`, Math.abs(H - ref.H) < 0.05, `${f(H)} vs ${f(ref.H)}`);
  ok(`${kind} q=${q}: mean turning <x ∧ f> = 2q (bet: within 0.05 + 5% of 2q)`, Math.abs(L - 2 * q) < 0.05 + 0.1 * q, f(L, 3));
}
{ // itinerancy: ink dropped in one lobe ends up shared between both
  const s = M.createSim({ N: 3000, mode: 'self', gamma: 1, q: 0, shape: 'two', seed: 22 }); M.drop(s, 5, 5, 3000); M.run(s, 300);
  let early = 0; for (let i = 0; i < 3000; i++) if (s.x[i] < 0) early++; M.run(s, 14700); let late = 0; for (let i = 0; i < 3000; i++) if (s.x[i] < 0) late++;
  ok('two basins: ink dropped at (5,5) starts in the right-hand basin (bet: < 15% on the left at t = 3)', early / 3000 < 0.15, f(early / 3000, 3));
  ok('two basins: by t = 150 it is shared between the basins (bet: left fraction 0.5 ± 0.05)', Math.abs(late / 3000 - 0.5) < 0.05, f(late / 3000, 3)); }

// 8. Entropy is the long-run average of surprisal (eq. 3.1)
{ const h = M.reference('one').h, hb = M.reference('one').binned.H;
  ok('reference: h = ln(2πe) + ½ ln|Σ| = 4.0015 (bet: < 1e-4)', Math.abs(h - (Math.log(2 * Math.PI * Math.E) + 0.5 * Math.log(10.25))) < 1e-4, f(h, 5));
  ok('OU q=1: ensemble mean of surprisal equals h (bet: within 0.03 nats)', Math.abs(steady[1].I - h) < 0.03, `${f(steady[1].I)} vs ${f(h)}`);
  ok('OU q=1: measured bin entropy equals entropy of binned p* (bet: within 0.05 nats)', Math.abs(steady[1].H - hb) < 0.05, `${f(steady[1].H)} vs ${f(hb)}`);
  ok('binning with unit-area bins shifts the Gaussian entropy by less than 0.05 nats (bet)', Math.abs(hb - h) < 0.05, f(hb - h));
  const s = M.createSim({ N: 1, mode: 'self', gamma: 1, q: 1, walls: false, seed: 31 }); M.drop(s, 0, 0, 1); M.run(s, 2000); let a = 0; const K = 400000;
  for (let k = 0; k < K; k++) { M.step(s); a += s.shape.I(s.x[0], s.y[0]) / K; }
  ok('OU: surprisal averaged along ONE path for 4000 time units equals h (bet: within 0.1 nats)', Math.abs(a - h) < 0.1, `${f(a)} vs ${f(h)}`);
  const s2 = M.createSim({ N: 2000, mode: 'self', gamma: 1, q: 1, seed: 32 }); M.drop(s2, 5, 5, 2000); M.run(s2, 5000); const ps = M.pathSurprisal(s2);
  ok('OU: 64 paths averaged over the 30-unit window agree with h (bet: within 0.15 nats)', Math.abs(ps.many - h) < 0.15 && Math.abs(ps.span - 30) < 1e-6, `${f(ps.many)} vs ${f(h)} over ${f(ps.span, 1)}`);
  let direct = 0; for (let k = 0; k < 3000; k++) direct += s2.ringA[k] / 3000;
  ok('running-window sum equals a direct mean of the stored window (bet: < 1e-9)', Math.abs(direct - ps.many) < 1e-9, Math.abs(direct - ps.many).toExponential(2)); }

// 9. Bounded versus unbounded
{ const p = M.createSim({ N: 6000, mode: 'passive', gamma: 1, seed: 3 }), q = M.createSim({ N: 6000, mode: 'self', gamma: 1, q: 0, seed: 3 }); M.drop(p, 5, 5, 6000); M.drop(q, 5, 5, 6000);
  const hs = [], hp = []; for (let k = 0; k < 3; k++) { M.run(p, 2000); M.run(q, 2000); hs.push(M.stats(q).H); hp.push(M.stats(p).H); }
  ok('self-organising: entropy stays put at t = 20, 40, 60 (bet: spread < 0.06 nats)', Math.max(...hs) - Math.min(...hs) < 0.06, hs.map(x => f(x, 3)).join(' '));
  ok('passive: entropy keeps rising and exceeds the self-organising value by > 1.5 nats at t = 60 (bet)', hp[0] < hp[1] && hp[1] < hp[2] && hp[2] - hs[2] > 1.5, hp.map(x => f(x, 3)).join(' '));
  // recovery: turn the flow on in the dispersed dish
  M.setMode(p, 'self'); const th = M.passiveTheory(p); M.run(p, 3000); const back = M.stats(p).H;
  ok('recovery: switching the flow on in dispersed ink brings entropy back to the steady value (bet: within 0.06 nats after 30 time units)', Math.abs(back - hs[2]) < 0.06, f(back, 3));
  ok('prediction for passive water is withdrawn once the flow has acted (bet: available = false)', th.available === false); }
{ const t = [], y = []; for (let i = 0; i < 50; i++) { t.push(i * 0.25); y.push(3 + 0.37 * i * 0.25); } ok('lsSlope recovers a known slope (bet: < 1e-9)', Math.abs(M.lsSlope(t, y, 4) - 0.37) < 1e-9); }

// 10. Figure 3.3
{ const F = M.figure33({ seed: 33, gamma: 1, q: 1 }); const sh = M.shape('one'); let e = 0; const out = [0, 0];
  for (let k = 0; k < F.n; k++) { M.flow(sh, 1, 1, F.sx[k], F.sy[k], out); e = Math.max(e, Math.abs((F.sx[k + 1] - F.sx[k]) - (F.px[k + 1] - F.px[k]) - out[0] * F.dt), Math.abs((F.sy[k + 1] - F.sy[k]) - (F.py[k + 1] - F.py[k]) - out[1] * F.dt)); }
  ok('Fig 3.3: both paths start at (5, 5) (bet: exact)', F.sx[0] === 5 && F.sy[0] === 5 && F.px[0] === 5 && F.py[0] === 5);
  ok('Fig 3.3: the two paths receive identical noise; increments differ only by flow × dt (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  let rs = 0, rp = 0; const K = 200; for (let k = 0; k < K; k++) { const g = M.figure33({ seed: 100 + k, gamma: 1, q: 1 }); rs += (g.sx[g.n] ** 2 + g.sy[g.n] ** 2) / K; rp += (g.px[g.n] ** 2 + g.py[g.n] ** 2) / K; }
  ok('Fig 3.3 over 200 noise seeds: steady path ends with <|x|²> = tr Σ = 7.5 (bet: within 20%)', Math.abs(rs / 7.5 - 1) < 0.2, f(rs, 3));
  ok('Fig 3.3 over 200 noise seeds: passive path ends with <|x|²> = 50 + 4ΓT = 210 (bet: within 20%)', Math.abs(rp / 210 - 1) < 0.2, f(rp, 2));
  ok('Fig 3.3 default seed: mean surprisal along the steady path is below that along the passive path (bet: true)', F.meanIs < F.meanIp, `${f(F.meanIs, 3)} vs ${f(F.meanIp, 3)}`); }

// 11. A boundary
{ const ex = M.blanketExact(0), P = ex.P;
  // independent inverse by Gauss–Jordan
  const A = P.map((r, i) => [...r, ...[0, 1, 2].map(j => (i === j ? 1 : 0))]); for (let i = 0; i < 3; i++) { const p = A[i][i]; for (let j = 0; j < 6; j++) A[i][j] /= p; for (let k = 0; k < 3; k++) if (k !== i) { const m = A[k][i]; for (let j = 0; j < 6; j++) A[k][j] -= m * A[i][j]; } }
  let e = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) e = Math.max(e, Math.abs(A[i][j + 3] - ex.S[i][j]));
  ok('blanket: Σ = Π⁻¹ agrees with Gauss–Jordan (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  ok('blanket: Π_ημ = 0 gives exact partial correlation 0 and marginal correlation ≠ 0 (bet: partial = 0, |marginal| > 0.3)', ex.rPartial === 0 && Math.abs(ex.rMarginal) > 0.3, `marginal ${f(ex.rMarginal)}`);
  ok('blanket: conditional mean slopes equal −Π_ηb/Π_ηη = 0.7 and −Π_μb/Π_μμ = 0.6667 (bet: < 1e-12)', Math.abs(ex.slopeEta - 0.7) < 1e-12 && Math.abs(ex.slopeMu - 0.8 / 1.2) < 1e-12, `${f(ex.slopeEta, 6)} ${f(ex.slopeMu, 6)}`);
  ok('blanket: synchronisation map slope Σ_ηb/Σ_μb = Π_ηbΠ_μμ/(Π_μbΠ_ηη) = 1.05 (bet: < 1e-12)', Math.abs(ex.sync - 1.05) < 1e-12, f(ex.sync, 6));
  const b = M.blanket({ c: 0, seed: 5 });
  let ce = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ce = Math.max(ce, Math.abs(b.cov[i][j] - ex.S[i][j]));
  ok('blanket: simulated covariance equals Π⁻¹ (bet: each entry within 0.2)', ce < 0.2, f(ce, 3));
  ok('blanket: simulated partial correlation of η and μ given b is zero (bet: |r| < 0.07 with 1500 samples)', Math.abs(b.rPartial) < 0.07, f(b.rPartial));
  ok('blanket: simulated marginal correlation matches the exact value (bet: within 0.06)', Math.abs(b.rMarginal - ex.rMarginal) < 0.06, `${f(b.rMarginal)} vs ${f(ex.rMarginal)}`);
  let dev = 0; for (const g of b.groups) dev = Math.max(dev, Math.abs(g.eta - ex.sync * g.mu));
  ok('blanket: binned conditional means lie on the synchronisation map (bet: max deviation < 0.25)', dev < 0.25, f(dev, 3));
  ok('blanket: measured map slope (bet: within 0.12 of 1.05)', Math.abs(b.sync - 1.05) < 0.12, f(b.sync, 3));
  // residual correlation computed independently from the returned residuals
  let se = 0, sm = 0, sem = 0; for (let i = 0; i < b.n; i++) { se += b.resEta[i] ** 2; sm += b.resMu[i] ** 2; sem += b.resEta[i] * b.resMu[i]; }
  ok('blanket: correlation of the regression residuals equals the partial correlation from the precision matrix (bet: < 1e-9)', Math.abs(sem / Math.sqrt(se * sm) - b.rPartial) < 1e-9, (sem / Math.sqrt(se * sm) - b.rPartial).toExponential(2));
  const c3 = M.blanket({ c: 0.3, seed: 5 });
  ok('blanket broken (Π_ημ = 0.3): exact partial correlation −0.3/√1.2 = −0.2739, simulated within 0.07 (bet)', Math.abs(c3.exact.rPartial + 0.3 / Math.sqrt(1.2)) < 1e-12 && Math.abs(c3.rPartial - c3.exact.rPartial) < 0.07, f(c3.rPartial)); }

// 12. Words on the page
{ const norm = s => s.replace(/­\s?/g, '').replace(/-\s*\n\s*/g, '').replace(/\s+/g, ' ');
  const tbPath = process.env.TEXTBOOK_TXT || ''  /* pdftotext -layout assets/2022_ActiveInference_Textbook.pdf */;
  if (fs.existsSync(tbPath)) { const tb = norm(fs.readFileSync(tbPath, 'utf8'));
    const quotes = [...html.matchAll(/<blockquote[^>]*>([\s\S]*?)<cite/g)].map(m => norm(m[1].replace(/<[^>]+>/g, '')).trim());
    ok('page has at least two textbook quotations (bet: ≥ 2)', quotes.length >= 2, String(quotes.length));
    quotes.forEach((q, i) => ok(`quotation ${i + 1} is in the textbook character for character (bet: exact substring)`, tb.includes(q), q.slice(0, 60) + '…'));
  } else console.log('SKIP quotation check: textbook text not found');
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  ok('no forbidden words anywhere in the file (bet: none)', !/\bCRR\b|rupture|Virtual Karl|Karl says|\bproves?\b|confirms that/i.test(html));
  ok('no decorative physics carried over (bet: no "298 K", "10²¹", "thermodynamic entropy")', !/298 K|10²¹|10\^21|thermodynamic entropy/i.test(text));
  ok('no external requests (bet: no http(s) src, no @import, no url(http)', !/src\s*=\s*["']https?:|@import|url\(\s*["']?https?:/i.test(html));
  ok('no exclamation marks in the reading text (bet: none)', !/[a-z]!(\s|$)/.test(text)); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
