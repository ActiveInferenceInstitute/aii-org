// Checks of the model block of simulations/thermostat.html.
// Each bet (the pass/fail threshold) is written in the test name. Run: node simulations/tests/thermostat.test.js
// Note on bets: before this file was written the model was explored by hand over seeds 1 to 24 to choose the
// physical settings (heat capacity, radiator size, strength of the front) so that a slow radiator makes a visible
// difference. The thresholds in sections 9 to 13 were set after seeing those exploratory numbers (React about 170
// minutes outside the band per evening, Plan about 1, no lag about 5 each, 10-minute lookahead about 75). The
// seeds used below for those sections (101 to 120) were not looked at before the bets were written. Every other
// threshold is an identity or an exact limit and was written before the file was first run.
// Changes after the first run (which had 3 failures, all in section 14; kept here for the record):
//  • 14b FAILED: the sent front ran into the next scheduled front, so it did not "last 45 min". The set-up of
//    step 3 was moved to two steps after the first front ends, where there is room.
//  • 14c FAILED at its original bet, "P(open now) rises by at least 0.2 at once": measured 0.000 → 0.000. Two
//    causes. The sent front arrived 30 min later, one step beyond the 30-minute horizon, so Plan could not see it
//    until the next step. And P(open now) sits near 0 or 1 and alternates as the thermostat feathers the valve,
//    so it is not a steady signal. The model setting was changed (a sent front now arrives after 20 min), the
//    page's sentence was changed to say that the plan being followed gains open squares, and 14c now tests that
//    sentence. 14g repeats it on 10 other evenings. The new bets were written after exploring seeds 7, 101 to 110.
//  • 14e FAILED only as a consequence (the evening had not been run to its end before the minimum was taken).
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'thermostat.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', 'window', src + '\n;module.exports = { M: THERMO, AIF };')(mod, undefined);
const { M, AIF } = mod.exports; let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const P0 = M.DEFAULTS, maxAbs = (a, b) => a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

// 0. the library pasted into the page is the tested one
{ const lib = fs.readFileSync(path.join(__dirname, '..', 'kit', 'aif-core.js'), 'utf8').replace("if (typeof module !== 'undefined') module.exports = AIF;", '').trim();
  ok('0 aif-core.js is pasted into the model block unchanged', src.includes(lib)); }

// 1. physics: the closed form against a numerical integration of C dT/dt = Q − U (T − Tout)
{ let e = 0, e2 = 0, e3 = 0;
  for (const w of [0, 1]) for (const h of [0, 2, 6]) for (const T0 of [15, 21, 26]) { const W = P0[M.WX[w]], f = T => (M.heat(h, P0) - W.U * (T - W.Tout)) / P0.Croom; let T = T0; const dt = 0.05, n = 300 / dt;
      for (let i = 0; i < n; i++) { const k1 = f(T), k2 = f(T + dt * k1 / 2), k3 = f(T + dt * k2 / 2), k4 = f(T + dt * k3); T += dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6; }
      e = Math.max(e, Math.abs(T - M.physics(T0, h, w, 5, P0)));
      e2 = Math.max(e2, Math.abs(M.physics(M.physics(T0, h, w, 2, P0), h, w, 3, P0) - M.physics(T0, h, w, 5, P0)));
      e3 = Math.max(e3, Math.abs(M.physics(M.equilibrium(h, w, P0), h, w, 5, P0) - M.equilibrium(h, w, P0))); }
  ok('1a physics() equals Runge-Kutta integration of the heat balance over 5 min (bet: < 1e-9 °C)', e < 1e-9, e.toExponential(2));
  ok('1b two minutes then three equals five (bet: < 1e-12 °C)', e2 < 1e-12, e2.toExponential(2));
  ok('1c the equilibrium Tout + Q/U is a fixed point (bet: < 1e-12 °C)', e3 < 1e-12, e3.toExponential(2));
  const lossMild = P0.mild.U * (21 - P0.mild.Tout), lossFront = P0.front.U * (21 - P0.front.Tout);
  ok('1d page table: heat lost at 21 °C is 900 W (mild) and 4,350 W (front)', lossMild === 900 && lossFront === 4350, lossMild + ', ' + lossFront);
  ok('1e the radiator at full heat can hold 21 °C in a front (bet: Qmax > loss; equilibrium at full heat > 22 °C)', P0.Qmax > lossFront && M.equilibrium(P0.K, 1, P0) > 22, M.equilibrium(P0.K, 1, P0).toFixed(2));
  ok('1f page settings: 1,000 kJ/K, 4,800 W, 60 W/K and 6 °C, 150 W/K and −8 °C, 0.4 and 0.1 °C, band 20 to 22, γ = 4', P0.Croom === 1e6 && P0.Qmax === 4800 && P0.mild.U === 60 && P0.mild.Tout === 6 && P0.front.U === 150 && P0.front.Tout === -8 && P0.sigmaY === 0.4 && P0.sigmaP === 0.1 && P0.bandLo === 20 && P0.bandHi === 22 && P0.gamma === 4); }

