// Model checks for simulations/active_inference_network_v2.html.
// Run: node simulations/tests/active_inference_network_v2.test.js
// Every bet (the pass/fail threshold) was written before the first run. Any bet changed afterwards is marked "CHANGED".
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'active_inference_network_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const M = new Function('module', 'window', src + '\nreturn MODEL;')({ exports: {} }, undefined);
let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const f = (x, d = 4) => (typeof x === 'number' ? x.toFixed(d) : String(x));
const avgR = (S, T, idx) => { const n = Math.round(T / S.dt); let a = 0; for (let i = 0; i < n; i++) { M.step(S); a += M.order(S, idx).r; } return a / n; };

// 1. The equation run is the gradient of the free energy shown.
{ const S = M.create({ N: 30, graph: 'small', K: 1.7, Delta: 0.4, seed: 3 }); const d = M.deriv(S, S.theta, new Float64Array(30)); let e = 0, e2 = 0;
  const tot = th => M.freeEnergy(S, th).total;
  for (let i = 0; i < 30; i++) { const h = 1e-5, a = Float64Array.from(S.theta), b = Float64Array.from(S.theta); a[i] += h; b[i] -= h;
    const dFi = (M.freeEnergy(S, a).Fi[i] - M.freeEnergy(S, b).Fi[i]) / (2 * h); e = Math.max(e, Math.abs(d[i] - (S.omega[i] - dFi)));
    e2 = Math.max(e2, Math.abs(d[i] - (S.omega[i] - 0.5 * (tot(a) - tot(b)) / (2 * h)))); }
  ok('θ̇_i = ω_i − ∂F_i/∂θ_i by central differences (bet: < 1e-7)', e < 1e-7, e.toExponential(2));
  ok('symmetric κ: θ̇_i = ω_i − ½ ∂(ΣF)/∂θ_i (bet: < 1e-7)', e2 < 1e-7, e2.toExponential(2)); }

// 2. All-to-all: the pairwise sum equals the mean-field form K r sin(ψ − θ_i).
{ const S = M.create({ N: 50, K: 2.3, seed: 9 }); const a = M.deriv(S, S.theta, new Float64Array(50)), b = M.deriv(S, S.theta, new Float64Array(50), true); let e = 0;
  const o = M.order(S); for (let i = 0; i < 50; i++) e = Math.max(e, Math.abs(a[i] - b[i]), Math.abs(a[i] - (S.omega[i] + S.K * o.r * Math.sin(o.psi - S.theta[i]))));
  ok('(K/N) Σ_j sin(θ_j − θ_i) = K r sin(ψ − θ_i) (bet: < 1e-12)', S.meanField && e < 1e-12, e.toExponential(2)); }

// 3. Cauchy quantiles.
{ const w = M.cauchyQuantiles(1000, 0.5, 2); let inside = 0, sym = 0; for (let i = 0; i < 1000; i++) { if (Math.abs(w[i] - 2) < 0.5) inside++; sym = Math.max(sym, Math.abs((w[i] - 2) + (w[999 - i] - 2))); }
  ok('Cauchy quantiles: half the agents lie within ±Δ of ω0 (bet: exactly 500 of 1000)', inside === 500, String(inside));
  ok('Cauchy quantiles are symmetric about ω0 (bet: < 1e-9)', sym < 1e-9, sym.toExponential(2));
  const w2 = M.cauchyQuantiles(2, 0.5, 0); ok('N = 2 quantiles differ by 2Δ (bet: < 1e-12)', Math.abs((w2[1] - w2[0]) - 1) < 1e-12, f(w2[1] - w2[0], 12)); }

