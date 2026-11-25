/* Tests for simulations/tickle.html.
   Part 1 evaluates the <script id="model"> block under Node and checks the mathematics.
   Part 2 loads the page in Chromium and checks the page against the model.
   Every bet (threshold) below was written before the test was first run against the page; any bet changed
   afterwards is marked CHANGED with the reason. Run: node simulations/tests/tickle.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '..', 'tickle.html');
const html = fs.readFileSync(FILE, 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, console }; vm.createContext(sandbox); vm.runInContext(src, sandbox);
const M = sandbox.module.exports;
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { (ok ? pass++ : fail++); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); };
const info = s => console.log('INFO  ' + s);
const close = (a, b, tol) => Math.abs(a - b) <= tol;
const D = M.DEFAULTS, P_ = o => Object.assign({}, D, o || {});
const r = M.rng(77), U = (a, b) => a + (b - a) * r();

/* ── 1. Gradients against finite differences ── */
{
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const p = P_({ gamma: U(-4, 8), lamI: U(2, 8), lamE: U(-3, 2) }), eta = U(0, 4), P = M.precisions(p, eta);
    const y = [U(0, 4), U(0, 6)], mu = [U(-1, 4), U(-2, 3)], h = 1e-5, F = (yy, mm) => M.freeEnergy(yy, mm, eta, P, 0).F, g = M.grad(y, mu, eta, P, 0);
    const fd = [(F(y, [mu[0] + h, mu[1]]) - F(y, [mu[0] - h, mu[1]])) / (2 * h), (F(y, [mu[0], mu[1] + h]) - F(y, [mu[0], mu[1] - h])) / (2 * h),
      (F([y[0] + h, y[1]], mu) - F([y[0] - h, y[1]], mu)) / (2 * h), (F([y[0], y[1] + h], mu) - F([y[0], y[1] - h], mu)) / (2 * h)];
    [g.mui, g.mue, g.yp, g.ys].forEach((a, i) => { worst = Math.max(worst, Math.abs(a - fd[i]) / (1 + Math.abs(a))); });
  }
  check('dF/dmu_i, dF/dmu_e, dF/dy_p, dF/dy_s equal central finite differences over 200 random cases (bet: relative error < 1e-6)', worst < 1e-6, 'worst ' + worst.toExponential(2));
  const p = P_(), P = M.precisions(p, 1.2), y = [0.4, 0.9], mu = [0.8, 0.1], fe = M.freeEnergy(y, mu, 1.2, P, 0);
  const lnJoint = [[y[0], mu[0], P.Pp], [y[1], mu[0] + mu[1], P.Ps], [mu[0], 1.2, P.Pi], [mu[1], 0, P.Pe]].reduce((s, a) => s + 0.5 * Math.log(a[2] / (2 * Math.PI)) - 0.5 * a[2] * (a[0] - a[1]) ** 2, 0);
  check('F equals minus the log joint density of the four Gaussian factors (bet: 1e-10)', close(fe.F, -lnJoint, 1e-10), `${fe.F} vs ${-lnJoint}`);
}

/* ── 2. Linear mappings: the fixed point is the exact posterior mean ── */
{
  let worstFlow = 0, worstGrid = 0, worstCov = 0;
  for (let k = 0; k < 12; k++) {
    const p = P_({ gamma: U(0, 7), lam0: U(1, 3), lamI: U(0, 2), lamE: U(-1, 1) }), eta = U(0.2, 2), P = M.precisions(p, eta), y = [U(0, 2), U(0, 3)];
    const post = M.posterior(y, eta, P, 0);
    let mu = [U(-1, 3), U(-1, 3)]; for (let i = 0; i < 4000; i++) mu = M.stepBelief(mu, y, eta, P, p.kappa, 0.05, 0);
    worstFlow = Math.max(worstFlow, Math.abs(mu[0] - post.mean[0]), Math.abs(mu[1] - post.mean[1]));
    /* independent calculation: brute-force moments of exp(-F) on a grid */
    let Z = 0, m0 = 0, m1 = 0, c00 = 0, c11 = 0, c01 = 0; const n = 400, lo = -6, hi = 8, hgrid = (hi - lo) / n;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = lo + i * hgrid, b = lo + j * hgrid, w = Math.exp(-M.freeEnergy(y, [a, b], eta, P, 0).F); Z += w; m0 += w * a; m1 += w * b; c00 += w * a * a; c11 += w * b * b; c01 += w * a * b; }
    m0 /= Z; m1 /= Z; c00 = c00 / Z - m0 * m0; c11 = c11 / Z - m1 * m1; c01 = c01 / Z - m0 * m1;
    worstGrid = Math.max(worstGrid, Math.abs(m0 - post.mean[0]), Math.abs(m1 - post.mean[1]));
    worstCov = Math.max(worstCov, Math.abs(c00 - post.cov[0][0]), Math.abs(c11 - post.cov[1][1]), Math.abs(c01 - post.cov[0][1]));
  }
  check('belief dynamics converge to posterior() (bet: 1e-9)', worstFlow < 1e-9, 'worst ' + worstFlow.toExponential(2));
  check('posterior mean equals brute-force grid mean of exp(-F) (bet: 1e-3)', worstGrid < 1e-3, 'worst ' + worstGrid.toExponential(2));
  check('posterior covariance (inverse Hessian of F) equals brute-force grid covariance (bet: 1e-3)', worstCov < 1e-3, 'worst ' + worstCov.toExponential(2));
  const g = M.grad([0.7, 1.9], M.posterior([0.7, 1.9], 1, M.precisions(D, 1), 0).mean, 1, M.precisions(D, 1), 0);
  check('gradient of F vanishes at the posterior mean (bet: 1e-9)', Math.abs(g.mui) < 1e-9 && Math.abs(g.mue) < 1e-9);
}

