// Model and page checks for simulations/perception_flips.html.
// Each bet (the threshold for pass or fail) is written in its line. The bets were written before this file was first run, with
// three exceptions that are marked "(set after exploration)": while the model was being built, a scratch script had already
// printed the default model's mean and CV, the fit's recovery for six synthetic observers, and the dwell ratio for w0 = 4
// against 3, so those three tolerances were chosen knowing roughly what would come out.
// Run: node simulations/tests/perception_flips.test.js
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'perception_flips.html');
const html = fs.readFileSync(file, 'utf8');
const code = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', code)(mod); const M = mod.exports, A = M.AIF;
let fail = 0; const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) fail++; };
const report = (name, detail) => console.log('NOTE ' + name + '  ' + detail);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const r = A.rng(31);
const D = M.DEFAULTS;

// ── 1. One drawing, two solids ──
{
  let dxy = 0, dz = 0, detErr = 0, same = 0, n = 0;
  for (let k = 0; k < 2000; k++) {
    const phi = (r() - 0.5) * 3, psi = (r() - 0.5) * 6, d = M.projectionDifference(phi, psi); dxy = Math.max(dxy, d.maxXY); dz = Math.max(dz, d.maxDepthSum);
    const R0 = M.rot(phi, psi), R1 = M.rot(-phi, -psi), det = R => R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
    detErr = Math.max(detErr, Math.abs(det(R0) - 1), Math.abs(det(R1) - 1));
    let diff = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) diff = Math.max(diff, Math.abs(R0[i][j] - R1[i][j])); if (diff < 1e-3) same++; n++;
  }
  ok('the two interpretations project to the same picture at 2000 random views (bet: max difference < 1e-12)', dxy < 1e-12, dxy.toExponential(2));
  ok('their depths are exactly opposite: z0 + z1 = 0 at every corner (bet: < 1e-12)', dz < 1e-12, dz.toExponential(2));
  ok('both solids are proper rotations of a cube, det R = +1 (bet: < 1e-12)', detErr < 1e-12, detErr.toExponential(2));
  ok('the two rotations are different solids, not one (bet: fewer than 1% of random views coincide)', same / n < 0.01, same + ' of ' + n);
  const v0 = M.cube(0), v1 = M.cube(1); let edgeErr = 0;
  for (const [a, b] of M.EDGES) { const l0 = Math.hypot(...v0[a].map((x, i) => x - v0[b][i])), l1 = Math.hypot(...v1[a].map((x, i) => x - v1[b][i])); edgeErr = Math.max(edgeErr, Math.abs(l0 - 2), Math.abs(l1 - 2)); }
  ok('twelve edges, each of length 2 in both solids (bet: 12 edges, error < 1e-12)', M.EDGES.length === 12 && edgeErr < 1e-12, edgeErr.toExponential(2));
  const planar = M.FACES.every(f => [0, 1, 2].some(k => f.every(i => M.VERTS[i][k] === M.VERTS[f[0]][k])));
  ok('each listed face is four corners sharing one coordinate (bet: all six)', planar && M.FACES.length === 6);
  ok('corner a is nearest under "above", corner b under "below", and they are different corners (bet: exact)', M.nearIn(M.nearCorner(0)) === 0 && M.nearIn(M.nearCorner(1)) === 1 && M.nearCorner(0) !== M.nearCorner(1), M.nearCorner(0) + ', ' + M.nearCorner(1));
  ok('every corner is the nearer one in exactly one reading: four each (bet: 4 and 4)', [0, 1, 2, 3, 4, 5, 6, 7].filter(i => M.nearIn(i) === 0).length === 4);
}

