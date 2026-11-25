// Model checks for simulations/cochlea_v2.html. Each bet (pass/fail threshold) is written in the test name and was
// fixed before the first run. Run: node simulations/tests/cochlea_v2.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'cochlea_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, console }; vm.createContext(sandbox); vm.runInContext(src, sandbox);
const M = sandbox.module.exports;
let fail = 0, n = 0;
const ok = (name, cond, detail = '') => { n++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '   [' + detail + ']' : '')); if (!cond) fail++; };
const e = x => Number(x).toExponential(2), f = (x, d = 4) => Number(x).toFixed(d);

/* ── 1. Greenwood (1990) ── */
{ let a = 0, b = 0, mono = true, prev = -1;
  for (let k = 0; k <= 1000; k++) { const fr = 20 * Math.pow(1000, k / 1000), x = M.greenwoodInv(fr); a = Math.max(a, Math.abs(M.greenwood(x) / fr - 1)); if (x <= prev) mono = false; prev = x;
    const xx = k / 1000; b = Math.max(b, Math.abs(M.greenwoodInv(M.greenwood(xx)) - xx)); }
  ok('Greenwood: F(F⁻¹(f)) = f for 20 Hz–20 kHz (bet: rel. error < 1e-12)', a < 1e-12, e(a));
  ok('Greenwood: F⁻¹(F(x)) = x on [0,1] (bet: < 1e-12)', b < 1e-12, e(b));
  ok('Greenwood: 20 Hz–20 kHz maps strictly monotonically onto the length (bet: strictly increasing x)', mono);
  const x20 = M.greenwoodInv(20), x20k = M.greenwoodInv(20000);
  ok('Greenwood: 20 Hz and 20 kHz lie inside the membrane, within 1% of its ends (bet: 0 ≤ x(20) < 0.01, 0.99 < x(20k) ≤ 1)', x20 >= 0 && x20 < 0.01 && x20k > 0.99 && x20k <= 1, `x(20)=${f(x20, 5)} x(20k)=${f(x20k, 5)}`);
  ok('Greenwood: F(0.5) = 165.4(10^1.05 − 0.88) = 1710.27 Hz by hand (bet: within 0.05 Hz)', Math.abs(M.greenwood(0.5) - 1710.27) < 0.05, f(M.greenwood(0.5), 3));
  ok('Greenwood: distance from base runs 35 mm → 0 (bet: mm(x=0) = 35, mm(x=1) = 0, 1 kHz between 20 and 22 mm)', M.mmFromBase(0) === 35 && M.mmFromBase(1) === 0 && M.mmFromBase(M.greenwoodInv(1000)) > 20 && M.mmFromBase(M.greenwoodInv(1000)) < 22, f(M.mmFromBase(M.greenwoodInv(1000)), 2) + ' mm'); }

/* ── 2. Hopf oscillator: steady state ── */
{ let worst = 0; const Fs = [], Rs = [];
  for (let k = 0; k <= 30; k++) { const F = Math.pow(10, -3 + 3 * k / 30), R = M.hopfR(0, 0, F); worst = Math.max(worst, Math.abs(R / Math.cbrt(F) - 1)); Fs.push(Math.log(F)); Rs.push(Math.log(R)); }
  const mx = Fs.reduce((a, b) => a + b) / Fs.length, my = Rs.reduce((a, b) => a + b) / Rs.length;
  const slope = Fs.reduce((a, x, i) => a + (x - mx) * (Rs[i] - my), 0) / Fs.reduce((a, x) => a + (x - mx) ** 2, 0);
  ok('Hopf at the bifurcation (μ=0), on resonance: R = F^(1/3) over three decades (bet: rel. error < 1e-10)', worst < 1e-10, e(worst));
  ok('Hopf at the bifurcation: log–log slope of R against F is 1/3 (bet: |slope − 1/3| < 1e-9)', Math.abs(slope - 1 / 3) < 1e-9, f(slope, 12));
  const g1 = M.hopfR(0, 0, 1e-3) / 1e-3, g2 = M.hopfR(0, 0, 1) / 1;
  ok('Hopf at the bifurcation: gain R/F ∝ F^(−2/3), so 1000× quieter gives 100× more gain (bet: ratio within 1e-8 of 100)', Math.abs(g1 / g2 - 100) < 1e-8, f(g1 / g2, 9));
  let res = 0, seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let k = 0; k < 5000; k++) { const mu = -Math.pow(10, -3 + 3.5 * rnd()), d = (rnd() - 0.5) * 20, F = Math.pow(10, -5 + 7 * rnd()), R = M.hopfR(mu, d, F), r2 = R * R;
    res = Math.max(res, Math.abs(r2 * ((mu - r2) ** 2 + d * d) - F * F) / (F * F)); }
  ok('Hopf: R solves R²[(μ−R²)² + d²] = F² for 5000 random (μ ≤ 0, d, F) (bet: rel. residual < 1e-9)', res < 1e-9, e(res));
  let lin = 0; const ls = [];
  for (let k = 0; k <= 30; k++) { const F = Math.pow(10, -5 + 3 * k / 30), R = M.hopfR(-1, 0, F); lin = Math.max(lin, Math.abs(R / F - 1)); ls.push([Math.log(F), Math.log(R)]); }
  const sl = (ls[30][1] - ls[0][1]) / (ls[30][0] - ls[0][0]);
  ok('Amplifier off (μ = −1): response is linear, R = F/|μ|, over three decades (bet: rel. error < 0.1%, slope within 0.001 of 1)', lin < 1e-3 && Math.abs(sl - 1) < 1e-3, `err ${e(lin)} slope ${f(sl, 6)}`); }