/* ── 3. F never rises under the deterministic belief dynamics with action off; the exact step agrees with RK4 ── */
{
  let worstRise = -Infinity, worstRK = 0;
  for (let k = 0; k < 40; k++) {
    const p = P_({ gamma: U(-2, 8) }), eta = U(0, 3), P = M.precisions(p, eta), y = [U(0, 3), U(0, 5)]; let mu = [U(-2, 4), U(-2, 4)], F0 = M.freeEnergy(y, mu, eta, P, 0).F;
    for (let i = 0; i < 400; i++) { mu = M.stepBelief(mu, y, eta, P, p.kappa, M.DT, 0); const F1 = M.freeEnergy(y, mu, eta, P, 0).F; worstRise = Math.max(worstRise, (F1 - F0) / (1 + Math.abs(F0))); F0 = F1; }
  }
  check('F is non-increasing along the belief dynamics, action off, 40 random starts × 400 steps (bet: no relative rise above 1e-12)', worstRise <= 1e-12, 'largest relative change ' + worstRise.toExponential(2));
  for (let k = 0; k < 10; k++) {
    const p = P_({ gamma: 6.5, lam0: 3 }), eta = U(0.5, 2), P = M.precisions(p, eta), y = [U(0, 2), U(0, 3)], mu0 = [U(-1, 2), U(-1, 2)], T = 0.05;
    const f = m => { const g = M.grad(y, m, eta, P, 0); return [-p.kappa * g.mui, -p.kappa * g.mue]; };
    let m = mu0.slice(); const n = 20000, h = T / n;
    for (let i = 0; i < n; i++) { const k1 = f(m), k2 = f([m[0] + h / 2 * k1[0], m[1] + h / 2 * k1[1]]), k3 = f([m[0] + h / 2 * k2[0], m[1] + h / 2 * k2[1]]), k4 = f([m[0] + h * k3[0], m[1] + h * k3[1]]); m = [m[0] + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), m[1] + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])]; }
    const e = M.stepBelief(mu0, y, eta, P, p.kappa, T, 0); worstRK = Math.max(worstRK, Math.abs(e[0] - m[0]), Math.abs(e[1] - m[1]));
  }
  check('stepBelief (matrix exponential) equals an RK4 integration of d mu/dt = -kappa dF/dmu (bet: 1e-7)', worstRK < 1e-7, 'worst ' + worstRK.toExponential(2));
}