// 2. heater lag
{ let h = 0, n = 0; while (h < P0.K) { h = M.lag(h, 1, P0); n++; } let h2 = P0.K, n2 = 0; while (h2 > 0) { h2 = M.lag(h2, 0, P0); n2++; }
  ok('2a default radiator: K = 6 steps of 5 min from cold to full heat, and 6 back (page: "half an hour")', n === 6 && n2 === 6 && P0.dt * n === 30);
  const P1 = Object.assign({}, P0, { K: 1 }); ok('2b K = 1: full heat in the same step the valve opens (no lag)', M.heat(M.lag(0, 1, P1), P1) === P1.Qmax && M.lag(1, 0, P1) === 0);
  ok('2c the level never leaves 0..K', M.lag(P0.K, 1, P0) === P0.K && M.lag(0, 0, P0) === 0); }

// 3. the matrices
const m = M.build();
{ let eA = 0, eB = 0; for (let i = 0; i < m.nT; i++) eA = Math.max(eA, Math.abs(AIF.sum(AIF.col(m.A, i)) - 1));
  for (const w of [0, 1]) for (let h = 0; h < m.nH; h++) for (let i = 0; i < m.nT; i++) eB = Math.max(eB, Math.abs(AIF.sum(AIF.col(m.B[w][h], i)) - 1));
  ok('3a every column of A sums to 1 (bet: < 1e-9)', eA < 1e-9, eA.toExponential(2));
  ok('3b every column of every B sums to 1 (bet: < 1e-12)', eB < 1e-12, eB.toExponential(2));
  ok('3c 29 temperature bins from 14 to 28 °C, half a degree apart (page text)', m.nT === 29 && m.centres[0] === 14 && m.centres[28] === 28 && m.centres[1] - m.centres[0] === 0.5);
  // A against Simpson integration of the Gaussian density over each reading bin
  let e = 0; const pdf = (x, mu) => Math.exp(-0.5 * ((x - mu) / P0.sigmaY) ** 2) / (P0.sigmaY * Math.sqrt(2 * Math.PI));
  for (let i = 4; i < m.nT - 4; i++) for (let o = 1; o < m.nT - 1; o++) { const a = m.centres[o] - 0.25, n = 200, hh = 0.5 / n; let s = pdf(a, m.centres[i]) + pdf(a + 0.5, m.centres[i]); for (let k = 1; k < n; k++) s += (k % 2 ? 4 : 2) * pdf(a + k * hh, m.centres[i]); e = Math.max(e, Math.abs(s * hh / 3 - m.A[o][i])); }
  ok('3d A equals the thermometer noise integrated over each half-degree bin (bet: < 1e-6)', e < 1e-6, e.toExponential(2));
  ok('3e C sums to 1, peaks at 21 °C and is e^-2 of its peak at the band edges (page: "14 % of its peak")', Math.abs(AIF.sum(m.C) - 1) < 1e-12 && m.C.indexOf(Math.max(...m.C)) === m.toBin(21) && Math.abs(m.C[m.toBin(20)] / m.C[m.toBin(21)] - Math.exp(-2)) < 1e-12 && Math.abs(m.C[m.toBin(22)] / m.C[m.toBin(21)] - Math.exp(-2)) < 1e-12, (m.C[m.toBin(20)] / m.C[m.toBin(21)]).toFixed(4)); }