/* ── 3. Independent check: integrate ż = (μ + iω₀)z − |z|²z + Σ F_j e^{iω_j t} with RK4 ── */
function integrate(mu, w0, tones, T0, T, dt) {
  let zr = 0, zi = 0, t = 0; const acc = tones.map(() => [0, 0]); let cnt = 0;
  const deriv = (zr, zi, t) => { let fr = 0, fi = 0; for (const q of tones) { fr += q.F * Math.cos(q.w * t); fi += q.F * Math.sin(q.w * t); }
    const m = zr * zr + zi * zi; return [mu * zr - w0 * zi - m * zr + fr, mu * zi + w0 * zr - m * zi + fi]; };
  const steps = Math.round((T0 + T) / dt);
  for (let s = 0; s < steps; s++) {
    const k1 = deriv(zr, zi, t), k2 = deriv(zr + 0.5 * dt * k1[0], zi + 0.5 * dt * k1[1], t + 0.5 * dt), k3 = deriv(zr + 0.5 * dt * k2[0], zi + 0.5 * dt * k2[1], t + 0.5 * dt), k4 = deriv(zr + dt * k3[0], zi + dt * k3[1], t + dt);
    zr += dt * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6; zi += dt * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6; t += dt;
    if (t > T0) { cnt++; tones.forEach((q, j) => { const c = Math.cos(q.w * t), sn = Math.sin(q.w * t); acc[j][0] += zr * c + zi * sn; acc[j][1] += zi * c - zr * sn; }); } }
  return acc.map(a => ({ R: Math.hypot(a[0], a[1]) / cnt, phase: Math.atan2(a[1], a[0]) }));
}
{ const w0 = M.PAR.Q0; let worstR = 0, worstP = 0;
  for (const [mu, d, F] of [[-0.05, 0, 0.0112], [-0.05, 0.3, 0.05], [-0.05, -1.2, 0.4], [-1, 0, 0.35], [-1, 2.5, 3], [-0.0125, 0.1, 0.002]]) {
    const r = integrate(mu, w0, [{ F, w: w0 + d }], 60 / Math.abs(mu) + 200, 400, 0.004)[0], R = M.hopfR(mu, d, F), P = M.hopfPhase(mu, d, R);
    worstR = Math.max(worstR, Math.abs(r.R / R - 1)); worstP = Math.max(worstP, Math.abs(r.phase - P)); }
  ok('Hopf: closed-form amplitude equals the amplitude reached by integrating the differential equation, 6 cases (bet: within 0.5%)', worstR < 5e-3, e(worstR));
  ok('Hopf: closed-form phase φ = −atan2(d, R² − μ) equals the integrated phase (bet: within 0.02 rad)', worstP < 0.02, e(worstP));
  /* two tones: the page's default pair, probe 40 dB at CF and a second tone 1.2× higher at 70 dB */
  const F1 = M.force(40), F2 = M.force(70), d2 = M.detune(1200, 1000), mu = M.PAR.muOn;
  const hb = M.hopfMulti(mu, [0, d2], [F1, F2]), num = integrate(mu, w0, [{ F: F1, w: w0 }, { F: F2, w: w0 + d2 }], 600, 3000, 0.004);
  const e1 = Math.abs(num[0].R / hb[0] - 1), e2 = Math.abs(num[1].R / hb[1] - 1);
  ok('Two tones: harmonic-balance amplitudes agree with direct integration, both components (bet: within 5%)', e1 < 0.05 && e2 < 0.05, `probe ${e(e1)}, second tone ${e(e2)}`);
  const alone = M.hopfR(mu, 0, F1), supp = M.dB(hb[0] / alone);
  ok('Two-tone suppression: a 70 dB tone 1.2× higher lowers the 40 dB probe response at the probe place (bet: by more than 10 dB)', supp < -10, f(supp, 2) + ' dB');
  const numSupp = M.dB(num[0].R / alone);
  ok('Two-tone suppression is present in the integrated equation as well (bet: more than 10 dB)', numSupp < -10, f(numSupp, 2) + ' dB'); }

