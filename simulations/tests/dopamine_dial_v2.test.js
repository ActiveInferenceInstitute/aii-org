/* Model tests for simulations/dopamine_dial_v2.html.
   Run: node simulations/tests/dopamine_dial_v2.test.js > simulations/tests/dopamine_dial_v2.output.txt
   Each bet (the threshold for pass or fail) is written in the check itself.
   Honesty note: the preference settings (ln C: water +1, dry −2) and the initial lamp counts (2 per cell) were chosen
   during exploratory runs, before this file was written; the thresholds below were then fixed and not changed after
   the first run of this file unless a comment marked CHANGED says so. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'dopamine_dial_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: null }; new Function('module', src)(mod); const M = mod.exports, A = M.AIF;
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { (ok ? pass++ : fail++); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const f = (x, d = 3) => (+x).toFixed(d), near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const world = { validity: 0.95, pWater: 0.98, mapping: 0 };

console.log('── structure ──');
check('model block has no DOM access', !/document\.|getElementById|querySelector/.test(src));
check('no forbidden framework terms anywhere in the page', !/\bCRR\b|rupture|regenerat|serotonin ratio|5-HT/i.test(html.replace(/dopamine-to-serotonin ratio/, '')));
{ const ag = M.makeAgent(); let ok = true;
  for (let s = 0; s < 8; s++) ok = ok && near(A.sum(A.col(ag.A, s)), 1, 1e-12);
  for (const B of ag.B) for (let s = 0; s < 8; s++) ok = ok && near(A.sum(A.col(B, s)), 1, 1e-12);
  check('columns of A and of every B sum to 1', ok); check('C sums to 1', near(A.sum(ag.C), 1, 1e-12));
  check('ln C(water) − ln C(nothing) = 1 and ln C(dry) − ln C(nothing) = −2', near(Math.log(ag.C[3] / ag.C[0]), 1, 1e-12) && near(Math.log(ag.C[4] / ag.C[0]), -2, 1e-12)); }

console.log('── identities (library used on this model) ──');
{ const ag = M.trainedAgent(0.9, 30), rnd = A.rng(5); let e1 = 0, e2 = 0, e3 = 0;
  for (let i = 0; i < 200; i++) {
    const qs = A.normalise(Array.from({ length: 8 }, () => rnd() + 1e-3)), e = A.efe(qs, ag.A, ag.C);
    e1 = Math.max(e1, Math.abs(e.risk + e.ambiguity - (-e.epistemic - e.pragmatic)));
    const o = Math.floor(rnd() * 7), q = A.normalise(Array.from({ length: 8 }, () => rnd() + 1e-3)), v = A.vfe(q, qs, ag.A, o);
    e2 = Math.max(e2, Math.abs(v.complexity - v.accuracy - (v.divergence + v.surprise)));
    const b = A.bayes(qs, ag.A, o); e3 = Math.max(e3, Math.abs(A.vfe(b.posterior, qs, ag.A, o).F - b.surprise));
  }
  check('risk + ambiguity = −epistemic − pragmatic (bet: error < 1e-9)', e1 < 1e-9, e1.toExponential(1));
  check('complexity − accuracy = divergence + surprise (bet: error < 1e-9)', e2 < 1e-9, e2.toExponential(1));
  check('F equals surprise at the exact posterior (bet: error < 1e-9)', e3 < 1e-9, e3.toExponential(1)); }

console.log('── Gibbs form for ζ and ω ──');
{ const Abar = A.normaliseCols(M.trainedAgent(0.9, 30).a); let e = 0, zerosKept = true, flat = 0;
  const g1 = M.gibbs(Abar, 1), g0 = M.gibbs(Abar, 1e-9), g3 = M.gibbs(Abar, 3);
  Abar.forEach((row, o) => row.forEach((x, s) => { e = Math.max(e, Math.abs(g1[o][s] - x)); if (x === 0 && (g0[o][s] !== 0 || g3[o][s] !== 0)) zerosKept = false; }));
  for (let s = 0; s < 8; s++) { const col = A.col(g0, s).filter(x => x > 0); col.forEach(x => { flat = Math.max(flat, Math.abs(x - 1 / col.length)); }); }
  check('precision 1 leaves the matrix unchanged (bet: error < 1e-12)', e < 1e-12, e.toExponential(1));
  check('zeros stay zero at any precision', zerosKept);
  check('precision → 0 gives a uniform distribution over the possible outcomes (bet: error < 1e-6)', flat < 1e-6, flat.toExponential(1));
  /* independent calculation: softmax of ζ·ln p for one column */
  const p = [0.9, 0.1], z = 0.25, want = A.softmax(p.map(x => z * Math.log(x))), got = M.gibbs([[0.9], [0.1]], z);
  check('σ(ζ ln A) equals power-and-renormalise (bet: error < 1e-12)', near(got[0][0], want[0], 1e-12) && near(got[1][0], want[1], 1e-12)); }