// 4. The transition. N = 1000, Δ = 0.5 (K_c = 1): time-averaged r against sqrt(1 − K_c/K).
{ for (const [k, tol] of [[1.2, 0.06], [1.5, 0.03], [2, 0.03], [3, 0.03], [4, 0.03]]) {
    const S = M.create({ N: 1000, K: k, Delta: 0.5, seed: 11 }); M.run(S, 150); const r = avgR(S, 100), th = M.rTheory(k, 0.5);
    ok(`r(K = ${k} K_c), N = 1000, vs sqrt(1 − K_c/K) = ${f(th)} (bet: within ${tol})`, Math.abs(r - th) < tol, `measured ${f(r)}`); }
  ok('K_c = 2Δ and r_theory = 0 at and below it', M.Kc(0.5) === 1 && M.rTheory(1, 0.5) === 0 && M.rTheory(0.7, 0.5) === 0); }
{ const S = M.create({ N: 1000, K: 2, Delta: 0.5, seed: 11 }); M.run(S, 200); const fr = M.lockedCount(S).n / 1000, th = M.lockedTheory(2, 0.5);
  ok(`fraction of agents at the common frequency, K = 2 K_c, vs (2/π) atan(K r/Δ) = ${f(th)} (bet: within 0.03)`, Math.abs(fr - th) < 0.03, `measured ${f(fr, 3)}`); }
// 4b. The size shown on the page by default (N = 40): the same curve, looser bet.
{ let worst = 0; for (const k of [1.5, 2, 3, 4]) { const S = M.create({ N: 40, K: k, Delta: 0.5, seed: 1 }); M.run(S, 150); worst = Math.max(worst, Math.abs(avgR(S, 200) - M.rTheory(k, 0.5))); }
  ok('N = 40, K = 1.5…4 K_c: r within 0.10 of the N → ∞ curve (bet: 0.10)', worst < 0.10, `worst ${f(worst)}`); }

// 5. Below K_c: r ~ N^(−1/2).
{ const Ns = [100, 400, 1600], rs = Ns.map(N => { let a = 0; for (const seed of [1, 2, 3]) { const S = M.create({ N, K: 0.5, Delta: 0.5, seed }); M.run(S, 40); a += avgR(S, 80); } return a / 3; });
  const slope = Math.log(rs[2] / rs[0]) / Math.log(Ns[2] / Ns[0]);
  ok('K = 0.5 K_c: r√N stays between 0.5 and 2.5 for N = 100, 400, 1600 (bet)', rs.every((r, i) => r * Math.sqrt(Ns[i]) > 0.5 && r * Math.sqrt(Ns[i]) < 2.5), rs.map((r, i) => f(r * Math.sqrt(Ns[i]), 3)).join(', '));
  ok('K = 0.5 K_c: log–log slope of r against N between −0.7 and −0.3 (bet)', slope > -0.7 && slope < -0.3, f(slope, 3));
  let a = 0; for (let seed = 1; seed <= 8; seed++) { const S = M.create({ N: 200, K: 0, Delta: 0.5, seed }); a += avgR(S, 100); } a /= 8;
  ok('K = 0: mean r√N = √(π/4) = 0.886 (bet: within 0.15)', Math.abs(a * Math.sqrt(200) - Math.sqrt(Math.PI / 4)) < 0.15, f(a * Math.sqrt(200), 3)); }

// 6. Two agents: lock iff K ≥ |Δω|, lag asin(Δω/K).  (κ_12 = κ_21 = K/2.)
{ let worst = 0, okLock = true, okBeat = 0;
  for (const [dw, K] of [[1, 1.5], [1, 3], [0.4, 0.5], [-0.8, 1], [1, 1.02]]) {
    const S = M.create({ N: 2, K, seed: 4, omega: [dw / 2, -dw / 2] }); M.run(S, 600);
    const lag = M.wrap(S.theta[0] - S.theta[1]), th = M.twoAgent(dw / 2, -dw / 2, K / 2, K / 2);
    worst = Math.max(worst, Math.abs(lag - Math.asin(dw / K)), Math.abs(th.lag - Math.asin(dw / K))); okLock = okLock && th.locks; }
  ok('two agents, K > |Δω|: lag θ1 − θ2 → asin(Δω/K) (bet: < 1e-6)', worst < 1e-6 && okLock, worst.toExponential(2));
  for (const [dw, K] of [[1, 0.98], [1, 0.5], [0.6, 0.3]]) {
    const S = M.create({ N: 2, K, seed: 4, omega: [dw / 2, -dw / 2] }); M.run(S, 100); const a = S.theta[0] - S.theta[1]; M.run(S, 2000); const b = S.theta[0] - S.theta[1];
    const beat = (b - a) / 2000, th = M.twoAgent(dw / 2, -dw / 2, K / 2, K / 2);     // mean drift rate = sqrt(Δω² − K²)
    okBeat = Math.max(okBeat, Math.abs(beat - Math.sqrt(dw * dw - K * K)) / Math.sqrt(dw * dw - K * K)); okLock = okLock && !th.locks && Math.abs(th.beat - Math.sqrt(dw * dw - K * K)) < 1e-12; }
  ok('two agents, K < |Δω|: no lock; mean drift rate = sqrt(Δω² − K²) (bet: within 2%)', okBeat < 0.02 && okLock, `worst relative error ${okBeat.toExponential(2)}`); }