/* ── 4. Read-outs: compression slope, Q10, gain, threshold ── */
{ let worst = 0;
  for (const mu of [-0.05, -1, -0.2]) for (let L = -20; L <= 100; L += 7) { const F = M.force(L), h = 1e-5;
    const fd = (Math.log(M.hopfR(mu, 0, F * (1 + h))) - Math.log(M.hopfR(mu, 0, F * (1 - h)))) / (Math.log(1 + h) - Math.log(1 - h)); worst = Math.max(worst, Math.abs(fd - M.slopeAtCF(mu, F))); }
  ok('I/O slope (R²−μ)/(3R²−μ) equals the finite-difference slope d ln R/d ln F (bet: < 1e-6)', worst < 1e-6, e(worst));
  const sQuiet = M.slopeAtCF(M.PAR.muOn, M.force(-20)), sMid = M.slopeAtCF(M.PAR.muOn, M.force(50)), sLoud = M.slopeAtCF(M.PAR.muOn, M.force(90)), sOff = M.slopeAtCF(M.PAR.muOff, M.force(50));
  ok('Healthy place: linear when very quiet, compressive when loud (bet: slope > 0.99 at −20 dB, < 0.5 at 50 dB, < 0.35 at 90 dB)', sQuiet > 0.99 && sMid < 0.5 && sLoud < 0.35, `${f(sQuiet)} ${f(sMid)} ${f(sLoud)}`);
  ok('Amplifier off: compression is lost at 50 dB (bet: slope > 0.9)', sOff > 0.9, f(sOff));
  /* Q10 against a brute-force scan of the iso-level frequency response */
  let wq = 0;
  for (const [mu, L] of [[-0.05, 0], [-0.05, 30], [-0.05, 60], [-0.2, 40], [-0.05, 85]]) { const F = M.force(L), R0 = M.hopfR(mu, 0, F); let d = 0; while (M.hopfR(mu, d, F) > R0 / Math.sqrt(10)) d += 1e-4;
    wq = Math.max(wq, Math.abs(M.PAR.Q0 / (2 * d) / M.q10(mu, F).q10 - 1)); }
  ok('Q10 closed form equals Q10 measured by scanning the frequency response, 5 cases (bet: within 1%)', wq < 0.01, e(wq));
  let monoQ = true, prev = Infinity; for (let L = 0; L <= 90; L += 5) { const q = M.q10(M.PAR.muOn, M.force(L)).q10; if (q >= prev) monoQ = false; prev = q; }
  ok('Tuning sharpens as input level falls: Q10 strictly decreasing with level, 0–90 dB (bet: strictly monotone)', monoQ, `Q10(0 dB)=${f(M.q10(M.PAR.muOn, M.force(0)).q10, 2)} Q10(60 dB)=${f(M.q10(M.PAR.muOn, M.force(60)).q10, 2)}`);
  const qOn = M.q10(M.PAR.muOn, M.force(30)).q10, qOff = M.q10(M.PAR.muOff, M.force(30)).q10;
  ok('Amplifier off broadens tuning at 30 dB (bet: Q10 falls by more than a factor of 5)', qOn / qOff > 5, `${f(qOn, 2)} → ${f(qOff, 2)}`);
  const gExp = 20 * Math.log10(M.PAR.muOff / M.PAR.muOn), g0 = M.gainDb(M.PAR.muOn, M.force(-20));
  ok('Small-signal gain of the amplifier is 20·log10(μ_off/μ_on) (bet: within 0.1 dB at −20 dB input)', Math.abs(g0 - gExp) < 0.1, `${f(g0, 3)} vs ${f(gExp, 3)} dB`);
  let monoG = true; prev = Infinity; for (let L = -20; L <= 100; L += 5) { const g = M.gainDb(M.PAR.muOn, M.force(L)); if (g >= prev) monoG = false; prev = g; }
  ok('Gain is largest for the quietest sounds: strictly decreasing with level; under 3 dB at 90 dB (bet as stated)', monoG && M.gainDb(M.PAR.muOn, M.force(90)) < 3, f(M.gainDb(M.PAR.muOn, M.force(90)), 3) + ' dB at 90 dB');
  ok('Threshold: healthy place 0 dB by construction; amplifier off raises it by the small-signal gain (bet: |0| < 0.01 dB; shift within 0.1 dB of gain)', Math.abs(M.thresholdDb(M.PAR.muOn)) < 0.01 && Math.abs(M.thresholdDb(M.PAR.muOff) - gExp) < 0.1, `${f(M.thresholdDb(M.PAR.muOn), 4)}, ${f(M.thresholdDb(M.PAR.muOff), 3)} dB`);
  const Pi = M.precisions(new Array(8).fill(1), { efferentDb: 10 }), mu = M.muFrom(Pi[0], 1);
  const dq = M.gainDb(M.PAR.muOn, M.force(-20)) - M.gainDb(mu, M.force(-20)), dl = M.gainDb(M.PAR.muOn, M.force(90)) - M.gainDb(mu, M.force(90));
  ok('Efferent attenuation of 10 dB lowers gain by 10 dB for quiet sounds and hardly at all for loud ones (bet: within 0.05 dB of 10 at −20 dB; < 1 dB at 90 dB)', Math.abs(dq - 10) < 0.05 && dl < 1 && dl > 0, `${f(dq, 3)} dB, ${f(dl, 3)} dB`); }