/* ── 4. Attenuation is needed to move ── */
{
  const T = 0.5, eta = 1, rows = [];
  for (let g = -4; g <= 8.001; g += 0.5) { const p = P_({ gamma: g }), t = M.pressTrial(p, eta, T); rows.push({ g, ln: t.lnRatio, frac: t.frac, an: M.pressAnalytic(eta, T, p).x / eta }); }
  let mono = true; for (let i = 1; i < rows.length; i++) if (!(rows[i].frac > rows[i - 1].frac && rows[i].ln < rows[i - 1].ln)) mono = false;
  check('force achieved in a 0.5 s press rises strictly as ln(sensory precision / prior precision) falls, gamma −4 … 8 (bet: strict)', mono, rows.filter((_, i) => i % 4 === 0).map(q => `ln ratio ${q.ln.toFixed(2)}: ${(100 * q.frac).toFixed(1)}%`).join(', '));
  const worst = Math.max(...rows.map(q => Math.abs(q.frac - q.an)));
  check('simulated force matches the analytic x(T) = eta (1 − exp(−kappa_a Pi_r w T)) at the default belief rate (bet: within 0.03 of eta)', worst < 0.03, 'worst ' + worst.toFixed(4));
  const worstFast = Math.max(...rows.map(q => Math.abs(M.pressTrial(P_({ gamma: q.g, kappa: 50 }), eta, T).frac - q.an)));
  check('… and converges on it when perception is fast, kappa = 50 (bet: within 0.004)', worstFast < 0.004, 'worst ' + worstFast.toFixed(5));
  const lo = rows[0], hi = rows.find(q => q.g === 6.5);
  check('press is feeble when sensory precision dominates (bet: < 10% at gamma = −4) and nearly complete under default attenuation (bet: > 90%)', lo.frac < 0.10 && hi.frac > 0.90, `${(100 * lo.frac).toFixed(1)}% and ${(100 * hi.frac).toFixed(1)}%`);
  const none = rows.find(q => q.g === 0);
  check('with attenuation removed (gamma = 0) the 0.5 s press reaches less than half the intended force (bet: < 50%)', none.frac < 0.5, (100 * none.frac).toFixed(1) + '%');
  const long = M.pressTrial(P_({ gamma: -4 }), eta, 600);
  check('given unlimited time the prediction is fulfilled even without attenuation: x → eta (bet: > 99% after 600 s at gamma = −4)', long.frac > 0.99, (100 * long.frac).toFixed(2) + '%');
  /* priorWeight against the posterior: mu_i = w eta + (1 − w) x when y_p = y_s = x */
  let ww = 0; for (let k = 0; k < 20; k++) { const p = P_({ gamma: U(-4, 8) }), e = U(0.2, 3), x = U(0, 3), P = M.precisions(p, e), w = M.priorWeight(P); ww = Math.max(ww, Math.abs(M.posterior([x, x], e, P, 0).mean[0] - (w * e + (1 - w) * x))); }
  check('prior weight w reproduces the posterior mean, mu_i = w eta + (1 − w) x (bet: 1e-10)', ww < 1e-10, 'worst ' + ww.toExponential(2));
}