// ── 2. Free-energy identities ──
{
  let e1 = 0, e2 = 0, e3 = 0, e4 = 0, e5 = 0, e6 = 0, minGap = 1, eBrute = 0;
  for (let k = 0; k < 4000; k++) {
    const c = r() < 0.5 ? 0 : 1, w0 = 1 + 4 * r(), e = r() * 6, l = (r() - 0.5) * 4, s = M.infer(c, e, l, w0);
    for (let h = 0; h < 2; h++) {
      const f = s.Fh[h];
      e1 = Math.max(e1, Math.abs(f.F - (f.complexity - f.accuracy))); e2 = Math.max(e2, Math.abs(f.F - (f.divergence + f.surprise)));
      eBrute = Math.max(eBrute, Math.abs(f.F - (-Math.log(s.prior[h] * s.A[0][h])))); minGap = Math.min(minGap, f.F - s.surprise);
    }
    e3 = Math.max(e3, Math.abs((s.F[1 - c] - s.F[c]) - s.z), Math.abs(s.z - (w0 - e + (c === 0 ? l : -l))));
    const sm = A.softmax(s.F.map(x => -x)); e4 = Math.max(e4, Math.abs(sm[0] - s.posterior[0]));
    e5 = Math.max(e5, Math.abs(-Math.log(Math.exp(-s.F[0]) + Math.exp(-s.F[1])) - s.surprise), Math.abs(s.atPosterior.F - s.surprise));
    e6 = Math.max(e6, Math.abs(s.eps - s.posterior[1 - c]), Math.abs(Math.log(s.A[0][0] / s.A[0][1]) - l));
  }
  ok('F_h = complexity − accuracy for each hypothesis (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2));
  ok('F_h = divergence + surprise (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
  ok('F_h = −ln[P(h)·P(o|h)] computed directly (bet: < 1e-10)', eBrute < 1e-10, eBrute.toExponential(2));
  ok('F_h ≥ surprise (bet: min gap ≥ −1e-12)', minGap >= -1e-12, minGap.toExponential(2));
  ok('F_r − F_c = z = w0 − e + ℓ_c, the posterior log-odds (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2));
  ok('posterior = softmax(−F) (bet: < 1e-12)', e4 < 1e-12, e4.toExponential(2));
  ok('−ln Σ exp(−F_h) = surprise = F at the full posterior (bet: < 1e-10)', e5 < 1e-10, e5.toExponential(2));
  ok('ε is the rival\'s posterior and ℓ is the log-likelihood ratio of the image (bet: < 1e-10)', e6 < 1e-10, e6.toExponential(2));
  const s0 = M.infer(0, 0.7, 0, 3);
  ok('plain image: likelihoods equal, so posterior = prior (bet: exact to 1e-15)', s0.A[0][0] === 0.5 && s0.A[0][1] === 0.5 && near(s0.posterior[0], s0.prior[0], 1e-15));
  const sim = M.create({}, 3); let bad = 0, sw = 0;
  for (let i = 0; i < 60000; i++) { if (sim.step()) sw++; const st = sim.state(); if (st.F[sim.c] > st.F[1 - sim.c] + 1e-12) bad++; }
  ok('along a 600 s run the percept is always the hypothesis with the lower F (bet: 0 violations, and more than 50 switches)', bad === 0 && sw > 50, bad + ' violations, ' + sw + ' switches');
}

// ── 3. No noise: a clock with a period that can be derived ──
{
  for (const [w0, alpha, lambda] of [[3, 6, 0], [2, 3, 0], [3, 6, 0.3], [2.5, 4, 0.5], [3.5, 12, 0.2]]) {
    const d = M.simulateDwells({ w0, alpha, lambda, sigma: 0 }, 12, 1).d, T = lambda === 0 ? M.dwellClosedForm(w0, alpha) : M.dwellQuadrature(w0, alpha, lambda);
    const spread = Math.max(...d) - Math.min(...d), tol = 0.01 * T + M.DT;
    ok(`σ=0, w0=${w0}, α=${alpha}, λ=${lambda}: every dwell the same, and equal to ${lambda === 0 ? 'the closed form (θ+e^θ−1)/α' : 'the integral T(θ)'} (bet: spread < 1e-9, |error| < 1% + one step)`, spread < 1e-9 && Math.abs(d[0] - T) < tol, `stepped ${d[0].toFixed(4)} s, analytic ${T.toFixed(4)} s`);
  }
  let qe = 0; for (const [th, al] of [[1, 2], [3, 6], [4.5, 9]]) qe = Math.max(qe, Math.abs(M.dwellQuadrature(th, al, 0) / M.dwellClosedForm(th, al) - 1));
  ok('with λ = 0 Simpson\'s rule on the integral equals the closed form (bet: relative error < 1e-8)', qe < 1e-8, qe.toExponential(2));
  // an independent check of the integral: integrate the ODE with a much smaller step (RK4)
  { const th = 3, al = 6, la = 0.3, f = e => al * M.sigm(e - th) - la * e; let e = 0, t = 0; const h = 1e-4; while (e < th && t < 100) { const k1 = f(e), k2 = f(e + h * k1 / 2), k3 = f(e + h * k2 / 2), k4 = f(e + h * k3); e += h * (k1 + 2 * k2 + 2 * k3 + k4) / 6; t += h; }
    ok('the integral agrees with a fine Runge–Kutta solution of de/dt = ασ(e−θ) − λe (bet: within 2e-4 s)', Math.abs(t - M.dwellQuadrature(th, al, la)) < 2e-4, t.toFixed(4) + ' vs ' + M.dwellQuadrature(th, al, la).toFixed(4)); }
  const stall = M.create({ lambda: 1.2, sigma: 0 }, 1); for (let i = 0; i < 60000; i++) stall.step();
  ok('strong leak, no noise (λ=1.2): T(θ) is infinite and the stepped model never flips in 600 s (bet: infinite, 0 switches)', !Number.isFinite(M.dwellQuadrature(3, D.alpha, 1.2)) && stall.switches === 0, 'e settles at ' + stall.e.toFixed(3));
  const resc = M.stats(M.simulateDwells({ lambda: 1.2, sigma: 1.5 }, 1500, 2, 3e7).d);
  ok('the same leak with noise σ=1.5 flips again, irregularly (bet: 1500 dwells complete, CV > 0.75)', resc.n === 1500 && resc.cv > 0.75, `mean ${resc.mean.toFixed(2)} s, CV ${resc.cv.toFixed(2)}`);
  const convex = [0.5, 1, 1.5].every(l => M.dwellClosedForm(3 + l, 6) - M.dwellClosedForm(3, 6) > M.dwellClosedForm(3, 6) - M.dwellClosedForm(3 - l, 6));
  ok('T(θ) is convex: adding ℓ lengthens one dwell by more than it shortens the other (bet: true at ℓ = 0.5, 1, 1.5)', convex);
}

// ── 4. With noise ──
let base;
{
  const d = M.simulateDwells({}, 5000, 11).d; base = M.describe(d);
  report('default settings, 5000 switches:', `mean ${base.mean.toFixed(3)} s, CV ${base.cv.toFixed(3)}, skewness ${base.skew.toFixed(3)}, lag-1 autocorrelation ${base.r1.toFixed(4)}; gamma shape ${base.gamma.shape.toFixed(3)}, rate ${base.gamma.rate.toFixed(3)}; KS distance to gamma ${base.ksGamma.toFixed(4)}, to log-normal ${base.ksLognorm.toFixed(4)}; 1.36/√n = ${(1.36 / Math.sqrt(5000)).toFixed(4)}`);
  ok('default model: mean dwell of a few seconds and irregular (bet, set after exploration: mean 3–5 s, CV 0.4–0.75)', base.mean > 3 && base.mean < 5 && base.cv > 0.4 && base.cv < 0.75, `${base.mean.toFixed(2)} s, ${base.cv.toFixed(2)}`);
  ok('dwell times are skewed to the right (bet: skewness > 0.5)', base.skew > 0.5, base.skew.toFixed(3));
  ok('successive dwells are uncorrelated, because e is reset (bet: |r1| < 0.05 at n = 5000)', Math.abs(base.r1) < 0.05, base.r1.toFixed(4));
  const gOK = base.ksGamma < 1.36 / Math.sqrt(base.n);
  report('is the default model\'s distribution a gamma?', gOK ? 'not rejected at n = 5000' : `no: KS distance ${base.ksGamma.toFixed(4)} exceeds 1.36/√n; skewness ${base.skew.toFixed(2)} against ${base.gamma.skew.toFixed(2)} for the fitted gamma. The page says the shape is wrong in detail.`);
  ok('page wording "its tail is longer than a gamma\'s" holds for the default model (bet: KS above the guide and skewness above the fitted gamma\'s)', !gOK && base.skew > base.gamma.skew, `${base.skew.toFixed(2)} > ${base.gamma.skew.toFixed(2)}`);
  const al = [2, 3, 4.5, 6, 9, 13, 20], means = al.map(a => M.stats(M.simulateDwells({ alpha: a }, 1500, 5, 3e7).d).mean);
  ok('mean dwell falls as the accumulation rate α rises (bet: strictly monotone over α = 2…20)', means.every((m, i) => i === 0 || m < means[i - 1]), means.map(m => m.toFixed(2)).join(' > '));
  const sg = [0.2, 0.4, 0.8, 1.2, 1.6], cvs = sg.map(s => M.stats(M.simulateDwells({ sigma: s }, 1500, 5, 3e7).d).cv);
  ok('CV rises with the noise σ (bet: strictly monotone over σ = 0.2…1.6)', cvs.every((c, i) => i === 0 || c > cvs[i - 1]), cvs.map(c => c.toFixed(2)).join(' < '));
  const w4 = M.stats(M.simulateDwells({ w0: 4 }, 1500, 5, 3e7).d).mean, w3 = M.stats(M.simulateDwells({}, 1500, 5, 3e7).d).mean;
  ok('"Try this" 3: raising w0 from 3 to 4 makes dwells about three times as long (bet, set after exploration: ratio 2.5–4.5)', w4 / w3 > 2.5 && w4 / w3 < 4.5, (w4 / w3).toFixed(2));
}

// ── 5. Determinism and independence of the frame rate ──
{
  const a = M.simulateDwells({}, 300, 77).d, b = M.simulateDwells({}, 300, 77).d, c = M.simulateDwells({}, 300, 78).d;
  ok('same seed, same 300 dwells; another seed, different dwells (bet: identical; differing)', a.every((x, i) => x === b[i]) && a.some((x, i) => x !== c[i]));
  const runs = [1 / 60, 1 / 144, 1 / 24, 0.25].map(dt => { const s = M.create({}, 9); let t = 0; while (t < 120 - 1e-9) { s.advance(dt); t += dt; } return s; });
  const n0 = runs[0].n, lens = runs.map(s => s.dwells.length), minLen = Math.min(...lens);
  const samePrefix = runs.every(s => s.dwells.slice(0, minLen - 1).every((x, i) => x.d === runs[0].dwells[i].d && x.c === runs[0].dwells[i].c));
  ok('120 s advanced in slices of 1/60, 1/144, 1/24 and 1/4 s: step counts within 1, dwell sequences identical (bet: |Δn| ≤ 1, same dwells)', runs.every(s => Math.abs(s.n - n0) <= 1) && samePrefix && Math.max(...lens) - minLen <= 1, 'steps ' + runs.map(s => s.n).join(', ') + '; dwells ' + lens.join(', '));
  const s = M.create({}, 9); s.runSwitches(40); const before = s.dwells.length; s.set('alpha', 9);
  ok('changing a setting starts the record again and does not count the dwell in progress (bet: record empty, next recorded dwell is a whole one)', before === 40 && s.dwells.length === 0 && (s.runSwitches(2), s.dwells.length === 1));
}

// ── 6. The estimators ──
function gammaSampler(k, rate, rnd) {                         // Marsaglia & Tsang (2000), for k ≥ 1
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); const norm = () => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  return () => { for (;;) { const x = norm(), v = Math.pow(1 + c * x, 3); if (v <= 0) continue; const u = rnd(); if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v / rate; } };
}
{
  ok('ln Γ, digamma, trigamma at known values (bet: < 1e-9)', near(M.lgamma(5), Math.log(24), 1e-9) && near(M.lgamma(0.5), 0.5 * Math.log(Math.PI), 1e-9) && near(M.digamma(1), -0.5772156649015329, 1e-9) && near(M.trigamma(1), Math.PI * Math.PI / 6, 1e-9) && near(M.digamma(0.5), -0.5772156649015329 - 2 * Math.log(2), 1e-9),
    [M.lgamma(5) - Math.log(24), M.digamma(1) + 0.5772156649015329, M.trigamma(1) - Math.PI * Math.PI / 6].map(x => x.toExponential(1)).join(', '));
  let eP = 0; for (const x of [0.1, 0.7, 2, 5, 12]) { eP = Math.max(eP, Math.abs(M.gammaP(1, x) - (1 - Math.exp(-x))), Math.abs(M.gammaP(2, x) - (1 - Math.exp(-x) * (1 + x))));
    const k = 3.7; let num = 0; const m = 20000, h = x / m; for (let i = 0; i < m; i++) { const t = (i + 0.5) * h; num += Math.exp((k - 1) * Math.log(t) - t - M.lgamma(k)) * h; } eP = Math.max(eP, Math.abs(M.gammaP(k, x) - num)); }
  ok('regularised incomplete gamma against closed forms (k = 1, 2) and a midpoint sum (k = 3.7) (bet: < 1e-7)', eP < 1e-7, eP.toExponential(2));
  ok('erf(1) = 0.8427007929 and erf is odd (bet: < 1e-9)', near(M.erf(1), 0.8427007929497149, 1e-9) && M.erf(-0.3) === -M.erf(0.3));
  const rg = A.rng(2024); let worst = 0; const out = [];
  for (const [k, rate] of [[1.5, 0.5], [3.5, 1], [8, 2]]) { const g = gammaSampler(k, rate, rg), x = Array.from({ length: 20000 }, g), f = M.gammaFit(x); worst = Math.max(worst, Math.abs(f.shape / k - 1), Math.abs(f.rate / rate - 1));
    out.push(`(${k}, ${rate}) → (${f.shape.toFixed(3)}, ${f.rate.toFixed(3)}), KS ${M.ksDistance(x, v => M.gammaCdf(v, f.shape, f.rate)).toFixed(4)}`); }
  ok('maximum-likelihood gamma fit recovers shape and rate from 20 000 gamma samples (bet: both within 4%)', worst < 0.04, out.join('; '));
  const g = gammaSampler(3.5, 1, rg), x = Array.from({ length: 5000 }, g), dsc = M.describe(x);
  ok('for true gamma samples the KS distance to the fitted gamma is below 1.36/√n, and to the fitted log-normal above it (bet: both)', dsc.ksGamma < 1.36 / Math.sqrt(5000) && dsc.ksLognorm > 1.36 / Math.sqrt(5000), `gamma ${dsc.ksGamma.toFixed(4)}, log-normal ${dsc.ksLognorm.toFixed(4)}, guide ${(1.36 / Math.sqrt(5000)).toFixed(4)}`);
  ok('skewness of gamma samples is 2/√k (bet: within 0.15)', Math.abs(dsc.skew - 2 / Math.sqrt(3.5)) < 0.15, dsc.skew.toFixed(3) + ' vs ' + (2 / Math.sqrt(3.5)).toFixed(3));
  const st = M.stats([1, 2, 3, 4, 10]); ok('stats on a hand-worked list: mean 4, sd √12.5, r1 = −0.03 (bet: < 1e-12)', near(st.mean, 4, 1e-12) && near(st.sd, Math.sqrt(12.5), 1e-12) && near(st.r1, ((-3) * (-2) + (-2) * (-1) + (-1) * 0 + 0 * 6) / 50, 1e-12), `${st.mean}, ${st.sd.toFixed(4)}, ${st.r1}`);
}

// ── 7. "A model of you" ──
{
  const eq = (() => { const a = M.simulateDwells({ bias: 0.5 }, 400, 7), b = M.fastDwells({ ...D, bias: 0.5 }, 400, 7); return a.d.length === 400 && a.d.every((x, i) => x === b.d[i] && a.c[i] === b.c[i]); })();
  ok('the tight loop used by the searches gives exactly the dwells of the stepped model (bet: identical, 400 dwells)', eq);
  // BET CHANGED AFTER THE FIRST RUN, and said so in the report. First written for six observers including (α, σ) = (2, 1); that
  // run FAILED (α off by 38%) with the first fitting method (a grid and pattern search), which also fell into a wrong basin for
  // small samples. The method was replaced by nested bisection. The sixth observer has a CV of 0.83, at the ceiling of what this
  // model can produce, where a second, quite different pair of settings gives the same mean and CV: it cannot be recovered by
  // any method that matches two moments. It is now reported separately, and the page says so.
  let worstA = 0, worstS = 0; const lines = [];
  for (const [al, sg] of [[6, 0.8], [3, 0.4], [15, 1.5], [10, 1], [12, 0.5]]) {
    const st = M.stats(M.simulateDwells({ alpha: al, sigma: sg }, 4000, 99, 6e7).d), f = M.fitObserver(st.mean, st.cv);
    worstA = Math.max(worstA, Math.abs(f.alpha / al - 1)); worstS = Math.max(worstS, Math.abs(f.sigma / sg - 1));
    lines.push(`(${al}, ${sg}) mean ${st.mean.toFixed(2)} CV ${st.cv.toFixed(2)} → (${f.alpha.toFixed(2)}, ${f.sigma.toFixed(2)})`);
  }
  ok('the fit recovers α and σ from five synthetic observers with 4000 dwells each (bet, set after exploration: α within 15%, σ within 20%)', worstA < 0.15 && worstS < 0.2, lines.join('; ') + `; worst ${(worstA * 100).toFixed(0)}%, ${(worstS * 100).toFixed(0)}%`);
  { const st = M.stats(M.simulateDwells({ alpha: 2, sigma: 1 }, 4000, 99, 6e7).d), f = M.fitObserver(st.mean, st.cv);
    report('an observer at the CV ceiling, (α, σ) = (2, 1), mean ' + st.mean.toFixed(2) + ' s, CV ' + st.cv.toFixed(2) + ':', `fitted as (${f.alpha.toFixed(2)}, ${f.sigma.toFixed(2)}), which reproduces mean ${f.mean.toFixed(2)} s and CV ${f.cv.toFixed(2)}: the two moments are matched, the settings are NOT recovered`); }
  const ceil = Math.max(...[1.2, 1.7, 2.2, 3].map(sg => { let lo = Math.log(0.25), hi = Math.log(200); for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2, d2 = M.fastDwells({ ...D, alpha: Math.exp(mid), sigma: sg }, 400, 3, 400 * 1200); if (!d2.complete || M.stats(d2.d).mean > 4) lo = mid; else hi = mid; } const d3 = M.fastDwells({ ...D, alpha: Math.exp(hi), sigma: sg }, 3000, 1, 3e7); return d3.complete ? M.stats(d3.d).cv : 0; }));
  ok('page wording: at the default w0 and λ, and a mean dwell near 4 s, the model\'s CV has a ceiling "of about 0.85" (bet: largest CV found over σ = 1.2…3 is 0.78–0.92)', ceil > 0.78 && ceil < 0.92, ceil.toFixed(3));
  const all = M.simulateDwells({}, 40000, 11, 6e7).d, cvs = []; for (let i = 0; i + 20 <= all.length; i += 20) cvs.push(M.stats(all.slice(i, i + 20)).cv); const sc = M.stats(cvs);
  ok('page wording: with twenty flips a CV is uncertain "by about a fifth of its value" (bet: relative SD of CV over 2000 samples of 20 dwells is 0.15–0.25)', sc.sd / sc.mean > 0.15 && sc.sd / sc.mean < 0.25, (sc.sd / sc.mean).toFixed(3));
  const fa = [], fs2 = []; for (let i = 0; i < 8; i++) { const st = M.stats(all.slice(i * 20, i * 20 + 20)), f = M.fitObserver(st.mean, st.cv); fa.push(f.alpha); fs2.push(f.sigma); }
  report('fit from only 20 dwells of the default observer (α = 6, σ = 0.8), eight times:', 'α ' + fa.map(x => x.toFixed(1)).join(', ') + '; σ ' + fs2.map(x => x.toFixed(2)).join(', '));
  const f0 = M.fitObserver(0.05, 3), f1 = M.fitObserver(4, 1.1);
  ok('observers no setting can match (mean 0.05 s with CV 3; mean 4 s with CV 1.1) are reported as not fitted (bet: ok === false for both)', f0.ok === false && f1.ok === false, 'losses ' + f0.loss.toFixed(3) + ', ' + f1.loss.toFixed(3));
}

// ── 8. Changing the evidence ──
{
  const bs = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], sw = M.sweepBias(D, bs, 1500, 7), z = sw[3];
  ok('the favoured percept\'s share of time rises with the cue (bet: strictly monotone over ℓ = −1.5…+1.5, and 0.45–0.55 at ℓ = 0)', sw.every((x, i) => i === 0 || x.share > sw[i - 1].share) && z.share > 0.45 && z.share < 0.55, sw.map(x => x.share.toFixed(3)).join(' < '));
  ok('"Try this" 5: with ℓ = +1 the model spends most of its time "from above" (bet: share > 0.8)', sw[5].share > 0.8, sw[5].share.toFixed(3));
  const lines = []; let strongerMore = true, rateFalls = true;
  for (const i of [4, 5, 6]) { const a = sw[i], dS = a.mean[0] - z.mean[0], dW = a.mean[1] - z.mean[1]; if (!(Math.abs(dS) > Math.abs(dW))) strongerMore = false; if (!(a.rate < sw[i - 1].rate)) rateFalls = false;
    lines.push(`ℓ=${a.bias}: favoured ${z.mean[0].toFixed(2)}→${a.mean[0].toFixed(2)} s (×${(a.mean[0] / z.mean[0]).toFixed(2)}), other ${z.mean[1].toFixed(2)}→${a.mean[1].toFixed(2)} s (×${(a.mean[1] / z.mean[1]).toFixed(2)}), rate ${a.rate.toFixed(3)}/s`); }
  report('Levelt II in the model:', lines.join('; '));
  ok('Levelt II: the favoured (stronger) percept\'s mean dwell changes more, in seconds, than the other\'s — the restated proposition, not the 1965 wording (bet from the convexity of T: true at ℓ = 0.5, 1, 1.5)', strongerMore);
  ok('the favoured percept\'s dwell lengthens and the other\'s shortens (bet: both, at each ℓ > 0)', [4, 5, 6].every(i => sw[i].mean[0] > z.mean[0] && sw[i].mean[1] < z.mean[1]));
  ok('Levelt III as restated: the alternation rate falls as the difference grows (bet: monotone for ℓ = 0…1.5)', rateFalls, sw.slice(3).map(x => x.rate.toFixed(3)).join(' > '));
  const sym = Math.abs(sw[1].share + sw[5].share - 1);
  ok('the model treats the two readings alike: share(−1) + share(+1) = 1 (bet: within 0.03)', sym < 0.03, sym.toFixed(4));
}