console.log('── F(π) and smoothing against brute force ──');
{ const ag = M.trainedAgent(0.9, 12, { omega: 0.5 }); const obs = [0, 1, 4], pol = [1, 2];
  /* brute force: sum over all 8³ state paths */
  let Z = 0; const marg = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) {
    const pr = ag.D[a] * ag.A[obs[0]][a] * ag.B[pol[0]][b][a] * ag.A[obs[1]][b] * ag.B[pol[1]][c][b] * ag.A[obs[2]][c];
    Z += pr; marg[0][a] += pr; marg[1][b] += pr; marg[2][c] += pr;
  }
  const st = M.assess(ag, obs); check('F(π) = −ln P(o₁..o₃ | π) by brute-force path sum (bet: error < 1e-9)', near(st.F[0], -Math.log(Z), 1e-9), `${f(st.F[0], 6)} vs ${f(-Math.log(Z), 6)}`);
  const sm = M.smooth(ag, obs, pol); let e = 0; sm.forEach((q, t) => q.forEach((x, s) => { e = Math.max(e, Math.abs(x - marg[t][s] / Z)); }));
  check('smoothed beliefs equal brute-force marginals (bet: error < 1e-9)', e < 1e-9, e.toExponential(1)); }

console.log('── precision ──');
{ let worst = 0, start = 0, split = 0;
  for (const b0 of [4, 1, 0.25, 0.125]) for (const v of [0.5, 0.8, 0.99]) for (const z of [0.25, 1, 4]) for (const om of [false, true]) {
    const ag = M.trainedAgent(v, 30, { beta0: b0, zeta: z }), p = M.probe(ag, world, { omit: om });
    p.steps.forEach((s, k) => { worst = Math.max(worst, Math.abs(s.beta - (b0 + s.EG - s.EG0)));
      if (k === 0) start = Math.max(start, Math.abs(s.gamma - 1 / b0));
      if (k === 1) { /* own derivation: with S the policies consistent with the moves made, β − β₀ = (1 − π₀(S))·(E_π₀[G|S] − E_π₀[G|not S]) */
        const pS = s.pi0[0] + s.pi0[1], gS = (s.pi0[0] * s.G[0] + s.pi0[1] * s.G[1]) / pS, gN = (s.pi0[2] * s.G[2] + s.pi0[3] * s.G[3]) / (1 - pS);
        split = Math.max(split, Math.abs(s.beta - b0 - (1 - pS) * (gS - gN))); } });
  }
  check('β = β₀ + (π − π₀)·G holds at the returned fixed point (bet: residual < 1e-6)', worst < 1e-6, worst.toExponential(1));
  check('in the start box γ = 1/β₀ exactly (bet: error < 1e-9)', start < 1e-9, start.toExponential(1));
  check('β − β₀ = (1 − π₀(S))·(E[G|S] − E[G|not S]) at the lamp (bet: error < 1e-5)', split < 1e-5, split.toExponential(1)); }