// 7. Deafening agent 1 (κ_12 = 0): agent 2 follows at agent 1's frequency; lag asin(2Δω/K); lock iff K/2 ≥ |Δω|.
{ const dw = 0.5, K = 2, S = M.create({ N: 2, K, seed: 4, omega: [3 + dw / 2, 3 - dw / 2] }); S.gain[0] = 0; M.setCoupling(S); M.run(S, 600);
  const d = M.deriv(S, S.theta, new Float64Array(2)), lag = M.wrap(S.theta[0] - S.theta[1]), th = M.twoAgent(S.omega[0], S.omega[1], 0, K / 2);
  ok('deaf leader: both run at the leader\'s frequency ω1 (bet: < 1e-8)', Math.abs(d[0] - S.omega[0]) < 1e-8 && Math.abs(d[1] - S.omega[0]) < 1e-8 && Math.abs(th.Omega - S.omega[0]) < 1e-12, `${f(d[0], 9)}, ${f(d[1], 9)}`);
  ok('deaf leader: follower lags by asin(2Δω/K) (bet: < 1e-6)', Math.abs(lag - Math.asin(2 * dw / K)) < 1e-6 && Math.abs(th.lag - lag) < 1e-6, f(lag, 8));
  const S2 = M.create({ N: 2, K: 0.9, seed: 4, omega: [dw / 2, -dw / 2] }); S2.gain[0] = 0; M.setCoupling(S2); M.run(S2, 800);
  ok('deaf leader with K/2 < |Δω| ≤ K: the pair no longer locks (bet: phase difference > 2π after 800 s)', Math.abs(S2.theta[0] - S2.theta[1]) > 2 * Math.PI && !M.twoAgent(dw / 2, -dw / 2, 0, 0.45).locks);
  const S3 = M.create({ N: 2, K: 1.5, seed: 4, omega: [3.2, 2.9] }); M.run(S3, 400); const d3 = M.deriv(S3, S3.theta, new Float64Array(2));
  ok('mutual listening: common frequency is the mean (bet: < 1e-8)', Math.abs(d3[0] - 3.05) < 1e-8 && Math.abs(d3[1] - 3.05) < 1e-8, f(d3[0], 9)); }

// 8. Equal natural frequencies: total free energy never rises (symmetric κ, no noise).
{ for (const g of ['all', 'ring', 'small', 'two']) { const S = M.create({ N: 24, graph: g, K: 1.5, Kb: 0.3, Delta: 0, omega0: 2.5, seed: 6 }); let prev = M.freeEnergy(S).total, up = 0; const F0 = prev;
    for (let i = 0; i < 4000; i++) { M.step(S); const F = M.freeEnergy(S).total; up = Math.max(up, F - prev); prev = F; }
    ok(`equal ω, ${g}: ΣF non-increasing over 4000 steps (bet: largest rise < 1e-10)`, up < 1e-10, `F ${f(F0, 3)} → ${f(prev, 6)}, largest rise ${up.toExponential(1)}`); }
  const S = M.create({ N: 24, K: 1.5, Delta: 0, seed: 6 }); M.run(S, 60); ok('equal ω, all-to-all: r → 1 and ΣF → 0 (bet: 1 − r < 1e-6, F < 1e-6)', 1 - M.order(S).r < 1e-6 && M.freeEnergy(S).total < 1e-6, `r ${f(M.order(S).r, 8)}`); }