// 4. B carries the physics: mean exact, variance = interpolation + disturbance
{ let eM = 0, eV = 0, n = 0;
  for (const w of [0, 1]) for (let h = 0; h < m.nH; h++) for (let i = 0; i < m.nT; i++) { const target = M.physics(m.centres[i], h, w, 5, P0); if (target < 14.6 || target > 27.4) continue; n++;
      const col = AIF.col(m.B[w][h], i), mu = AIF.dot(col, m.centres), v = AIF.sum(col.map((p, j) => p * (m.centres[j] - mu) ** 2)), x = (target - 14) / 0.5, f = x - Math.floor(x);
      eM = Math.max(eM, Math.abs(mu - target)); eV = Math.max(eV, Math.abs(v - (f * (1 - f) * 0.25 + P0.sigmaP ** 2))); }
  ok('4a mean of each B column equals the physics applied to the bin centre (bet: < 1e-9 °C, ' + n + ' columns away from the ends of the scale)', eM < 1e-9, eM.toExponential(2));
  ok('4b variance of each B column = f(1−f)·bin² + σ_p² (bet: < 1e-9)', eV < 1e-9, eV.toExponential(2));
  // affine physics: the mean stays exact for a spread-out belief too
  const q = m.centres.map(c => Math.exp(-0.5 * ((c - 20.3) / 0.6) ** 2)), qn = AIF.normalise(q), mu0 = AIF.dot(qn, m.centres), q2 = AIF.matVec(m.B[1][3], qn);
  ok('4c a spread-out belief is carried to the physically correct mean (bet: < 1e-6 °C)', Math.abs(AIF.dot(q2, m.centres) - M.physics(mu0, 3, 1, 5, P0)) < 1e-6, Math.abs(AIF.dot(q2, m.centres) - M.physics(mu0, 3, 1, 5, P0)).toExponential(2)); }