/* ── 5. Listener: exact Dirichlet inference against brute force ── */
{ let w = 0; for (let k = 1; k <= 20; k++) { let lf = 0; for (let j = 2; j <= k; j++) lf += Math.log(j); w = Math.max(w, Math.abs(M.lgamma(k + 1) - lf)); }
  ok('lnΓ(n+1) = ln n! for n = 1…20 (bet: < 1e-10)', w < 1e-10, e(w));
  let wd = Math.abs(M.digamma(1) + 0.5772156649015329); for (const x of [0.3, 1, 2.5, 7, 40]) wd = Math.max(wd, Math.abs(M.digamma(x + 1) - M.digamma(x) - 1 / x));
  ok('ψ(1) = −γ and ψ(x+1) − ψ(x) = 1/x (bet: < 1e-10)', wd < 1e-10, e(wd));
  /* B = 2 (a Beta density): Simpson quadrature on θ ∈ (0,1) */
  const simpson = (g, n = 20000) => { let s = 0; const h = 1 / n; for (let i = 0; i <= n; i++) { const x = Math.min(1 - 1e-12, Math.max(1e-12, i * h)); s += g(x) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); } return s * h / 3; };
  const beta = (a, b) => { const Z = simpson(x => Math.pow(x, a - 1) * Math.pow(1 - x, b - 1)); return x => Math.pow(x, a - 1) * Math.pow(1 - x, b - 1) / Z; };
  let wp = 0, wk = 0, wc = 0;
  for (const al of [[1, 1], [3, 2], [12, 2], [2, 9], [25, 4]]) for (const b of [0, 1]) {
    const o = M.observe(al, b), p = beta(al[0], al[1]), pred = simpson(x => (b === 0 ? x : 1 - x) * p(x));
    wp = Math.max(wp, Math.abs(Math.exp(-o.surprise) - pred));
    const q = beta(o.posterior[0], o.posterior[1]), kl = simpson(x => { const a = q(x), c = p(x); return a > 0 ? a * Math.log(a / c) : 0; });
    wk = Math.max(wk, Math.abs(kl - o.bayesianSurprise)); wc = Math.max(wc, Math.abs(o.bayesianSurprise - o.bayesianSurpriseClosed)); }
  ok('Predictive probability α_b/α₀ equals ∫θ_b p(θ|past)dθ by quadrature, two bands (bet: < 1e-7)', wp < 1e-7, e(wp));
  ok('Bayesian surprise (Dirichlet KL) equals ∫ q ln(q/p) by quadrature, two bands (bet: < 1e-6)', wk < 1e-6, e(wk));
  /* B = 3: midpoint grid on the simplex */
  { const al = [4, 2, 3], G = 700; let Z = 0; const acc = [0, 0, 0]; let klNum = 0; const o = M.observe(al, 1), po = o.posterior; let Zq = 0; const cells = [];
    for (let i = 0; i < G; i++) for (let j = 0; j < G - i; j++) { for (const off of [1 / 3, 2 / 3]) { if (off > 0.5 && j >= G - i - 1) continue; const t1 = (i + off) / G, t2 = (j + off) / G, t3 = 1 - t1 - t2;
      const p = Math.pow(t1, al[0] - 1) * Math.pow(t2, al[1] - 1) * Math.pow(t3, al[2] - 1), q = p * t2; Z += p; Zq += q; acc[0] += t1 * p; acc[1] += t2 * p; acc[2] += t3 * p; cells.push([p, q]); } }
    for (const [p, q] of cells) if (q > 0) klNum += (q / Zq) * Math.log((q / Zq) / (p / Z));
    const pe = Math.max(...acc.map((a, k) => Math.abs(a / Z - o.P[k])));
    ok('Three bands: predictive probabilities and Bayesian surprise equal brute-force sums over a grid on the simplex (bet: both < 1e-4)', pe < 1e-4 && Math.abs(klNum - o.bayesianSurprise) < 1e-4, `P ${e(pe)}, KL ${e(Math.abs(klNum - o.bayesianSurprise))}`); }
  /* sequence evidence: product of predictive probabilities = ∫ Π θ^{counts} p(θ) dθ */
  { const seq = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1]; let al = [1, 1], lp = 0; for (const b of seq) { const o = M.observe(al, b); lp -= o.surprise; al = o.posterior; }
    const n0 = seq.filter(b => b === 0).length, n1 = seq.length - n0, direct = simpson(x => Math.pow(x, n0) * Math.pow(1 - x, n1));
    ok('Summed surprise over a sequence equals −ln of the brute-force marginal likelihood ∫θ^n₀(1−θ)^n₁dθ (bet: rel. error < 1e-9)', Math.abs(Math.exp(lp) / direct - 1) < 1e-9, e(Math.abs(Math.exp(lp) / direct - 1))); }
  let wcl = wc; for (let k = 0; k < 500; k++) { const al = Array.from({ length: 8 }, (_, i) => 1 + ((k * 7 + i * 13) % 23) * 0.7), o = M.observe(al, k % 8); wcl = Math.max(wcl, Math.abs(o.bayesianSurprise - o.bayesianSurpriseClosed)); }
  ok('Bayesian surprise: general Dirichlet KL equals the one-count form −ln P + ψ(α_b+1) − ψ(α₀+1) (bet: < 1e-10)', wcl < 1e-10, e(wcl));
  /* repetition and deviance */
  let al = new Array(8).fill(1), prevS = Infinity, monoS = true, monoD = true, monoB = true, prevD = -Infinity, prevB = -Infinity, exact = 0;
  for (let k = 1; k <= 40; k++) { const o = M.observe(al, 3); if (o.surprise >= prevS) monoS = false; prevS = o.surprise; al = o.posterior;
    const dv = M.observe(al, 4); if (dv.surprise <= prevD) monoD = false; if (dv.bayesianSurprise <= prevB) monoB = false; prevD = dv.surprise; prevB = dv.bayesianSurprise; exact = Math.max(exact, Math.abs(dv.surprise - Math.log(8 + k))); }
  ok('Repetition: surprise at the standard falls strictly with each of 40 repetitions (bet: strictly decreasing)', monoS, `ends at ${f(prevS)} nats`);
  ok('Deviance: surprise at a deviant after n standards rises strictly with n = 1…40 and equals ln(8+n) (bet: strict, error < 1e-12)', monoD && exact < 1e-12, `ln 48 = ${f(prevD)} nats`);
  ok('Deviance: Bayesian surprise at a deviant after n standards also rises strictly with n (bet: strictly increasing)', monoB, `${f(prevB)} nats at n=40`); }