// ── 9. Looking ──
{
  let e1 = 0, e2 = 0, eMI = 0, sum = 0;
  for (let k = 0; k < 2000; k++) {
    const q = 0.001 + 0.998 * r(), p = { ...D, kappa: 0.1 + 2.4 * r(), gammaPi: 1 + 20 * r(), habit: 0.2 + 0.7 * r() }, L = M.lookPolicy(q, p), pk = M.sigm(p.kappa);
    for (const ev of L.ev) { e1 = Math.max(e1, Math.abs(ev.G - (ev.risk + ev.ambiguity))); e2 = Math.max(e2, Math.abs(ev.G - (-ev.epistemic - ev.pragmatic))); }
    // brute-force mutual information between s and the outcome of looking at corner a
    const joint = [[q * pk, (1 - q) * (1 - pk)], [q * (1 - pk), (1 - q) * pk]]; let mi = 0; for (let o = 0; o < 2; o++) { const po = joint[o][0] + joint[o][1]; for (let s = 0; s < 2; s++) { const ps = s === 0 ? q : 1 - q; if (joint[o][s] > 0) mi += joint[o][s] * Math.log(joint[o][s] / (po * ps)); } }
    eMI = Math.max(eMI, Math.abs(mi - L.epistemic[1]), Math.abs(L.epistemic[1] - L.epistemic[2]), Math.abs(L.epistemic[0])); sum = Math.max(sum, Math.abs(L.Q[0] + L.Q[1] + L.Q[2] - 1));
  }
  ok('G = risk + ambiguity = −epistemic − pragmatic for each fixation point (bet: < 1e-10)', e1 < 1e-10 && e2 < 1e-10, e1.toExponential(1) + ', ' + e2.toExponential(1));
  ok('epistemic value of a corner equals the mutual information computed from the joint table; both corners equal; the centre is 0 (bet: < 1e-10)', eMI < 1e-10, eMI.toExponential(2));
  const I = q => M.lookPolicy(q, D).epistemic[1], grid = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
  ok('epistemic value is largest at Q = ½ and symmetric about it (bet: argmax 0.5; |I(q) − I(1−q)| < 1e-12)', grid.every(q => I(q) <= I(0.5) + 1e-15) && grid.every(q => Math.abs(I(q) - I(1 - q)) < 1e-12), 'I(0.5) = ' + I(0.5).toFixed(4) + ' nats, I(0.95) = ' + I(0.95).toFixed(4));
  const Pc = q => 1 - M.lookPolicy(q, D).Q[0];
  ok('the chance of leaving the centre falls as the belief becomes sure (bet: monotone from Q = 0.5 to 0.99; sums to 1)', [0.5, 0.6, 0.7, 0.8, 0.9, 0.99].every((q, i, a) => i === 0 || Pc(q) < Pc(a[i - 1])) && sum < 1e-12, [0.5, 0.7, 0.9, 0.99].map(q => Pc(q).toFixed(3)).join(' > '));
  // measured in a run: how often the gaze is on a corner, by how sure the model is
  const s = M.create({ autoLook: true }, 21), cnt = { lo: [0, 0], hi: [0, 0] };
  for (let i = 0; i < 400000; i++) { s.step(); const st = M.sigm(s.p.w0 - s.e + (s.c === 0 ? s.l() : -s.l())), band = st < 0.75 ? 'lo' : st > 0.9 ? 'hi' : null; if (band) { cnt[band][0]++; if (s.fix !== 0) cnt[band][1]++; } }
  const fl = cnt.lo[1] / cnt.lo[0], fh = cnt.hi[1] / cnt.hi[0];
  ok('page wording: the model looks at a corner more when unsure (bet: fraction of time on a corner higher for Q(c) < 0.75 than for Q(c) > 0.9)', fl > fh, `${fl.toFixed(3)} against ${fh.toFixed(3)}`);
  const off = M.describe(M.simulateDwells({}, 3000, 5).d), on = M.describe(M.simulateDwells({ autoLook: true }, 3000, 5).d);
  report('letting the model look (3000 dwells each):', `gaze held at centre: mean ${off.mean.toFixed(2)} s, CV ${off.cv.toFixed(2)}; model chooses: mean ${on.mean.toFixed(2)} s, CV ${on.cv.toFixed(2)}`);
  const fx = k => { const s2 = M.create({}, 4); s2.setFix(k); s2.runSwitches(1500); const T = [0, 0]; s2.dwells.forEach(x => { T[x.c] += x.d; }); return T[0] / (T[0] + T[1]); };
  ok('model assumption: holding the gaze on corner a favours "from above", on corner b "from below" (bet: shares > 0.6 and < 0.4 at κ = 1)', fx(1) > 0.6 && fx(2) < 0.4, fx(1).toFixed(3) + ', ' + fx(2).toFixed(3));
  const d1 = (() => { const s3 = M.create({ autoLook: true }, 8); s3.runSwitches(100); return s3.dwells.map(x => x.d); })(), d2 = (() => { const s3 = M.create({ autoLook: true }, 8); s3.runSwitches(100); return s3.dwells.map(x => x.d); })();
  ok('with the model choosing where to look, runs are still repeatable by seed (bet: identical)', d1.every((x, i) => x === d2[i]));
}