// 9. Deterministic by seed.
{ const go = seed => { const S = M.create({ N: 24, graph: 'two', K: 4, Kb: 0.5, Delta: 0.1, offset: 0.4, D: 0.05, seed }); M.run(S, 20); return Array.from(S.theta).join(','); };
  ok('same seed, same run (noise included); different seed, different run', go(5) === go(5) && go(5) !== go(6)); }

// 10. Two communities (n = 12 each, K = 4, Δ = 0.1, mean frequencies 0.4 rad/s apart).
{ const mk = Kb => M.create({ N: 24, graph: 'two', K: 4, Kb, Delta: 0.1, offset: 0.4, seed: 2 }); const A = [...Array(12).keys()], B = A.map(i => i + 12);
  let S = mk(0); M.run(S, 100); const rA = avgR(S, 50, A), rB = avgR(S, 50, B), rG = avgR(S, 200), p = M.plvGroups(S, S.g.group);
  ok('bridges at zero precision: each community coherent (bet: r_A, r_B > 0.9)', rA > 0.9 && rB > 0.9, `${f(rA, 3)}, ${f(rB, 3)}`);
  ok('…while the pair is not: time-averaged global r near 2/π = 0.637 (bet: within 0.08)', Math.abs(rG - 2 / Math.PI) < 0.08, f(rG, 3));
  ok('…phase-locking: within > 0.9, between < 0.3 (bet)', p.within > 0.9 && p.between < 0.3, `${f(p.within, 3)}, ${f(p.between, 3)}`);
  S = mk(2); M.run(S, 200); const rM = avgR(S, 100), p2 = M.plvGroups(S, S.g.group);
  ok('bridge precision 2: the two merge (bet: global r > 0.9, between-PLV > 0.9)', rM > 0.9 && p2.between > 0.9, `${f(rM, 3)}, ${f(p2.between, 3)}`);
  // rigid-community estimate of the merging point: κ_b* ≈ n δ / (2m) = 12·0.4/6 = 0.8
  const est = 12 * 0.4 / (2 * 3), drift = Kb => { const s = mk(Kb); M.run(s, 300); const a = M.order(s, A).psi - M.order(s, B).psi; let tot = 0, prev = a; for (let i = 0; i < 30000; i++) { M.step(s); const c = M.order(s, A).psi - M.order(s, B).psi; tot += M.wrap(c - prev); prev = c; } return Math.abs(tot); };
  const dLo = drift(0.6 * est), dHi = drift(1.4 * est);
  ok('merging point within ±40% of the rigid estimate nδ/(2m) = 0.8 (bet: drifting at 0.48, locked at 1.12)', dLo > 2 * Math.PI && dHi < 0.5, `relative phase travelled in 300 s: ${f(dLo, 2)} rad at 0.48, ${f(dHi, 3)} rad at 1.12`);
  const c = M.components(M.graph('two', 24, { bridges: 0 }).adj, 24); ok('with every bridge cut the graph has two components', c.count === 2); }