/* ── 6. Precision as gain ── */
{ const flat = M.precisions(new Array(8).fill(1), {});
  ok('Flat prediction gives unit precision in every band (bet: |Π − 1| < 1e-12)', Math.max(...flat.map(p => Math.abs(p - 1))) < 1e-12);
  const al = new Array(8).fill(1); al[3] += 30; const Pi = M.precisions(al, {}), PiA = M.precisions(al, { attend: 4 }), PiOff = M.precisions(al, { predictive: false });
  ok('After 30 standards the predicted band is attenuated and the others amplified (bet: Π_std < 0.5, every other Π > 1)', Pi[3] < 0.5 && Pi.every((p, b) => b === 3 || p > 1), Pi.map(p => f(p, 2)).join(' '));
  ok('Attending to a band doubles its precision unless clipped; precision stays within 1/4…4 (bet as stated)', Math.abs(PiA[4] - Math.min(4, 2 * Pi[4])) < 1e-12 && PiA.every(p => p <= 4 + 1e-12 && p >= 0.25 - 1e-12), `Π₄ ${f(Pi[4], 3)} → ${f(PiA[4], 3)}`);
  ok('Switching prediction-set gain off returns unit precision (bet: exact)', PiOff.every(p => Math.abs(p - 1) < 1e-12));
  ok('Lower precision moves μ away from the bifurcation; μ stays negative (bet: μ(Π_std) < μ_on < μ(Π=4) < 0)', M.muFrom(Pi[3], 1) < M.PAR.muOn && M.PAR.muOn < M.muFrom(4, 1) && M.muFrom(4, 1) < 0, `${f(M.muFrom(Pi[3], 1))} < ${M.PAR.muOn} < ${f(M.muFrom(4, 1))}`);
  ok('With no outer hair cells (h = 0) precision cannot change μ (bet: μ = μ_off for any Π)', M.muFrom(0.3, 0) === M.PAR.muOff && M.muFrom(4, 0) === M.PAR.muOff);
  const Fq = M.force(30), drop = M.dB(M.hopfR(M.muFrom(Pi[3], 1), 0, Fq) / M.hopfR(M.PAR.muOn, 0, Fq));
  ok('Sensory attenuation: after 30 standards the 30 dB standard evokes a smaller cochlear response than at first (bet: more than 3 dB smaller)', drop < -3, f(drop, 2) + ' dB'); }