/* ── 5. Self-generated force feels weaker; force matching; escalation ── */
{
  const forces = []; for (let f = 0.25; f <= 6.001; f += 0.25) forces.push(f);
  const on = P_(), off = P_({ gamma: 0 });
  const gaps = forces.map(f => M.perceivedExternal(f, on) - M.perceivedSelf(f, on));
  check('perceived intensity of a self-generated force is below that of the same outside force at every force 0.25 … 6 N, attenuation on (bet: every gap > 0.01 N)', gaps.every(g => g > 0.01), 'smallest gap ' + Math.min(...gaps).toFixed(3) + ' N');
  const gaps0 = forces.map(f => Math.abs(M.perceivedExternal(f, off) - M.perceivedSelf(f, off)));
  /* CHANGED after the first run. The first bet was an absolute gap below 1e-3 N; it FAILED with a largest gap of 2.01e-3 N at 6 N.
     The cause is real and small: an outside force is shrunk towards the prior "no outside force" by Pi_e / (Pi_s + Pi_e) = 3.4e-4 of
     its size, and a self-generated one is not. The claim is therefore restated as a relative one. */
  const rel0 = forces.map((f, i) => gaps0[i] / f);
  check('… and equal when attenuation is off, gamma = 0, to within 0.1% of the force (CHANGED bet; the original absolute bet of 1e-3 N failed at 2.0e-3 N)', Math.max(...rel0) < 1e-3, 'largest gap ' + Math.max(...gaps0).toExponential(2) + ' N, ' + (100 * Math.max(...rel0)).toFixed(3) + '% of the force');
  let monoSelf = true, prev = -1; for (let f = 0.02; f < 12; f += 0.02) { const v = M.perceivedSelf(f, on); if (v < prev - 1e-12) monoSelf = false; prev = v; }
  check('perceived self-generated intensity never falls as force rises, 0 … 12 N (so a match is unique)', monoSelf);
  const targets = []; for (let t = 0.5; t <= 2.7501; t += 0.25) targets.push(t);
  const c = M.matchCurve(on, targets), c0 = M.matchCurve(off, targets);
  const over = c.rows.map(q => q.direct - q.target), over0 = c0.rows.map(q => q.direct - q.target);
  check('direct matching overshoots at every target 0.5 … 2.75 N under attenuation (bet: every overshoot > 0.1 N)', over.every(o => o > 0.1), 'overshoot ' + Math.min(...over).toFixed(2) + ' … ' + Math.max(...over).toFixed(2) + ' N');
  check('overshoot is within tolerance of zero with attenuation removed (bet: |overshoot| < 0.01 N)', over0.every(o => Math.abs(o) < 0.01), 'largest ' + Math.max(...over0.map(Math.abs)).toExponential(2) + ' N');
  let shr = true, last = Infinity; const seq = []; for (let g = 6.5; g >= -0.001; g -= 0.5) { const o = M.matchDirect(1.5, P_({ gamma: g })) - 1.5; seq.push(o); if (!(o < last)) shr = false; last = o; }
  check('overshoot at a 1.5 N target shrinks strictly as gamma falls from 6.5 to 0 (bet: strict)', shr, seq.map(o => o.toFixed(2)).join(' '));
  const sl = Math.max(...c.rows.map(q => Math.abs(q.slider - q.target)), ...c0.rows.map(q => Math.abs(q.slider - q.target)));
  check('slider matching error is small with and without attenuation (bet: < 1e-6 N)', sl < 1e-6, 'largest ' + sl.toExponential(2) + ' N');
  check('direct-matching regression has slope > 1 and intercept > 0 under attenuation (published: both raised, Shergill et al. 2003)', c.direct.slope > 1 && c.direct.intercept > 0, `slope ${c.direct.slope.toFixed(2)}, intercept ${c.direct.intercept.toFixed(2)} N`);
  info(`model direct line: slope ${c.direct.slope.toFixed(3)}, intercept ${c.direct.intercept.toFixed(3)} N; slider line: slope ${c.slider.slope.toFixed(3)}, intercept ${c.slider.intercept.toFixed(3)} N. Published difference direct − joystick: slope +49%, intercept +0.53 N.`);
  const e = M.escalate(on, 0.25, 8), e0 = M.escalate(off, 0.25, 8);
  check('escalation: growth factor per exchange > 1 with attenuation (bet: > 1.2)', e.growth > 1.2, 'geometric mean ' + e.growth.toFixed(3) + '; forces ' + e.forces.map(f => f.toFixed(2)).join(' '));
  check('escalation: every turn is harder than the last with attenuation', e.forces.every((f, i) => i === 0 || f > e.forces[i - 1]));
  check('escalation: growth factor ≈ 1 without attenuation (bet: within 1e-3)', close(e0.growth, 1, 1e-3), e0.growth.toFixed(6));
  info(`model escalation from 0.25 N over eight turns: +${e.increase.toFixed(2)} N, ${(100 * (e.growth - 1)).toFixed(0)}% per turn. Published: +3.2 N, 38% per turn.`);
}

/* ── 6. Tickle ── */
{
  const p = P_(); let worstC = 0;
  for (let k = 0; k < 50; k++) { const d = U(0, 0.3), th = U(0, 90); worstC = Math.max(worstC, Math.abs(M.tickleCorr(d, th, p) - M.tickleCorrAnalytic(d, th, p))); }
  check('numerical correlation of predicted and actual stroke equals cos(theta) cos(omega d) (bet: 1e-9)', worstC < 1e-9, 'worst ' + worstC.toExponential(2));
  let md = true, mr = true, a = -1, b = -1; const dl = [], rl = [];
  for (let d = 0; d <= 0.3001; d += 0.02) { const v = M.tickleRating(d, 0, p).rating; dl.push(v); if (!(v > a)) md = false; a = v; }
  for (let th = 0; th <= 90.001; th += 5) { const v = M.tickleRating(0, th, p).rating; rl.push(v); if (!(v > b)) mr = false; b = v; }
  check('tickle rating rises strictly with delay, 0 … 300 ms in 20 ms steps (bet: strict)', md, dl[0].toFixed(3) + ' → ' + dl[dl.length - 1].toFixed(3));
  check('tickle rating rises strictly with rotation, 0 … 90° in 5° steps (bet: strict)', mr, rl[0].toFixed(3) + ' → ' + rl[rl.length - 1].toFixed(3));
  const ext = M.tickleRating(0, 0, p, true).rating;
  check('self-produced, no delay or rotation, is rated below externally produced (bet: by more than 0.2)', ext - dl[0] > 0.2, `self ${dl[0].toFixed(3)}, external ${ext.toFixed(3)}`);
  check('at 90° the rating equals the externally produced level (bet: 1e-9)', close(rl[rl.length - 1], ext, 1e-9));
  check('at 300 ms the rating is within 5% of the externally produced level', dl[dl.length - 1] > 0.95 * ext, (100 * dl[dl.length - 1] / ext).toFixed(1) + '%');
  const p0 = P_({ gamma: 0 }), flat = [0, 0.1, 0.2, 0.3].map(d => M.tickleRating(d, 0, p0).rating);
  check('with attenuation off the rating does not depend on delay (bet: range < 1e-3)', Math.max(...flat) - Math.min(...flat) < 1e-3);
}