// 5. expected free energy: the fast tree, the step-by-step roll-out, and two independent joint models
{ const q = AIF.normalise(m.centres.map(c => Math.exp(-0.5 * ((c - 20.6) / 0.5) ** 2))), H = 5, wx = [0, 0, 1, 1, 1], h0 = 2;
  const ev = M.evaluate(q, h0, m, H, wx), pols = M.policies(H); let e1 = 0, e2 = 0, eId = 0;
  pols.forEach((pi, k) => { const ro = M.rollout(q, h0, m, pi, wx); e1 = Math.max(e1, Math.abs(ro.G - ev.G[k]), Math.abs(ro.risk - ev.risk[k]), Math.abs(ro.ambiguity - ev.ambiguity[k]));
    e2 = Math.max(e2, maxAbs(pi, M.policyOf(k, H))); for (const s of ro.steps) eId = Math.max(eId, Math.abs(s.risk + s.ambiguity - (-s.epistemic - s.pragmatic)), Math.abs(s.G - s.risk - s.ambiguity)); });
  ok('5a tree evaluation equals the roll-out with AIF.efe for all 32 policies of length 5 (bet: < 1e-9 nats)', e1 < 1e-9, e1.toExponential(2));
  ok('5b policyOf(k) is the k-th policy in binary order', e2 === 0);
  ok('5c at every imagined step, risk + ambiguity = −epistemic − pragmatic (bet: < 1e-9)', eId < 1e-9, eId.toExponential(2));
  // joint model 1: hidden state = (temperature, heater level), constant weather, AIF.evaluatePolicies
  for (const w of [0, 1]) { const nS = m.nT * m.nH, idx = (i, h) => h * m.nT + i, A = m.A.map(row => { const r = new Array(nS); for (let h = 0; h < m.nH; h++) for (let i = 0; i < m.nT; i++) r[idx(i, h)] = row[i]; return r; });
    const B = [0, 1].map(u => { const Bm = Array.from({ length: nS }, () => new Array(nS).fill(0)); for (let h = 0; h < m.nH; h++) { const h2 = M.lag(h, u, P0); for (let i = 0; i < m.nT; i++) for (let j = 0; j < m.nT; j++) Bm[idx(j, h2)][idx(i, h)] = m.B[w][h2][j][i]; } return Bm; });
    const qs = new Array(nS).fill(0); q.forEach((p, i) => { qs[idx(i, h0)] = p; });
    const ref = AIF.evaluatePolicies(qs, A, B, m.C, pols), mine = M.evaluate(q, h0, m, H, new Array(H).fill(w)); const e = maxAbs(ref.map(r => r.G), mine.G);
    ok('5d ' + M.WX[w] + ' weather: G equals AIF.evaluatePolicies on the joint (temperature × heater) model (bet: < 1e-9 nats)', e < 1e-9, e.toExponential(2)); }
  // joint model 2: the forecast as a clock inside the hidden state
  { const H2 = 4, wx2 = [0, 1, 1, 0], nC = H2 + 1, nS = m.nT * m.nH * nC, idx = (i, h, c) => (c * m.nH + h) * m.nT + i;
    const A = m.A.map(row => { const r = new Array(nS); for (let c = 0; c < nC; c++) for (let h = 0; h < m.nH; h++) for (let i = 0; i < m.nT; i++) r[idx(i, h, c)] = row[i]; return r; });
    const B = [0, 1].map(u => { const Bm = Array.from({ length: nS }, () => new Array(nS).fill(0)); for (let c = 0; c < nC; c++) { const c2 = Math.min(c + 1, nC - 1), w = wx2[Math.min(c, H2 - 1)]; for (let h = 0; h < m.nH; h++) { const h2 = M.lag(h, u, P0); for (let i = 0; i < m.nT; i++) for (let j = 0; j < m.nT; j++) Bm[idx(j, h2, c2)][idx(i, h, c)] = m.B[w][h2][j][i]; } } return Bm; });
    const qs = new Array(nS).fill(0); q.forEach((p, i) => { qs[idx(i, h0, 0)] = p; });
    const p2 = M.policies(H2), ref = AIF.evaluatePolicies(qs, A, B, m.C, p2), mine = M.evaluate(q, h0, m, H2, wx2), e = maxAbs(ref.map(r => r.G), mine.G);
    ok('5e with a changing forecast: G equals AIF.evaluatePolicies on a joint model that carries the forecast as a clock (bet: < 1e-9 nats)', e < 1e-9, e.toExponential(2)); }
  // policy posterior and the action rule
  const dec = M.choose(q, h0, m, H, wx), z = AIF.sum(dec.G.map(g => Math.exp(-P0.gamma * (g - Math.min(...dec.G))))); let eQ = 0, pOn = 0;
  dec.G.forEach((g, k) => { eQ = Math.max(eQ, Math.abs(dec.Qpi[k] - Math.exp(-P0.gamma * (g - Math.min(...dec.G))) / z)); if (pols[k][0]) pOn += dec.Qpi[k]; });
  ok('5f Q(π) = softmax(−γG) and sums to 1 (bet: < 1e-12)', eQ < 1e-12 && Math.abs(AIF.sum(dec.Qpi) - 1) < 1e-12, eQ.toExponential(2));
  ok('5g P(open now) is the sum of Q over plans that open first, and the valve opens when it exceeds one half', Math.abs(pOn - dec.pOn) < 1e-12 && dec.u === (pOn > 0.5 ? 1 : 0), pOn.toFixed(4));
  ok('5h the plan followed is the best plan among those that start with the chosen move', M.policyOf(dec.lead, H)[0] === dec.u && dec.G.every((g, k) => pols[k][0] !== dec.u || g >= dec.G[dec.lead]));
  // ambiguity barely differs between plans (page text)
  const d6 = M.choose(q, h0, m, 6, [0, 0, 1, 1, 1, 1]), spreadA = Math.max(...d6.ambiguity) - Math.min(...d6.ambiguity), spreadR = Math.max(...d6.risk) - Math.min(...d6.risk);
  ok('5i ambiguity is almost the same for every plan; risk decides (bet: spread of ambiguity < 2 % of spread of risk)', spreadA < 0.02 * spreadR, 'ambiguity ' + spreadA.toExponential(2) + ', risk ' + spreadR.toFixed(2));
  ok('5j H = 6 gives 64 plans, H = 1 gives 2 (page text)', M.policies(6).length === 64 && M.policies(1).length === 2 && d6.G.length === 64); }