/* ── 7. The simulation ── */
{ const run = seed => { const s = M.createSim({ seed, places: 120 }); for (let k = 0; k < 400 * 0.6 * 4; k++) s.advance(0.25); return s; };
  const a = run(5), b = run(5), c = run(6), tr = a.S.trace;
  ok('Deterministic: the same seed gives the same sequence; another seed a different one (bet: identical / different)', JSON.stringify(tr) === JSON.stringify(b.S.trace) && JSON.stringify(tr) !== JSON.stringify(c.S.trace), `${tr.length} tones`);
  const dev = tr.filter(t => t.deviant), std = tr.filter(t => !t.deviant && t.n > 20), rate = dev.length / tr.length;
  let gapOk = true; for (let i = 1; i < tr.length; i++) if (tr[i].deviant && (tr[i - 1].deviant || (i > 1 && tr[i - 2].deviant))) gapOk = false;
  ok('Oddball: deviants are rare and separated by at least two standards (bet: rate between 0.08 and 0.20; gap ≥ 2)', rate > 0.08 && rate < 0.2 && gapOk, f(rate, 3));
  const mean = v => v.reduce((x, y) => x + y, 0) / v.length;
  ok('Oddball: after tone 20 every deviant is more surprising than every standard, in both measures (bet: min deviant > max standard)', Math.min(...dev.filter(t => t.n > 20).map(t => t.surprise)) > Math.max(...std.map(t => t.surprise)) && Math.min(...dev.filter(t => t.n > 20).map(t => t.bayesianSurprise)) > Math.max(...std.map(t => t.bayesianSurprise)), `means ${f(mean(dev.map(t => t.surprise)), 3)} vs ${f(mean(std.map(t => t.surprise)), 3)} nats`);
  ok('Trace: ξ = Π·ε and ε = 1 − P at every tone (bet: < 1e-12)', Math.max(...tr.map(t => Math.abs(t.xi - t.Pi * (1 - t.P)))) < 1e-12);
  ok('Trace: Bayesian surprise never exceeds surprise (ψ(α_b+1) < ψ(α₀+1)) (bet: all tones)', tr.every(t => t.bayesianSurprise < t.surprise && t.bayesianSurprise > 0));
  /* place of the peak */
  const s = M.createSim({ seed: 1, places: 360 }); let worst = 0, mono = true, prevX = 2;
  for (const fr of [8000, 4000, 2000, 1000, 500, 250, 125]) { s.setStimulus({ kind: 'tone', f: fr, L: 40 }); const p = s.peak(); worst = Math.max(worst, Math.abs(p.cf / fr - 1)); if (p.x >= prevX) mono = false; prevX = p.x; }
  ok('A 40 dB tone peaks at the place whose Greenwood frequency is the tone’s, and lower tones peak nearer the apex (bet: within 2% (grid spacing); monotone)', worst < 0.02 && mono, e(worst));
  const width = L => { s.setStimulus({ kind: 'tone', f: 1000, L }); s.respond(); const m = Math.max(...s.S.env); let c = 0; for (const v of s.S.env) if (v > m / Math.sqrt(10)) c++; return c * 35 / 360; };
  ok('Excitation spreads with level: the 10 dB width along the membrane is narrower at 20 dB than at 70 dB (bet: at least 3× narrower)', width(70) / width(20) >= 3, `${f(width(20), 2)} mm vs ${f(width(70), 2)} mm`);
  s.setStimulus({ kind: 'tone', f: 1000, L: 20 }); const gq = s.peak().gainDb; s.setStimulus({ kind: 'tone', f: 1000, L: 80 }); const gl = s.peak().gainDb;
  ok('Whole bank: gain at the peak is far larger for a 20 dB tone than an 80 dB tone (bet: > 20 dB against < 5 dB)', gq > 20 && gl < 5, `${f(gq, 2)} dB, ${f(gl, 2)} dB`);
  s.set('ampOn', false); s.setStimulus({ kind: 'tone', f: 1000, L: 20 }); ok('Amplifier off: gain is exactly 0 dB everywhere (bet: |gain| < 1e-9)', Math.abs(s.peak().gainDb) < 1e-9); s.set('ampOn', true);
  s.set('health', 'basal'); const hi = s.probe(M.greenwoodInv(4000), 40), lo = s.probe(M.greenwoodInv(500), 40); s.set('health', 'normal'); const hi0 = s.probe(M.greenwoodInv(4000), 40);
  ok('Basal outer-hair-cell loss at the 4 kHz place: threshold up > 20 dB, compression lost (slope > 0.9), tuning broader (Q10 less than a fifth); 500 Hz place unchanged (bet as stated)',
    hi.thresholdDb > 20 && hi.slope > 0.9 && hi.q10 < hi0.q10 / 5 && Math.abs(lo.thresholdDb) < 0.01 && lo.slope < 0.5, `threshold +${f(hi.thresholdDb, 1)} dB, slope ${f(hi0.slope, 2)}→${f(hi.slope, 2)}, Q10 ${f(hi0.q10, 2)}→${f(hi.q10, 2)}`);
  /* chirp */
  s.setStimulus({ kind: 'chirp', L: 50 }); let cm = true, px = 2, cnt = 0; for (let k = 0; k < 28; k++) { s.advance(0.1); const p = s.peak(); if (p) { cnt++; if (p.x > px + 1e-12) cm = false; px = p.x; } }
  ok('Chirp: the peak moves from base towards apex and never back (bet: monotone over the glide; ≥ 25 samples)', cm && cnt >= 25, `${cnt} samples, ends at x=${f(px, 3)}`);
  /* vowels */
  const va = M.vowelComponents('a', 60), top = va.reduce((p, q) => (q.L > p.L ? q : p));
  ok('Vowel /a/: strongest harmonic at the set level and next to the first formant (bet: level = 60 dB exactly; within 120 Hz of 730 Hz)', Math.abs(top.L - 60) < 1e-9 && Math.abs(top.f - 730) <= 120 && va.every(c => c.f % 120 === 0), `${top.f} Hz, ${va.length} components`); }