console.log('── the four bets (dial at 1, ζ = ω = 1) ──');
const b = M.bets();
check('BET 1 informative lamp gives a burst: Δγ(lamp) > 0.2 after learning', b.trained.lamp > 0.2, f(b.trained.lamp));
check('BET 2a naive mouse: |Δγ(lamp)| < 0.05 and Δγ(water) > 0.15', Math.abs(b.naive.lamp) < 0.05 && b.naive.water > 0.15, `lamp ${f(b.naive.lamp)}, water ${f(b.naive.water)}`);
check('BET 2b after learning the lamp response is larger by > 0.2 and the water response smaller by > 0.2', b.trained.lamp - b.naive.lamp > 0.2 && b.naive.water - b.trained.water > 0.2, `lamp ${f(b.trained.lamp)}, water ${f(b.trained.water)}`);
{ /* the same transfer in free-running, seeded learning: 60 mice, 80 trials */
  const N = 60, T = 80, cue = [[], []], wat = [[], []];
  for (let m = 0; m < N; m++) { const ag = M.makeAgent(), rnd = A.rng(1000 + m);
    for (let i = 0; i < T; i++) { const r = M.runTrial(ag, world, rnd); const w = i < 8 ? 0 : i >= 60 ? 1 : -1; if (w >= 0 && r.cueFirst) { cue[w].push(r.dgamma[1]); if (r.water) wat[w].push(r.dgamma[2]); } } }
  const mean = v => A.sum(v) / v.length, c0 = mean(cue[0]), c1 = mean(cue[1]), w0 = mean(wat[0]), w1 = mean(wat[1]);
  check('BET 2c in simulated learning, trials 61–80 against trials 1–8: lamp response up by > 0.2, water response down by > 0.2', c1 - c0 > 0.2 && w0 - w1 > 0.2, `lamp ${f(c0)} → ${f(c1)}, water ${f(w0)} → ${f(w1)}`); }
check('BET 3 withheld water gives a dip: Δγ < −0.5 and at least 0.3 below the rewarded case', b.omitted < -0.5 && b.omitted < b.trained.water - 0.3, f(b.omitted));
check('BET 4 a more reliable lamp gives a strictly larger burst over reliabilities 0.5 … 0.99', b.bet4, b.info.map(x => f(x, 2)).join(' '));
check('page statement: after learning, expected water gives a small dip (−0.3 < Δγ < 0)', b.trained.water < 0 && b.trained.water > -0.3, f(b.trained.water));
{ const hi = M.bets({ beta0: 0.25 });
  check('page statement (a reported failure of bet 4): with the dial at 4 the burst is NOT monotonic in reliability', hi.bet4 === false, hi.info.map(x => f(x, 2)).join(' '));
  check('page statement: a lamp known to be uninformative lowers precision slightly (Δγ < 0 at reliability 0.5)', b.info[0] < 0, f(b.info[0])); }

console.log('── behaviour across the dial (24 seeded mice, 40 trials then 20 reversed) ──');
{ const ex = g => M.experiment({ agent: { beta0: 1 / g }, nMice: 24, nTrain: 40, settle: 20, nRev: 20, seed: 3 });
  const lo = ex(0.25), mid = ex(1), hi = ex(8);
  console.log(`   γ₀=0.25: H ${f(lo.entropy2)} lamp ${f(lo.pCue)} water ${f(lo.reward)} learnt ${f(lo.learned)} errors ${f(lo.persev, 1)} water-after ${f(lo.revReward)}`);
  console.log(`   γ₀=1   : H ${f(mid.entropy2)} lamp ${f(mid.pCue)} water ${f(mid.reward)} learnt ${f(mid.learned)} errors ${f(mid.persev, 1)} water-after ${f(mid.revReward)}`);
  console.log(`   γ₀=8   : H ${f(hi.entropy2)} lamp ${f(hi.pCue)} water ${f(hi.reward)} learnt ${f(hi.learned)} errors ${f(hi.persev, 1)} water-after ${f(hi.revReward)}`);
  check('choice of port is near a coin toss at γ₀ = 0.25 (entropy > 0.6 nats) and near deterministic at γ₀ = 8 (< 0.05)', lo.entropy2 > 0.6 && hi.entropy2 < 0.05);
  check('entropy falls monotonically 0.25 → 1 → 8', lo.entropy2 > mid.entropy2 && mid.entropy2 > hi.entropy2);
  check('the lamp is consulted more often at γ₀ = 8 than at 0.25 (bet: by > 0.05)', hi.pCue - lo.pCue > 0.05, `${f(lo.pCue)} → ${f(hi.pCue)}`);
  check('more water at γ₀ = 8 than at 0.25 (bet: by > 0.15)', hi.reward - lo.reward > 0.15, `${f(lo.reward)} → ${f(hi.reward)}`);
  check('learning is spared: learnt lamp meaning differs by < 0.05 between γ₀ = 0.25 and 8', Math.abs(hi.learned - lo.learned) < 0.05, `${f(lo.learned)} vs ${f(hi.learned)}`);
  check('reversal: more errors at γ₀ = 8 than at 0.25 (bet: by > 2 of 20)', hi.persev - lo.persev > 2, `${f(lo.persev, 1)} → ${f(hi.persev, 1)}`);
  check('reversal: less water at γ₀ = 8 than at 0.25 (bet: by > 0.08)', lo.revReward - hi.revReward > 0.08, `${f(lo.revReward)} → ${f(hi.revReward)}`);
  check('a naive mouse consults the lamp about half the time (0.4 < P < 0.6 on its first trial)', (() => { const p = M.assess(M.makeAgent(), [0]).pu[1]; return p > 0.4 && p < 0.6; })(), f(M.assess(M.makeAgent(), [0]).pu[1])); }