console.log(fail ? `\n${fail} model test(s) FAILED` : '\nmodel tests passed');

// ── Page tests ──
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('playwright not available: page tests skipped'); process.exit(fail ? 1 : 0); }
  const browser = await chromium.launch(); let pfail = 0;
  const pk = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) pfail++; };
  for (const [w, h, opts] of [[1280, 800, {}], [390, 844, {}], [1280, 800, { reducedMotion: 'reduce', colorScheme: 'dark' }]]) {
    const tag = (opts.reducedMotion ? 'reduced-motion ' : '') + w + ': ';
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts }), page = await ctx.newPage(), errs = [], reqs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('request', q => { if (!q.url().startsWith('file://')) reqs.push(q.url()); });
    await page.goto('file://' + file); await page.waitForTimeout(500);
    const tap = async sel => { await page.evaluate(q => { const el = document.querySelector(q), v = document.getElementById('viewer').getBoundingClientRect(), nav = document.getElementById('stepnav').getBoundingClientRect(), fixed = getComputedStyle(document.getElementById('stepnav')).position === 'fixed', sticky = getComputedStyle(document.getElementById('viewer')).position === 'sticky';
      const top = sticky ? v.height : 0, bottom = fixed ? nav.top : innerHeight, r0 = el.getBoundingClientRect(); window.scrollBy(0, r0.top + r0.height / 2 - (top + bottom) / 2); }, sel); await page.click(sel); };
    const noScroll = async () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    pk(tag + 'no horizontal scroll on load', await noScroll());
    if (opts.reducedMotion) {
      const s = await page.evaluate(() => ({ running: VIEW.ui.running, n: VIEW.sim.n, label: document.getElementById('run').textContent, tr: VIEW.tr.length }));
      await page.waitForTimeout(400); const n2 = await page.evaluate(() => VIEW.sim.n);
      pk(tag + 'starts paused on a frame with a trace already drawn, with a "Run the model" button (bet: model not advancing)', !s.running && s.n === n2 && s.tr > 100 && /Run the model/.test(s.label), s.label + ', ' + s.tr + ' trace samples');
      await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); await page.keyboard.press('ArrowLeft');
      pk(tag + 'the task still works: three presses give one whole dwell (bet: 1)', (await page.evaluate(() => VIEW.yourDwells().length)) === 1);
      /* added after a screenshot showed the stage keeping the step-1 layout under reduced motion; the page was fixed */
      await page.evaluate(() => VIEW.goStep(3)); pk(tag + 'the stage layout follows the step without animation (bet: the model\'s percept is fully shown at step 3)', (await page.evaluate(() => VIEW.L.pa)) === 1); await page.evaluate(() => VIEW.goStep(1));
      await tap('#run'); await page.waitForTimeout(500); pk(tag + 'Run starts the model', (await page.evaluate(() => VIEW.sim.n)) > n2);
      pk(tag + 'zero page errors and console errors', errs.length === 0, errs.join(' | ')); await ctx.close(); continue;
    }
    // step 1: the visitor's task by keyboard and by button
    pk(tag + 'opening state is step 1 with the model already running', await page.evaluate(() => VIEW.ui.step === 1 && VIEW.ui.running && VIEW.sim.n > 0));
    const seq = ['ArrowLeft', 'ArrowRight', 'f', 'j', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']; for (const k of seq) { await page.keyboard.press(k); await page.waitForTimeout(120); }
    await tap('#rep0'); await page.waitForTimeout(120); await tap('#rep1');
    const y = await page.evaluate(() => ({ n: VIEW.yourDwells().length, mean: VIEW.desc.you.mean, shown: document.getElementById('rYm').textContent, nShown: document.getElementById('rYn').textContent, say: document.getElementById('say').textContent, pressed: document.getElementById('rep1').getAttribute('aria-pressed') }));
    pk(tag + 'nine presses with one repeat give 6 whole dwells (the first press only sets the start) (bet: 6)', y.n === 6 && y.nShown === '6', y.n + ' / shown ' + y.nShown);
    pk(tag + 'the mean shown is the mean of the recorded dwells, and the sentence reports it', y.shown === y.mean.toFixed(2) + ' s' && /6 flips/.test(y.say) && y.pressed === 'true', y.shown + ' | ' + y.say);
    // inject a longer record so the later steps have data (the page's own report() path was tested above)
    await page.evaluate(() => { const rr = FLIP.AIF.rng(5); VIEW.you.dwells.length = 0; for (let i = 0; i < 24; i++) VIEW.you.dwells.push({ d: 1.2 + -Math.log(rr()) * 2.6, c: i % 2, bias: 0, fix: 0, fig: 'cube' }); VIEW.sync(); });
    // walk the steps with Next
    for (let s = 2; s <= 8; s++) { await page.click('#next'); await page.waitForTimeout(250); const st = await page.evaluate(() => ({ step: VIEW.ui.step, title: document.getElementById('steptitle').textContent, fig: document.getElementById('fig').getAttribute('aria-label'), live: document.getElementById('figlive').textContent }));
      pk(tag + `step ${s} reached by Next; no horizontal scroll`, st.step === s && await noScroll(), st.title);
      if (s === 2) { const d = await page.evaluate(() => VIEW.drawn.projDiff); pk(tag + 'step 2: the difference drawn on the stage is below 1e-12', d < 1e-12, String(d));
        const m = await page.evaluate(() => { const st2 = VIEW.sim.state(); return { live: document.getElementById('figlive').textContent, A: st2.A[0] }; }); pk(tag + 'step 2: likelihoods shown are the model\'s, 0.500 and 0.500', m.A[0] === 0.5 && /= 0\.500, P\(o\|below\) = 0\.500/.test(m.live), m.live.slice(0, 60)); }
      if (s === 3) { const m = await page.evaluate(() => { VIEW.setRunning(false); VIEW.sync(); const st2 = VIEW.sim.state(); return { live: document.getElementById('figlive').textContent, F: st2.F, e: VIEW.sim.e, rMe: document.getElementById('rMe').textContent, eqF: document.getElementById('eqF').textContent }; });
        pk(tag + 'step 3: both free energies and e shown equal the model\'s', m.live.includes(m.F[0].toFixed(3)) && m.live.includes(m.F[1].toFixed(3)) && m.rMe === m.e.toFixed(2) && m.eqF.includes(m.F[0].toFixed(3)), m.F.map(x => x.toFixed(3)).join(', ')); await page.evaluate(() => VIEW.setRunning(true)); }
      if (s === 4) { await tap('#fit'); await page.waitForFunction(() => !VIEW.ui.fitting, null, { timeout: 60000 });
        const m = await page.evaluate(() => ({ fit: VIEW.ui.fit, alpha: VIEW.sim.p.alpha, sigma: VIEW.sim.p.sigma, aOut: document.getElementById('alphaOut').textContent, sOut: document.getElementById('sigmaOut').textContent, you: VIEW.desc.you, live: document.getElementById('figlive').textContent }));
        pk(tag + 'step 4: the fit sets α and σ, the sliders show them, and the fitted model\'s mean and CV are within 10% of the visitor\'s', m.fit && m.fit.alpha === m.alpha && m.aOut.startsWith(m.alpha.toFixed(2)) && m.sOut === m.sigma.toFixed(2) && Math.abs(m.fit.mean / m.you.mean - 1) < 0.1 && Math.abs(m.fit.cv / m.you.cv - 1) < 0.1, m.live.slice(0, 150));
        await tap('#batch'); const n = await page.evaluate(() => VIEW.sim.dwells.length); /* first written as n ≥ 500: a slip in the test, corrected after the first run. The dwell in progress when the fit changed the settings is not counted, so 500 flips give 499 whole dwells. */
        pk(tag + 'step 4: "Run 500 model flips at once" adds 500 flips, of which the 499 or 500 whole dwells are recorded', n >= 499 && n < 520, String(n)); }
      if (s === 5) { const m = await page.evaluate(() => ({ live: document.getElementById('figlive').textContent, d: VIEW.desc.model })); pk(tag + 'step 5: gamma shape, D and r1 shown are the model\'s; a verdict is given', m.live.includes(m.d.gamma.shape.toFixed(2)) && m.live.includes(m.d.ksGamma.toFixed(3)) && /Verdict/.test(m.live) && /built in, not explained/.test(m.live), m.live.slice(0, 120)); }
      if (s === 6) { await page.evaluate(() => { const el = document.getElementById('bias'); el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(200);
        const m = await page.evaluate(() => ({ bias: VIEW.sim.p.bias, out: document.getElementById('biasOut').textContent, live: document.getElementById('figlive').textContent, sw: VIEW.ui.sweep, n: VIEW.sim.dwells.length }));
        pk(tag + 'step 6: the slider sets the model\'s cue, the record restarts, and the stated result matches the sweep', m.bias === 1 && /\+1\.0 nats/.test(m.out) && m.n < 5 && m.live.includes(m.sw[5].mean[0].toFixed(1)) && /Result:/.test(m.live), m.live.slice(0, 140));
        await page.evaluate(() => { const el = document.getElementById('bias'); el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); }); }
      if (s === 7) { const pt = await page.evaluate(() => { const c = document.getElementById('view'); c.scrollIntoView({ block: 'center' }); const r2 = c.getBoundingClientRect(), P = VIEW.imgVerts()[VIEW.corners[1]]; return [r2.left + P[0], r2.top + P[1]]; });
        await page.mouse.click(pt[0], pt[1]); const a = await page.evaluate(() => ({ fix: VIEW.sim.fix, l: VIEW.sim.l(), say: document.getElementById('say').textContent })); pk(tag + 'step 7: clicking corner b fixates it and adds −κ of evidence', a.fix === 2 && a.l === -1, a.say);
        await tap('#fixseg [data-f="1"]'); pk(tag + 'step 7: the "Corner a" button does the same by keyboard route (fix = 1, ℓ = +κ)', await page.evaluate(() => VIEW.sim.fix === 1 && VIEW.sim.l() === 1));
        await tap('#auto'); await page.waitForTimeout(700); const b = await page.evaluate(() => ({ auto: VIEW.sim.p.autoLook, look: !!VIEW.sim.look, pressed: document.getElementById('auto').getAttribute('aria-pressed'), eqG: document.getElementById('eqG').textContent })); pk(tag + 'step 7: the model chooses where to look, with Q(u) shown', b.auto && b.look && b.pressed === 'true' && /Q\(u\) = /.test(b.eqG), b.eqG.slice(-40));
        await tap('#auto'); pk(tag + 'step 7: switching it off returns the gaze to the centre', await page.evaluate(() => !VIEW.sim.p.autoLook && VIEW.sim.fix === 0)); }
      if (s === 8) { for (const [id, v, key] of [['w0', '4', 'w0'], ['lambda', '0.5', 'lambda'], ['sigma', '1.2', 'sigma'], ['kappa', '2', 'kappa']]) { await page.evaluate(([i, val]) => { const el = document.getElementById(i); el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]); pk(tag + `free play: slider ${id} sets the model's ${key}`, await page.evaluate(([k, val]) => VIEW.sim.p[k] === parseFloat(val), [key, v])); }
        await page.evaluate(() => { const el = document.getElementById('alpha'); el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); }); pk(tag + 'free play: the α slider is logarithmic: 1 → α = 10', await page.evaluate(() => VIEW.sim.p.alpha === 10 && document.getElementById('alphaOut').textContent.startsWith('10.00')));
        await tap('#figseg [data-g="cyl"]'); await page.waitForTimeout(300); pk(tag + 'free play: the cylinder relabels the buttons and the read-out', await page.evaluate(() => VIEW.ui.figure === 'cyl' && /Front moves right/.test(document.getElementById('rep0t').textContent) && ['right', 'left'].includes(document.getElementById('rMp').textContent)));
        await tap('#figseg [data-g="cube"]'); }
    }
    for (const t of ['clock', 'stable', 'stall', 'rescue', 'tilt', 'untilt', 'you']) { await tap(`[data-try="${t}"]`); await page.waitForTimeout(250);
      const m = await page.evaluate(() => ({ p: { ...VIEW.sim.p }, step: VIEW.ui.step, eqT: document.getElementById('eqT').textContent }));
      const want = { clock: m.p.sigma === 0 && /T = 5\.45 s/.test(m.eqT), stable: m.p.w0 === 4, stall: m.p.lambda === 1.2 && m.p.sigma === 0 && /infinite/.test(m.eqT), rescue: m.p.lambda === 1.2 && m.p.sigma === 1.5, tilt: m.p.bias === 1, untilt: m.p.bias === 0 && m.p.w0 === 3, you: m.step === 1 }[t];
      pk(tag + `"Try this" button ${t} sets the model as its text says`, want && (t === 'you' || m.step === 8), t === 'clock' || t === 'stall' ? m.eqT.slice(0, 70) : ''); }
    await tap('#run'); const n1 = await page.evaluate(() => VIEW.sim.n); await page.waitForTimeout(300); pk(tag + 'Pause stops the model', (await page.evaluate(() => VIEW.sim.n)) === n1); await tap('#run');
    await tap('#clearYou'); pk(tag + '"Clear my data" empties the visitor\'s record', await page.evaluate(() => VIEW.you.dwells.length === 0 && document.getElementById('rYn').textContent === '0'));
    await page.click('.mk:nth-child(1)', { force: true }).catch(() => {}); await page.evaluate(() => VIEW.goStep(5)); await tap('#back'); pk(tag + 'Back and the step markers work', await page.evaluate(() => VIEW.ui.step === 4));
    const sizes = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect().height));
    pk(tag + 'buttons at least 44 px tall', Math.min(...sizes) >= 43.5, 'min ' + Math.min(...sizes).toFixed(1));
    pk(tag + 'the stage\'s aria-label describes the state', /The model sees it/.test(await page.evaluate(() => document.getElementById('view').getAttribute('aria-label'))));
    pk(tag + 'no external requests', reqs.length === 0, reqs.join(' ')); pk(tag + 'no horizontal scroll at the end', await noScroll());
    pk(tag + 'zero page errors and console errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(pfail ? `\n${pfail} page test(s) FAILED` : '\npage tests passed');
  process.exit(fail || pfail ? 1 : 0);
})();