/* ── 8. What is played is what drives the model ── */
{ const sr = 48000, goertzel = (y, fr) => { let re = 0, im = 0; for (let i = 0; i < y.length; i++) { re += y[i] * Math.cos(2 * Math.PI * fr * i / sr); im += y[i] * Math.sin(2 * Math.PI * fr * i / sr); } return 2 * Math.hypot(re, im) / y.length; };
  const y = M.waveform({ kind: 'tone', f: 1000, L: 70 }, sr, 1);
  ok('Playback: a 1000 Hz, 70 dB tone has its spectral line at 1000 Hz with amplitude amp(70) (bet: within 0.1%; nothing at 1500 Hz)', Math.abs(goertzel(y, 1000) / M.amp(70) - 1) < 1e-3 && goertzel(y, 1500) < 1e-6, e(Math.abs(goertzel(y, 1000) / M.amp(70) - 1)));
  const spec = { kind: 'pair', f: 1000, L: 70 }, y2 = M.waveform(spec, sr, 1), comps = M.components(spec, 0);
  ok('Playback: every component the model receives is in the samples at its own amplitude, two tones (bet: within 0.1%)', comps.length === 2 && comps.every(c => Math.abs(goertzel(y2, c.f) / M.amp(c.L) - 1) < 1e-3), comps.map(c => c.f + ' Hz').join(', '));
  const sv = { kind: 'vowel', vowel: 'i', L: 70 }, yv = M.waveform(sv, sr, 1), cv = M.components(sv, 0);
  ok('Playback: the same for every harmonic of a vowel (bet: within 0.1%)', cv.every(c => Math.abs(goertzel(yv, c.f) / M.amp(c.L) - 1) < 1e-3), cv.length + ' harmonics');
  const yc = M.waveform({ kind: 'chirp', L: 70 }, sr, 3); let worst = 0;
  for (const t0 of [0.5, 1.0, 1.5, 2.0, 2.5]) { let z = 0; const i0 = Math.round((t0 - 0.02) * sr), i1 = Math.round((t0 + 0.02) * sr); for (let i = i0; i < i1; i++) if ((yc[i] < 0) !== (yc[i + 1] < 0)) z++; worst = Math.max(worst, Math.abs(z / 2 / 0.04 / M.chirpFreq(t0) - 1)); }
  ok('Playback: the chirp’s frequency, counted from zero crossings of the samples, follows the model’s chirpFreq(t) (bet: within 3%)', worst < 0.03, e(worst)); }