// 11. Information estimators, first on synthetic data with known answers…
{ const r = M.rng(8), n = 5000, x = new Float64Array(n), y = new Float64Array(n), Z = new Float64Array(n);
  for (let i = 0; i < n; i++) { Z[i] = M.gauss(r); x[i] = Z[i] + M.gauss(r); y[i] = Z[i] + M.gauss(r); }
  ok('Gaussian CMI estimator: x ⟂ y | z gives ≈ 0 (bet: < 0.005 nats)', M.cmiGauss(x, y, Z, 1, n) < 0.005, f(M.cmiGauss(x, y, Z, 1, n), 5));
  for (let i = 0; i < n; i++) { const e = M.gauss(r); x[i] = Z[i] + e; y[i] = Z[i] + 0.6 * e + 0.8 * M.gauss(r); }
  ok('Gaussian CMI estimator: partial correlation 0.6 gives −½ln(1 − 0.36) = 0.2231 (bet: within 0.03)', Math.abs(M.cmiGauss(x, y, Z, 1, n) + 0.5 * Math.log(0.64)) < 0.03, f(M.cmiGauss(x, y, Z, 1, n), 4));
  const d = new Float64Array(n); for (let i = 0; i < n; i++) d[i] = M.wrap(0.3 * M.gauss(r));
  const exact = Math.log(2 * Math.PI) - 0.5 * Math.log(2 * Math.PI * Math.E * 0.09);
  ok(`phase MI estimator: wrapped normal σ = 0.3 gives ln2π − ½ln(2πeσ²) = ${f(exact, 3)} (bet: within 0.1)`, Math.abs(M.miPhase(d, n) - exact) < 0.1, f(M.miPhase(d, n), 4));
  for (let i = 0; i < n; i++) d[i] = 2 * Math.PI * r() - Math.PI; ok('phase MI estimator: uniform difference gives ≈ 0 (bet: < 0.01)', M.miPhase(d, n) < 0.01, f(M.miPhase(d, n), 5)); }
// …then on the model: merged communities with noise. Interiors informative about each other, but not given the linking nodes.
{ const S = M.create({ N: 24, graph: 'two', K: 4, Kb: 2, Delta: 0.1, offset: 0.4, D: 0.05, seed: 2 }); const I = M.infoSampler(S, 6000); M.run(S, 100);
  for (let k = 0; k < 6000; k++) { M.run(S, 0.25); M.infoSample(S, I); } const v = M.info(I);
  ok('merged, noisy: I(interior A; interior B) is large (bet: > 0.5 nats)', v.mi > 0.5, f(v.mi, 3));
  ok('merged, noisy: I(interior A; interior B | linking nodes) ≈ 0 (bet: < 0.02 nats)', v.cmi < 0.02, f(v.cmi, 4));
  ok('interior and linking sets are as designed (9 + 9 interior, 3 + 3 linking)', I.A.length === 9 && I.B.length === 9 && I.zA.length === 3 && I.zB.length === 3);
  const S0 = M.create({ N: 24, graph: 'two', K: 4, Kb: 0, Delta: 0.1, offset: 0.4, D: 0.05, seed: 2 }); const I0 = M.infoSampler(S0, 6000); M.run(S0, 100);
  for (let k = 0; k < 6000; k++) { M.run(S0, 0.25); M.infoSample(S0, I0); }
  ok('bridges at zero precision: I(interior A; interior B) ≈ 0 (bet: < 0.02 nats)', M.info(I0).mi < 0.02, f(M.info(I0).mi, 4)); }

// 12. Phase-locking value and colour map.
{ const S = M.create({ N: 2, K: 3, seed: 1, omega: [0.5, -0.5] }); M.run(S, 200); ok('PLV of a locked pair → 1 (bet: > 0.999)', M.plv(S, 0, 1) > 0.999, f(M.plv(S, 0, 1), 6));
  const S2 = M.create({ N: 2, K: 0, seed: 1, omega: [0.5, -0.5] }); M.run(S2, 400); ok('PLV of an uncoupled pair, window 20 s, Δω = 1: ≈ 1/sqrt(1 + 20²) = 0.050 (bet: < 0.1)', M.plv(S2, 0, 1) < 0.1, f(M.plv(S2, 0, 1), 4));
  let gamut = true, lo = 1e9, hi = 0; const lum = c => { const l = c.map(v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
  for (let k = 0; k < 360; k++) { const c = M.phaseColour(k * Math.PI / 180); gamut = gamut && c.inGamut; const Y = lum(c); lo = Math.min(lo, Y); hi = Math.max(hi, Y); }
  const c0 = M.phaseColour(-Math.PI), c1 = M.phaseColour(Math.PI);
  ok('phase colours: all inside sRGB, cyclic, luminance spread small (bet: max/min < 1.25)', gamut && Math.abs(c0[0] - c1[0]) < 1e-9 && hi / lo < 1.25, `luminance ${f(lo, 3)}–${f(hi, 3)}`); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