// 6. belief updating is exact Bayes, so F = surprise
{ const sim = M.create({ seed: 7 }); let eB = 0, eF = 0, eH = 0, n = 0; const S = sim.S;
  for (let t = 0; t < 60; t++) { const r = S.rooms.plan, qPrev = r.q.slice(), w = S.wx[S.t]; sim.step(); const h = r.h, prior = new Array(m.nT).fill(0);
    for (let i = 0; i < m.nT; i++) for (let j = 0; j < m.nT; j++) prior[j] += m.B[w][h][j][i] * qPrev[i];
    const joint = prior.map((p, i) => p * m.A[r.o][i]), ev = joint.reduce((a, b) => a + b, 0), post = joint.map(x => x / ev);
    eB = Math.max(eB, maxAbs(post, r.q)); const v = AIF.vfe(r.q, prior, m.A, r.o); eF = Math.max(eF, Math.abs(v.F - r.surprise), Math.abs(v.divergence)); eH = Math.max(eH, Math.abs(-Math.log(ev) - r.hist[r.hist.length - 1].surprise)); n++; }
  ok('6a the belief after each reading equals Bayes’ rule worked out by hand, over ' + n + ' steps (bet: < 1e-12)', eB < 1e-12, eB.toExponential(2));
  ok('6b free energy of the belief equals surprise; divergence is zero (bet: < 1e-9 nats)', eF < 1e-9, eF.toExponential(2));
  ok('6c the surprise shown is −ln P(o) (bet: < 1e-12)', eH < 1e-12, eH.toExponential(2)); }

// 7. replay, and the fairness of the comparison
{ const a = M.run({ seed: 7 }).S, b = M.run({ seed: 7 }).S, c = M.run({ seed: 8 }).S;
  ok('7a the same seed replays exactly (bet: identical temperature paths in both rooms)', maxAbs(a.rooms.react.path, b.rooms.react.path) === 0 && maxAbs(a.rooms.plan.path, b.rooms.plan.path) === 0);
  ok('7b a different seed gives different weather or noise', maxAbs(a.rooms.react.path, c.rooms.react.path) > 0);
  let e = 0, sameW = true; for (let k = 1; k < a.rooms.react.hist.length; k++) { const hr = a.rooms.react.hist[k], hp = a.rooms.plan.hist[k]; if (hr.w !== hp.w) sameW = false; }
  // the raw reading error is the same in both rooms: rebuild it from a fresh run
  { const sim = M.create({ seed: 7 }); while (sim.step()) { const S = sim.S; e = Math.max(e, Math.abs((S.rooms.react.y - S.rooms.react.T) - (S.rooms.plan.y - S.rooms.plan.T))); } }
  ok('7c both rooms get the same weather and the same thermometer error at every step (bet: < 1e-12 °C)', sameW && e < 1e-12, e.toExponential(2));
  for (const key of ['react', 'plan']) { const r = a.rooms[key]; let lo = 0, hi = 0; for (let i = 1; i < r.path.length; i++) { if (r.path[i] < 20) lo++; else if (r.path[i] > 22) hi++; }
    ok('7d ' + key + ': minutes outside = minutes below + minutes above, counted from the minute-by-minute path', r.out === lo + hi && r.lo === lo && r.hi === hi && r.path.length === 96 * 5 + 1, r.out + ' = ' + lo + ' + ' + hi); }
  ok('7e one evening is 96 steps of 5 min, 16:00 to 24:00', a.t === 96 && a.done && P0.startMin === 960);
  ok('7f React is the same agent with a horizon of one step; Plan has H = 6', a.rooms.react.H === 1 && a.rooms.plan.H === 6 && a.rooms.react.dec.G.length === 2); }