/* ── 9. Display mappings of the stage (added with the redrawn stage; bets written before the first run) ── */
{ const D = M.DISPLAY; let mono = true, prev = -1, monoP = true, prevP = -1;
  for (let k = 0; k <= 400; k++) { const R = Math.pow(10, -4 + 5 * k / 400), g = M.glow(R), pr = M.pulseRate(R); if (g < prev - 1e-15) mono = false; prev = g; if (pr < prevP - 1e-15) monoP = false; prevP = pr; }
  ok('Glow: 0 in silence and at −60 dB, 0.5 at −30 dB, 1 at 0 dB and above, never decreasing with the response (bet: each within 1e-12; monotone)',
    M.glow(0) === 0 && Math.abs(M.glow(1e-3)) < 1e-12 && Math.abs(M.glow(Math.pow(10, -1.5)) - 0.5) < 1e-12 && Math.abs(M.glow(1) - 1) < 1e-12 && M.glow(7) === 1 && mono, f(M.glow(Math.pow(10, -1.5)), 6));
  ok('Pulse rate: the resting rate in silence, the maximum at full glow, rest + (max − rest)·glow² between, never decreasing (bet: within 1e-12; monotone)',
    M.pulseRate(0) === D.restRate && Math.abs(M.pulseRate(1) - D.maxRate) < 1e-12 && Math.abs(M.pulseRate(Math.pow(10, -1.5)) - (D.restRate + (D.maxRate - D.restRate) * 0.25)) < 1e-12 && monoP, `${D.restRate} … ${D.maxRate} per second`);
  ok('Efferent pulse rate: zero when precision is 1 or more; 0.05 per second per dB of attenuation below it (bet: Π = 0.5 gives 0.05 × 6.0206 within 1e-4)',
    M.efferentRate(1) === 0 && M.efferentRate(2.5) === 0 && Math.abs(M.efferentRate(0.5) - 0.05 * 6.0206) < 1e-4, f(M.efferentRate(0.5), 5));
  const a = new Array(M.PAR.nBands).fill(1), bs = M.bandOfF(M.ODD.standard), bd = M.bandOfF(M.ODD.deviant); let al = a, st = 0;
  for (let k = 0; k < 30; k++) { const o = M.observe(al, bs); st = o.surprise; al = o.posterior; } const dv = M.observe(al, bd).surprise;
  ok('Flash: surprise / 4 nats, capped at 1; after 30 standards a deviant flashes more than 10 times as large as the standard (bet as stated)',
    M.flash(0) === 0 && Math.abs(M.flash(2) - 0.5) < 1e-12 && M.flash(9) === 1 && M.flash(dv) > 10 * M.flash(st), `deviant ${f(M.flash(dv), 3)}, standard ${f(M.flash(st), 3)}`);
  const s = M.createSim({ seed: 3 }), width = () => { const S = s.respond(), pk = s.peak(), half = M.glow(pk.R) / 2; let n = 0; for (let i = 0; i < S.N; i++) if (M.glow(S.env[i]) >= half) n++; return { g: M.glow(pk.R), n }; };
  s.setStimulus({ kind: 'tone', f: 1000, L: 20 }); const on = width(); s.set('ampOn', false); const off = width(); s.set('ampOn', true);
  ok('Amplifier off looks dim and broad: for a 20 dB tone the peak glow falls by more than 0.3 and the stretch lit to half the peak glow is at least twice as long (bet as stated)',
    on.g - off.g > 0.3 && off.n >= 2 * on.n, `glow ${f(on.g, 3)} → ${f(off.g, 3)}; ${on.n} → ${off.n} places`);
  s.setStimulus({ kind: 'tone', f: 4000, L: 40 }); const n0 = width(); s.set('health', 'basal'); const n1 = width(); s.set('health', 'normal');
  ok('Basal hair-cell loss looks dim and broad: for a 4 kHz, 40 dB tone the peak glow falls by more than 0.2 and the half-glow stretch is longer (bet as stated)',
    n0.g - n1.g > 0.2 && n1.n > n0.n, `glow ${f(n0.g, 3)} → ${f(n1.g, 3)}; ${n0.n} → ${n1.n} places`); }

console.log(`\n${n - fail}/${n} passed` + (fail ? `, ${fail} FAILED` : ''));
process.exit(fail ? 1 : 0);