console.log('── ζ and ω ──');
{ const ex = o => M.experiment({ agent: o, nMice: 24, nTrain: 40, settle: 20, nRev: 20, seed: 3 });
  const base = ex({}), z = ex({ zeta: 0.25 }), w = ex({ omega: 0.25 });
  console.log(`   base : at lamp ${f(base.confAtLamp)} carried ${f(base.confCarried)} burst ${f(base.burst)} water ${f(base.reward)}`);
  console.log(`   ζ=.25: at lamp ${f(z.confAtLamp)} carried ${f(z.confCarried)} burst ${f(z.burst)} water ${f(z.reward)}`);
  console.log(`   ω=.25: at lamp ${f(w.confAtLamp)} carried ${f(w.confCarried)} burst ${f(w.burst)} water ${f(w.reward)}`);
  check('low ζ lowers confidence at the lamp itself (bet: by > 0.1)', base.confAtLamp - z.confAtLamp > 0.1);
  check('low ζ: what confidence there is survives the walk (bet: loss < 0.02)', z.confAtLamp - z.confCarried < 0.02, f(z.confAtLamp - z.confCarried));
  check('low ω: confidence is lost between lamp and port (bet: loss > 0.05, and more than 3× the loss at ω = 1)', w.confAtLamp - w.confCarried > 0.05 && w.confAtLamp - w.confCarried > 3 * (base.confAtLamp - base.confCarried), f(w.confAtLamp - w.confCarried));
  check('both cost water (bet: each at least 0.05 below baseline)', base.reward - z.reward > 0.05 && base.reward - w.reward > 0.05); }

console.log('── the read-out ──');
{ const d = [0, 0.4, 0.3], R = M.READ; let n = 0; const K = 400;
  for (let i = 0; i < K; i++) n += M.spikes(d, A.rng(i + 1)).length;
  /* independent calculation: integral of the rate (no floor is hit for positive Δγ) */
  const want = R.BASE * (R.T1 - R.T0) + R.GAIN * (0.4 * (1 - Math.exp(-2 / R.TAU_S)) + 0.3 * (1 - Math.exp(-1 / R.TAU_S)));
  const se = Math.sqrt(want / K);
  check('mean spike count equals the integral of the rate (bet: within 4 standard errors)', Math.abs(n / K - want) < 4 * se, `${f(n / K)} vs ${f(want)} ± ${f(se)}`);
  check('rate never negative; a deep dip silences the cell', M.rateAt(2.01, [0, 0, -1]) === 0 && M.rateAt(1.5, [0, 0, -1]) === R.BASE);
  check('finite-difference of γ(t) matches the dγ/dt used for the rate (bet: error < 1e-3 relative)', (() => { const g = t => 0.4 * (1 - Math.exp(-(t - 1) / R.TAU_S)), h = 1e-6, num = (g(1.05 + h) - g(1.05 - h)) / (2 * h); return Math.abs((M.rateAt(1.05, d) - R.BASE) / R.GAIN - num) / num < 1e-3; })()); }

console.log('── determinism ──');
{ const run = () => { const ag = M.makeAgent(), rnd = A.rng(42), out = []; for (let i = 0; i < 30; i++) { const r = M.runTrial(ag, world, rnd); out.push(r.obs.join('') + r.gamma.map(x => x.toFixed(9)).join()); } return out.join('|'); };
  check('same seed, same thirty trials', run() === run());
  const ag = M.makeAgent(), rnd = A.rng(9); let ok = true; for (let i = 0; i < 200; i++) { const r = M.runTrial(ag, world, rnd, { omitAfterLamp: true }); if (r.cueFirst && r.water) ok = false; }
  check('withheld water is never delivered after the lamp', ok); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