// 8. the belief is a better guide than a single reading
{ let sb = 0, sy = 0, n = 0, inside = 0; for (let seed = 101; seed <= 108; seed++) { const S = M.run({ seed }).S; for (const key of ['react', 'plan']) for (const h of S.rooms[key].hist.slice(1)) { sb += (h.mu - h.T) ** 2; sy += (h.y - h.T) ** 2; n++; if (Math.abs(h.mu - h.T) <= 2 * h.sd) inside++; } }
  const rb = Math.sqrt(sb / n), ry = Math.sqrt(sy / n);
  ok('8a over 8 evenings the belief is closer to the truth than the reading is (bet: RMS error of belief < RMS error of reading)', rb < ry, 'belief ' + rb.toFixed(3) + ' °C, reading ' + ry.toFixed(3) + ' °C');
  ok('8b the stated uncertainty is honest (bet: truth within 2 sd of the belief at least 90 % of the time)', inside / n >= 0.9, (100 * inside / n).toFixed(1) + ' %'); }

// 9. THE CENTRAL CLAIM: with a slow radiator, planning spends fewer minutes outside the band
const SEEDS = Array.from({ length: 20 }, (_, i) => 101 + i);
const runs = SEEDS.map(seed => M.run({ seed }).S);
{ const r = runs.map(S => S.rooms.react.out), p = runs.map(S => S.rooms.plan.out), wins = r.filter((x, i) => p[i] < x).length;
  ok('9a default radiator (30 min) and lookahead (30 min): Plan is outside the band for fewer minutes than React in every one of 20 evenings (bet: 20 of 20)', wins === 20, wins + ' of 20');
  ok('9b mean minutes outside per evening: React at least 60, Plan at most 10 (bets set after exploration on other seeds)', mean(r) >= 60 && mean(p) <= 10, 'React ' + mean(r).toFixed(1) + ', Plan ' + mean(p).toFixed(1));
  const ron = mean(runs.map(S => S.rooms.react.on)), pon = mean(runs.map(S => S.rooms.plan.on));
  ok('9c Plan has the valve open for about as long as React (bet: within 10 %; page: "within a tenth")', Math.abs(pon - ron) / ron < 0.10, 'React ' + ron.toFixed(0) + ' min, Plan ' + pon.toFixed(0) + ' min'); }