/* ── 7. When attenuation fails ── */
{
  const normal = M.pressTrial(P_(), 1, 0.5), lost = M.pressTrial(P_({ gamma: 0 }), 1, 0.5), comp = M.pressTrial(P_({ gamma: 0, comp: 4 }), 1, 0.5);
  check('attenuation lost, prior precision raised by 4 log units: movement returns (bet: > 90% of intended in 0.5 s)', comp.frac > 0.9, (100 * comp.frac).toFixed(1) + '%; without compensation ' + (100 * lost.frac).toFixed(1) + '%');
  check('… the overshoot stays away (bet: < 0.01 N at 1.5 N)', Math.abs(M.matchDirect(1.5, P_({ gamma: 0, comp: 4 })) - 1.5) < 0.01);
  check('… and an opposing outside force is inferred with confidence during the press (bet: more than 5 posterior sd from zero)', comp.zE > 5 && comp.minMuE < -0.3, `mu_e ${comp.minMuE.toFixed(3)} N, ${comp.zE.toFixed(1)} sd`);
  check('under default attenuation the inferred outside force stays inside the 90% interval (bet: < 1.645 sd from zero)', normal.zE < M.Z90, `mu_e ${normal.minMuE.toFixed(3)} N, ${normal.zE.toFixed(2)} sd`);
  info('other intended forces, default attenuation, peak |mu_e|/sd: ' + [0.5, 2, 3].map(e => `${e} N: ${M.pressTrial(P_(), e, 0.5).zE.toFixed(2)}`).join(', '));
}

/* ── 8. Determinism and frame-rate independence ── */
{
  const run = (seed, chunk) => { const s = M.create({}, seed); s.etaTarget = 1.5; let t = 0; const n = Math.round(2 / chunk); for (let i = 0; i < n; i++) { if (i === Math.round(n / 2)) { s.etaTarget = 0; s.extTarget = 2; } s.advance(chunk); t += chunk; } return s; };
  const a = run(5, 1 / 60), b = run(5, 1 / 60), c = run(6, 1 / 60), d = run(5, 1 / 120), e = run(5, 1 / 30);
  check('same seed, same run: identical state', a.x === b.x && a.mu[0] === b.mu[0] && a.mu[1] === b.mu[1] && a.y[1] === b.y[1]);
  check('different seed: different sensory noise', a.y[1] !== c.y[1]);
  check('frame-rate independence: 30, 60 and 120 frames per second give the same state after 2 s (bet: same step count, |difference| < 1e-9)', Math.abs(a.t - d.t) < 1e-9 && Math.abs(a.t - e.t) < 1e-9 && Math.abs(a.x - d.x) < 1e-9 && Math.abs(a.x - e.x) < 1e-9 && Math.abs(a.mu[1] - e.mu[1]) < 1e-9, `t ${a.t.toFixed(4)} ${d.t.toFixed(4)} ${e.t.toFixed(4)}`);
  const s = M.create({}, 3); s.noiseOn = false; s.extTarget = 2; s.advance(3);
  /* CHANGED after the first run. The first bet was 1e-3 N; it FAILED at 8.8e-3 N. The cause is real: the agent attributes a very
     small part of an outside force to itself (mu_i = Pi_e / Pi_i × mu_e), and its reflex fulfils that, so it presses about 0.005 N
     of its own and feels that too. perceivedExternal() leaves this out. The bet is restated at 0.02 N and the self-press is checked.
     MODEL CHANGE after the first run: the belief rate kappa was raised from 0.5 to 4. At 0.5 a sudden 2 N outside force was briefly
     attributed to the agent itself (mu_i up to 0.18 N) and the reflex joined in with 0.12 N, which is why the first diagnostic bet
     below failed (x 0.0113 N against 0.0050 N predicted). At 4 the transient is 0.003 N. No other bet was touched by this. */
  check('stage simulation: felt intensity of a 2 N outside force equals perceivedExternal(2) (CHANGED bet: 0.02 N; the original 1e-3 N failed at 8.8e-3 N)', close(s.felt, M.perceivedExternal(2, s.p), 0.02), `${s.felt.toFixed(4)} vs ${M.perceivedExternal(2, s.p).toFixed(4)}`);
  check('… the difference is the agent\'s own small press, x ≈ (Pi_e / Pi_i) mu_e (bet: x < 0.01 N and within 20% of that value)', s.x < 0.01 && Math.abs(s.x / (Math.exp(s.p.lamE - s.p.lamI) * s.mu[1]) - 1) < 0.2, `x ${s.x.toFixed(5)} N, predicted ${(Math.exp(s.p.lamE - s.p.lamI) * s.mu[1]).toFixed(5)} N`);
  const rl = M.create({}, 3); rl.noiseOn = false; rl.etaTarget = 2; rl.advance(3); rl.etaTarget = 0; rl.advance(1);
  check('letting go is attenuated too: 1 s after the intention ends the force is below 5% (bet written with the gate rule g = max(eta, mu_i))', rl.x < 0.1, `x ${rl.x.toFixed(4)} N of 2`);
  const q = M.create({}, 3); q.noiseOn = false; q.etaTarget = 2; q.advance(6);
  check('stage simulation: felt intensity of a 2 N self-generated force equals perceivedSelf(2) (bet: 5e-3)', close(q.felt, M.perceivedSelf(2, q.p), 5e-3), `${q.felt.toFixed(4)} vs ${M.perceivedSelf(2, q.p).toFixed(4)}, force ${q.x.toFixed(4)}`);
}