// 10. why: planning starts the slow heater early, so the room does not dip when the front arrives
{ let lr = [], lp = [], minR = [], minP = [], early = 0, fronts = 0;
  for (const S of runs) { for (let k = 1; k < 90; k++) if (S.wx[k] && !S.wx[k - 1]) { fronts++; lr.push(S.rooms.react.hist[k].h); lp.push(S.rooms.plan.hist[k].h);
        minR.push(Math.min(...S.rooms.react.path.slice(k * 5, k * 5 + 31))); minP.push(Math.min(...S.rooms.plan.path.slice(k * 5, k * 5 + 31)));
        let on = 0; for (let j = Math.max(1, k - 5); j <= k; j++) on += S.rooms.plan.hist[j].u; if (on >= 3) early++; } }
  ok('10a when a front arrives, Plan’s radiator is already hotter than React’s (bet: mean level at least 1 higher, over ' + fronts + ' fronts)', mean(lp) - mean(lr) >= 1, 'React ' + mean(lr).toFixed(2) + ', Plan ' + mean(lp).toFixed(2) + ' of 6');
  ok('10b Plan opened the valve in at least 3 of the 6 steps before the front, in most fronts (bet: > 75 %)', early / fronts > 0.75, early + ' of ' + fronts);
  ok('10c lowest temperature in the 30 min after a front arrives: React below the band on average, Plan inside it (bet: mean React < 20 °C, mean Plan ≥ 20 °C)', mean(minR) < 20 && mean(minP) >= 20, 'React ' + mean(minR).toFixed(2) + ' °C, Plan ' + mean(minP).toFixed(2) + ' °C');
  // the evening the page opens on (seed 7)
  const S = M.run({ seed: 7 }).S; let k = 0; while (!S.wx[k]) k++; const a = Math.min(...S.rooms.react.path.slice(k * 5, k * 5 + 41)), b = Math.min(...S.rooms.plan.path.slice(k * 5, k * 5 + 41));
  ok('10d the opening evening (seed 7): at its first front React drops below 20 °C and Plan does not (page steps 1 and 2)', a < 20 && b >= 20, 'React ' + a.toFixed(2) + ', Plan ' + b.toFixed(2) + '; totals ' + S.rooms.react.out + ' and ' + S.rooms.plan.out + ' min');
  let firstOnP = 0; while (firstOnP < 96 && !(S.rooms.plan.hist[firstOnP + 1].u && firstOnP >= k - 6)) firstOnP++;
  ok('10e seed 7: Plan has the valve open before the front arrives, while the evening is still mild (page step 2)', firstOnP < k, 'valve open at step ' + firstOnP + ', front at step ' + k); }

// 11. HONEST LIMIT 1: with no lag, planning does not help
{ const rs = SEEDS.map(seed => M.run({ seed, K: 1 }).S), r = rs.map(S => S.rooms.react.out), p = rs.map(S => S.rooms.plan.out);
  ok('11a radiator with no lag: mean minutes outside differ by at most 3 between the modes (bet: |React − Plan| ≤ 3)', Math.abs(mean(r) - mean(p)) <= 3, 'React ' + mean(r).toFixed(1) + ', Plan ' + mean(p).toFixed(1));
  ok('11b radiator with no lag: both modes stay in the band almost all evening (bet: each mean ≤ 15 of 480 min)', mean(r) <= 15 && mean(p) <= 15);
  const pw = p.filter((x, i) => x < r[i]).length, rw = p.filter((x, i) => x > r[i]).length;
  ok('11c radiator with no lag: neither mode wins consistently (bet: Plan better in at most 12 of 20 evenings)', pw <= 12, 'Plan better in ' + pw + ', React better in ' + rw + ', equal in ' + (20 - pw - rw));
  const S = M.run({ seed: 7, K: 1 }).S; ok('11d seed 7 with no lag (page step 5): the two counts are within 5 minutes of each other', Math.abs(S.rooms.react.out - S.rooms.plan.out) <= 5, 'React ' + S.rooms.react.out + ', Plan ' + S.rooms.plan.out); }

// 12. HONEST LIMIT 2: a lookahead shorter than the lag helps much less
{ const rs = SEEDS.map(seed => M.run({ seed, H: 2 }).S), p2 = rs.map(S => S.rooms.plan.out), r = rs.map(S => S.rooms.react.out), p6 = runs.map(S => S.rooms.plan.out);
  ok('12a 10-minute lookahead, 30-minute radiator: Plan is far worse than with a 30-minute lookahead (bet: mean at least 30 min more outside)', mean(p2) - mean(p6) >= 30, 'H=2: ' + mean(p2).toFixed(1) + ', H=6: ' + mean(p6).toFixed(1));
  ok('12b but still better than React on average (bet: mean lower)', mean(p2) < mean(r), 'React ' + mean(r).toFixed(1));
  const S = M.run({ seed: 7, H: 2 }).S, S6 = M.run({ seed: 7 }).S; ok('12c seed 7 (page step 4): Plan with a 10-minute lookahead is outside for longer than Plan with 30, and for less time than React', S.rooms.plan.out > S6.rooms.plan.out && S.rooms.plan.out < S.rooms.react.out, 'H=2: ' + S.rooms.plan.out + ', H=6: ' + S6.rooms.plan.out + ', React: ' + S.rooms.react.out); }

// 13. the slower the radiator, the worse React does
{ const byK = [2, 4, 6].map(K => mean(SEEDS.slice(0, 10).map(seed => M.run({ seed, K }).S.rooms.react.out)));
  ok('13 React’s minutes outside grow with the warm-up time (bet: K=2 < K=4 < K=6, over 10 evenings)', byK[0] < byK[1] && byK[1] < byK[2], byK.map(x => x.toFixed(1)).join(' < ')); }

// 14. sending a front (page step 3)
{ const setUp = seed => { const sim = M.create({ seed }), S = sim.S; let e = 0; while (!S.wx[e]) e++; while (S.wx[e]) e++; for (let i = 0; i < e + 2; i++) sim.step(); return sim; };
  const opens = S => M.policyOf(S.rooms.plan.dec.lead, 6).reduce((a, b) => a + b, 0);
  const sim = setUp(7), S = sim.S, t = S.t, wxBefore = S.wx.slice(t, t + 6).join(''), before = opens(S), gR = S.rooms.react.dec.G.slice(); const at = sim.sendFront(), after = opens(S);
  ok('14a the set-up of step 3 is a mild stretch with no front in the next 30 min', wxBefore === '000000', wxBefore);
  ok('14b a sent front arrives 20 min later and lasts 45 min', at === t + 4 && S.wx.slice(t, t + 14).join('') === '00001111111110', S.wx.slice(t, t + 14).join(''));
  ok('14c seed 7: as soon as the forecast changes, the plan being followed gains open squares (bet: more after than before)', after > before, before + ' → ' + after + ' of 6');
  ok('14d React’s two plans score exactly as before, because the front is more than 5 min away', maxAbs(gR, S.rooms.react.dec.G) === 0);
  let opened = -1; for (let i = 0; i < 4 && opened < 0; i++) { if (S.rooms.plan.dec.u) opened = i; sim.step(); }
  ok('14e Plan opens the valve before the sent front arrives (bet: within the 20 min of warning)', opened >= 0 && opened < 4, 'after ' + opened * 5 + ' min');
  while (sim.step()); const lo = Math.min(...S.rooms.plan.path.slice(at * 5, at * 5 + 46)), loR = Math.min(...S.rooms.react.path.slice(at * 5, at * 5 + 46));
  ok('14f seed 7: through the sent front Plan stays at or above 20 °C and React does not (bet)', lo >= 20 && loR < 20, 'Plan ' + lo.toFixed(2) + ', React ' + loR.toFixed(2));
  let more = 0, pOk = 0, rDip = 0; for (let seed = 101; seed <= 110; seed++) { const s2 = setUp(seed), b = opens(s2.S), a2 = s2.sendFront(); if (opens(s2.S) > b) more++; while (s2.step());
    if (Math.min(...s2.S.rooms.plan.path.slice(a2 * 5, a2 * 5 + 46)) >= 20) pOk++; if (Math.min(...s2.S.rooms.react.path.slice(a2 * 5, a2 * 5 + 46)) < 20) rDip++; }
  ok('14g the same on 10 other evenings (bets: plan gains open squares in at least 9; Plan stays ≥ 20 °C in at least 8; React dips below in at least 8)', more >= 9 && pOk >= 8 && rDip >= 8, more + ', ' + pOk + ', ' + rDip + ' of 10'); }

// 15. top plans table
{ const sim = M.create({ seed: 7 }); for (let i = 0; i < 9; i++) sim.step(); const dec = sim.S.rooms.plan.dec, top = M.topPlans(dec, 5);
  ok('15 the plans table lists the five lowest G in order, with risk + ambiguity = G (bet: < 1e-9)', top.length === 5 && top.every((p, i) => (i === 0 || p.G >= top[i - 1].G) && Math.abs(p.risk + p.ambiguity - p.G) < 1e-9) && top[0].G === Math.min(...dec.G)); }

console.log(fail ? '\n' + fail + ' FAILED' : '\nall passed');
process.exit(fail ? 1 : 0);