/* ── Part 2: the page ── */
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP  page tests: playwright not available'); return done(); }
  const browser = await chromium.launch();
  const errors = [];
  const open = async (opts) => { const ctx = await browser.newContext(opts); const page = await ctx.newPage(); page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); await page.goto('file://' + FILE); await page.waitForTimeout(400); return page; };
  const reqs = [];
  {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    page.on('request', q => { if (!q.url().startsWith('file:')) reqs.push(q.url()); });
    check('page: loads with a model object and a view', await page.evaluate(() => !!window.TICKLE && !!window.VIEW));
    check('page: opening state has something happening (the demonstration is running)', await page.evaluate(() => VIEW.ui.demo === true && VIEW.sim.t > 0));
    /* walk every step with Next, then Back */
    let ok = true; for (let s = 2; s <= 8; s++) { await page.click('#next'); await page.waitForTimeout(120); ok = ok && await page.evaluate(n => VIEW.ui.step === n && document.querySelector('.steptext [data-step].on').dataset.step === String(n), s); }
    check('page: Next walks steps 1 → 8 (free play)', ok);
    for (let s = 7; s >= 1; s--) await page.click('#back');
    check('page: Back returns to step 1 and nothing was reset', await page.evaluate(() => VIEW.ui.step === 1 && VIEW.sim.t > 1));
    /* step 1: the visitor's task */
    await page.click('#feel'); await page.waitForTimeout(300);
    check('page: “Feel the target” starts a target press', await page.evaluate(() => VIEW.ui.task.phase === 'target' && VIEW.sim.extTarget > 0));
    await page.evaluate(() => VIEW.skip(4.2));
    check('page: after the target the task waits for a match and remembers the felt intensity from the model', await page.evaluate(() => VIEW.ui.task.phase === 'match' && Math.abs(VIEW.ui.task.mem - TICKLE.perceivedExternal(VIEW.ui.task.target, VIEW.sim.p)) < 0.02));
    await page.focus('#press'); await page.keyboard.down('Space'); await page.waitForTimeout(250); await page.evaluate(() => VIEW.skip(1.5)); await page.keyboard.up('Space');
    const held = await page.evaluate(() => VIEW.sim.etaTarget);
    check('page: holding Space on “Press harder” raises the intended force (keyboard)', held > 0.3, held.toFixed(2) + ' N');
    await page.evaluate(() => VIEW.skip(1)); await page.click('#same'); await page.waitForTimeout(100);
    check('page: “It feels the same” records the trial with the true force', await page.evaluate(() => VIEW.ui.trials.length === 1 && VIEW.ui.trials[0].cond === 'direct' && VIEW.ui.trials[0].force > 0));
    await page.click('#condSlider'); await page.click('#feel'); await page.evaluate(() => VIEW.skip(4.2));
    await page.focus('#motor'); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight'); await page.evaluate(() => VIEW.skip(1.5));
    check('page: the remote-control slider commands the motor (keyboard)', await page.evaluate(() => VIEW.sim.ext > 0.3 && VIEW.sim.eta === 0));
    await page.click('#same');
    check('page: slider trial recorded', await page.evaluate(() => VIEW.ui.trials.length === 2 && VIEW.ui.trials[1].cond === 'slider'));
    /* step 2 */
    await page.click('#markers li:nth-child(2) button'); await page.click('#runTrials'); await page.waitForTimeout(150);
    check('page: step 2 figure shows the model line computed by matchCurve', await page.evaluate(() => { const c = TICKLE.matchCurve(VIEW.sim.p, VIEW.TARGETS); return VIEW.drawn.slope === c.direct.slope.toFixed(2) && VIEW.drawn.intercept === c.direct.intercept.toFixed(2); }));
    /* step 3: live numbers against the model */
    await page.click('#markers li:nth-child(3) button'); await page.click('#selfPress'); await page.evaluate(() => VIEW.skip(1.2));
    const live = await page.evaluate(() => { VIEW.sync(); const s = VIEW.sim; return { F: document.getElementById('rF').textContent, modelF: s.F.F, x: document.getElementById('rX').textContent, mx: s.x, eqF: document.getElementById('eqF').textContent, mu: document.getElementById('rMu').textContent, m0: s.mu[0] }; });
    check('page: read-out F equals the model F', close(parseFloat(live.F.replace('−', '-')), live.modelF, 0.006), `${live.F} vs ${live.modelF.toFixed(3)}`);
    check('page: read-out force and belief equal the model', close(parseFloat(live.x), live.mx, 0.006) && close(parseFloat(live.mu.replace('−', '-')), live.m0, 0.006), `${live.x} vs ${live.mx.toFixed(3)}`);
    check('page: the F equation shows its terms', /½/.test(live.eqF) && live.eqF.includes(live.F));
    /* step 4 */
    await page.click('#markers li:nth-child(4) button');
    await page.evaluate(() => { const g = document.getElementById('gamma'); g.value = 0; g.dispatchEvent(new Event('input', { bubbles: true })); });
    /* CHANGED after the first run: the test now waits for the finger to come to rest first. The first run pressed while the step-3 press
       was still held, so it measured 0.995 N; that was an error in the test, not in the page. The bet itself is unchanged. */
    await page.evaluate(() => VIEW.skip(4)); await page.click('#selfPress'); await page.evaluate(() => VIEW.skip(2.5));
    const st4 = await page.evaluate(() => ({ g: VIEW.sim.p.gamma, ach: VIEW.ui.achieved, T: VIEW.ui.Tpress, eta: VIEW.ui.etaF, an: TICKLE.pressAnalytic(VIEW.ui.etaF, VIEW.ui.Tpress, VIEW.sim.p).x }));
    check('page: step 4 press with gamma = 0 measures a feeble force, close to the analytic value (bet: within 0.12 N; the stage adds noise and a ramped intention)', st4.g === 0 && st4.ach && close(st4.ach.x, st4.an, 0.12) && st4.ach.x < 0.6 * st4.eta, st4.ach ? `${st4.ach.x.toFixed(3)} vs ${st4.an.toFixed(3)} of ${st4.eta}` : 'none');
    await page.evaluate(() => { const g = document.getElementById('gamma'); g.value = 6.5; g.dispatchEvent(new Event('input', { bubbles: true })); });
    /* step 5 */
    await page.click('#markers li:nth-child(5) button'); await page.click('#cmp'); await page.evaluate(() => VIEW.skip(9));
    const st5 = await page.evaluate(() => VIEW.ui.cmp);
    check('page: step 5 comparison: the same force feels weaker when self-generated (measured on the stage)', st5 && st5.self < st5.other - 0.1, st5 ? `other ${st5.other.toFixed(2)}, self ${st5.self.toFixed(2)}` : 'none');
    for (const v of ['felt', 'match', 'turns', 'move', 'post', 'tickle', 'graph']) { await page.selectOption('#figsel', v); await page.waitForTimeout(40); }
    check('page: every figure draws', errors.length === 0, errors.join(' | '));
    await page.selectOption('#figsel', 'turns');
    check('page: escalation figure reports the model growth factor', await page.evaluate(() => VIEW.drawn.growth === TICKLE.escalate(VIEW.sim.p, 0.25, 8).growth.toFixed(2)));
    /* step 6 */
    await page.click('#markers li:nth-child(6) button'); await page.waitForTimeout(100);
    await page.evaluate(() => { for (const [id, v] of [['delay', 200], ['rot', 30]]) { const g = document.getElementById(id); g.value = v; g.dispatchEvent(new Event('input', { bubbles: true })); } VIEW.skip(1); });
    check('page: tickle rating on the page equals tickleRating(delay, rotation)', await page.evaluate(() => document.getElementById('rFelt').textContent === TICKLE.tickleRating(0.2, 30, VIEW.sim.p).rating.toFixed(2) && VIEW.ui.scene === 'palm'));
    await page.click('#whoRobot'); await page.waitForTimeout(60);
    check('page: “Robot strokes” gives the externally produced rating', await page.evaluate(() => document.getElementById('rFelt').textContent === TICKLE.tickleRating(0, 0, VIEW.sim.p, true).rating.toFixed(2)));
    await page.click('#whoSelf');
    /* step 7 */
    await page.click('#markers li:nth-child(7) button'); await page.click('#lose'); await page.click('#selfPress'); await page.evaluate(() => VIEW.skip(2.5));
    const st7 = await page.evaluate(() => ({ g: VIEW.sim.p.gamma, comp: VIEW.sim.p.comp, z: VIEW.ui.achieved && VIEW.ui.achieved.z, frac: VIEW.ui.achieved && VIEW.ui.achieved.x / VIEW.ui.etaF }));
    check('page: step 7 “lose attenuation and compensate” sets gamma = 0, compensation 4, and the press infers an opposing force (bet: > 5 sd) while still moving (bet: > 80%)', st7.g === 0 && st7.comp === 4 && st7.z > 5 && st7.frac > 0.8, JSON.stringify(st7));
    await page.click('#restore');
    check('page: “Restore” returns the defaults', await page.evaluate(() => VIEW.sim.p.gamma === TICKLE.DEFAULTS.gamma && VIEW.sim.p.comp === 0));
    /* free play and Try this */
    await page.click('#free'); await page.waitForTimeout(80);
    for (const id of ['lam0', 'lamI', 'lamE', 'reflex', 'etaF', 'Tpress', 'gamma']) await page.evaluate(i => { const g = document.getElementById(i); g.value = g.max; g.dispatchEvent(new Event('input', { bubbles: true })); g.value = g.min; g.dispatchEvent(new Event('input', { bubbles: true })); g.value = g.defaultValue; g.dispatchEvent(new Event('input', { bubbles: true })); }, id);
    for (const id of ['otherPress', 'selfPress', 'agentMatch', 'noise', 'play', 'play']) { await page.click('#' + id); await page.evaluate(() => VIEW.skip(0.4)); }
    const tones = await page.$$('.tones button'); for (const t of tones) await t.click();
    const tries = await page.$$('[data-try]'); for (const t of tries) { await t.click(); await page.waitForTimeout(80); await page.evaluate(() => VIEW.skip(1)); }
    check('page: every control and every “Try this” button exercised without error (' + tries.length + ' buttons, ' + tones.length + ' skin tones)', errors.length === 0 && tries.length >= 4 && tones.length >= 4, errors.join(' | '));
    check('page: maths section shows live values for every equation', await page.evaluate(() => { VIEW.sync(); return [...document.querySelectorAll('.eq .live')].every(e => e.textContent.trim().length > 8); }));
    check('page: canvas has role img and a described state', await page.evaluate(() => document.getElementById('view').getAttribute('role') === 'img' && document.getElementById('view').getAttribute('aria-label').length > 40));
    check('page: no external requests', reqs.length === 0, reqs.join(' '));
    await page.close();
  }
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const page = await open({ viewport: { width: w, height: h } });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`page: no horizontal scroll at ${w} px`, over <= 0, 'overflow ' + over);
    if (w === 390) { const small = await page.evaluate(() => [...document.querySelectorAll('button, input[type=range], select')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 43.5)).map(b => b.id || b.textContent.trim().slice(0, 12))); check('page: touch targets at least 44 px high at 390 px', small.length === 0, small.join(', ')); }
    await page.close();
  }
  {
    const page = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', colorScheme: 'dark' });
    check('page: reduced motion starts paused on a meaningful frame, with a Play button', await page.evaluate(() => VIEW.ui.paused === true && VIEW.sim.ext > 0.5 && /play/i.test(document.getElementById('play').textContent)));
    await page.close();
  }
  check('page: zero page errors and zero console errors in all runs', errors.length === 0, errors.join(' | '));
  await browser.close(); done();
})();
function done() { console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0; }
