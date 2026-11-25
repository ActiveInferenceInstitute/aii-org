// Model checks for simulations/t_maze_fep_v2.html.  Run: node simulations/tests/t_maze_fep_v2.test.js
// Each bet (the pass/fail threshold) is written in the test name. Bets marked [set after a first look] were fixed
// after an exploratory run of the model; all others were written before the test was first run.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 't_maze_fep_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const M = new Function('module', src + '; return MODEL;')({});
const A_ = M.AIF; let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) fail++; };
const note = (name, detail) => console.log('NOTE ' + name + '  ' + detail);
const D0 = M.DEFAULTS, f = x => (x == null ? 'null' : x.toFixed(4));
const argmax = v => v.indexOf(Math.max(...v));

// 1. The generative model matches the textbook specification (ch. 7, figs 7.4–7.6, eqs 7.6–7.7)
{ const m = M.build(D0); let colA = 0, colB = 0;
  for (let s = 0; s < 8; s++) colA = Math.max(colA, Math.abs(A_.sum(A_.col(m.A, s)) - 1));
  for (const B of m.B) for (let s = 0; s < 8; s++) colB = Math.max(colB, Math.abs(A_.sum(A_.col(B, s)) - 1));
  ok('columns of A and of every B sum to 1 (bet: < 1e-12)', colA < 1e-12 && colB < 1e-12);
  ok('reward 0.98 in the matching arm, 0.02 in the other (bet: exact)', m.A[1][2] === 0.98 && m.A[2][2] === 1 - 0.98 && m.A[3][5] === 0.98 && m.A[1][3] === 1 - 0.98);
  ok('C sums to 1; reward is e^6 times as preferred as a neutral outcome, shock e^-6, start e^-1 (bet: < 1e-9)',
    Math.abs(A_.sum(m.C) - 1) < 1e-12 && Math.abs(Math.log(m.C[1] / m.C[5]) - 6) < 1e-9 && Math.abs(Math.log(m.C[2] / m.C[5]) + 6) < 1e-9 && Math.abs(Math.log(m.C[0] / m.C[5]) + 1) < 1e-9);
  let absorbing = true; for (let u = 0; u < 4; u++) for (const loc of [1, 2]) for (let c = 0; c < 2; c++) if (m.B[u][loc * 2 + c][loc * 2 + c] !== 1) absorbing = false;
  let ctxFixed = true; for (let u = 0; u < 4; u++) for (let s = 0; s < 8; s++) for (let s2 = 0; s2 < 8; s2++) if (m.B[u][s2][s] > 0 && (s2 % 2) !== (s % 2)) ctxFixed = false;
  ok('arms are absorbing and context never changes (bet: exact)', absorbing && ctxFixed);
  ok('ten distinct two-move policies, four one-move policies (bet: exact)', m.policies.length === 10 && M.build({ ...D0, horizon: 1 }).policies.length === 4);
  ok('D: start at the centre, flat over context (bet: exact)', m.D[0] === 0.5 && m.D[1] === 0.5 && A_.sum(m.D) === 1); }

// 2. Identities, on every policy step met in 300 seeded trials with random settings
{ const r = A_.rng(11); let e1 = 0, e2 = 0, e3 = 0, e4 = 0, e5 = 0, e6 = 0, e7 = 0, n = 0;
  for (let k = 0; k < 300; k++) {
    const P = { a: 0.5 + 0.5 * r(), v: 0.5 + 0.5 * r(), c: 8 * r(), pL: 0.05 + 0.9 * r(), beta0: 0.25 + 4 * r(), horizon: r() < 0.5 ? 1 : 2, mode: ['full', 'noEpi', 'noPref'][Math.floor(r() * 3)], alpha: r() < 0.5 ? 512 : 1 };
    const T = M.newTrial(P, k + 1); let guard = 0;
    for (;;) { const pl = T.plan;
      for (const row of pl.rows) { n++;
        e1 = Math.max(e1, Math.abs(row.risk + row.ambiguity - (-row.epistemic - row.pragmatic)));
        for (const st of row.steps) { let ig = 0; for (let o = 0; o < 7; o++) { const b = A_.bayes(st.qs, T.m.A, o); if (b.evidence > 0) ig += b.evidence * A_.kl(b.posterior, st.qs); } e2 = Math.max(e2, Math.abs(ig - st.epistemic)); }
        const want = P.mode === 'noEpi' ? -row.pragmatic : row.risk + row.ambiguity; e3 = Math.max(e3, Math.abs(row.G - want)); }
      const direct = A_.softmax(pl.rows.map(x => -pl.gamma * x.G - x.F)); e4 = Math.max(e4, ...direct.map((x, i) => Math.abs(x - pl.Q[i])), Math.abs(A_.sum(pl.Q) - 1));
      e5 = Math.max(e5, Math.abs(pl.beta - (P.beta0 + pl.dotTerm)));
      const fl = A_.filter(T.m.D, T.m.A, T.m.B, T.obs, T.actions); e6 = Math.max(e6, ...fl[fl.length - 1].posterior.map((x, i) => Math.abs(x - T.post[i])));
      const last = T.beliefs[T.beliefs.length - 1], prior = last.prior, vf = A_.vfe(T.post, prior, T.m.A, T.obs[T.obs.length - 1]);
      e7 = Math.max(e7, Math.abs(vf.F - last.surprise), Math.abs(vf.F - (vf.divergence + vf.surprise)), Math.abs(vf.complexity - vf.accuracy - vf.F));
      if (T.phase === 'done' || guard++ > 5) break; T.act(); T.arrive(); } }
  ok('risk + ambiguity = −epistemic − pragmatic for every policy (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2) + ' over ' + n + ' policy evaluations');
  ok('epistemic value = expected KL[Q(s|o)||Q(s)] by brute force (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
  ok('the G used for selection is the labelled one: full G, or −pragmatic when the epistemic term is removed (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2));
  ok('Q(π) = σ(ln E − γG − F) recomputed directly, and sums to 1 (bet: < 1e-10)', e4 < 1e-10, e4.toExponential(2));
  ok('γ fixed point: β = β0 + (π − π0)·G at every decision (bet: < 1e-6)', e5 < 1e-6, e5.toExponential(2));
  ok('beliefs equal exact forward filtering (bet: < 1e-12)', e6 < 1e-12, e6.toExponential(2));
  ok('at each update F = complexity − accuracy = divergence + surprise = surprise (bet: < 1e-10)', e7 < 1e-10, e7.toExponential(2)); }

// 3. The four behaviours of aif_core.test.js, on this page's model
{ const fm = M.firstMove({}); const bestPol = fm.plan.rows[argmax(fm.plan.Q)].policy;
  ok('flat prior, two-move policies: most probable policy begins at the cue, and so does the most probable move (bet: both = cue)', bestPol[0] === 3 && fm.best === 3, 'best policy ' + bestPol + ', Q(u) ' + fm.Qu.map(f).join(' '));
  ok('flat prior, one-move policies: most probable move is the cue (bet: = cue)', M.firstMove({ horizon: 1 }).best === 3);
  const cueRow = fm.plan.rows.find(r => r.policy[0] === 3 && r.policy[1] === 1);
  ok('the cue step carries ln 2 nats of epistemic value (bet: |Δ| < 1e-9)', Math.abs(cueRow.steps[0].epistemic - Math.LN2) < 1e-9, f(cueRow.steps[0].epistemic));
  let good = 0, tot = 0; for (let s = 1; s <= 200; s++) { const T = M.newTrial({}, s); T.act(); const ev = T.arrive(); if (ev.o === 5 || ev.o === 6) { tot++; const u = T.act(); if (u === (ev.o === 5 ? 1 : 2)) good++; } }
  ok('after the cue, the rat enters the arm the cue points to (bet: 200 of 200 trials)', tot === 200 && good === 200, good + '/' + tot);
  ok('confident prior 0.999: the rat skips the cue and goes left (bet: first move = left)', M.firstMove({ pL: 0.999 }).best === 1);
  ok('page claim: at prior 0.95 the rat goes straight to the left arm (bet: first move = left)', M.firstMove({ pL: 0.95 }).best === 1); }

// 4. Epistemic value of the cue is the mutual information between cue outcome and context
{ let e1 = 0, e2 = 0, e3 = 0, e4 = 0;
  for (let p = 0.02; p < 1; p += 0.07) for (let v = 0.5; v <= 1.0001; v += 0.05) { const vv = Math.min(1, v);
    // brute force from the joint distribution P(o, ctx)
    const joint = [[p * vv, (1 - p) * (1 - vv)], [p * (1 - vv), (1 - p) * vv]]; let mi = 0;
    for (let o = 0; o < 2; o++) for (let c = 0; c < 2; c++) { const po = joint[o][0] + joint[o][1], pc = c === 0 ? p : 1 - p; if (joint[o][c] > 0) mi += joint[o][c] * Math.log(joint[o][c] / (po * pc)); }
    const info = M.information({ v: vv, pL: p }, [p, 1 - p, 0, 0, 0, 0, 0, 0]);
    e1 = Math.max(e1, Math.abs(info.cue - mi)); e2 = Math.max(e2, Math.abs(M.cueInformation(p, vv) - mi));
    if (vv === 1) e3 = Math.max(e3, Math.abs(info.cue - M.H2(p)));
    const ia = M.information({ a: vv, pL: p }, [p, 1 - p, 0, 0, 0, 0, 0, 0]); e4 = Math.max(e4, Math.abs(ia.left - M.cueInformation(p, vv)), Math.abs(ia.right - M.cueInformation(p, vv))); }
  ok('epistemic value at the cue = mutual information by brute force, any prior and validity (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2));
  ok('closed form H2(pv+(1−p)(1−v)) − H2(v) = brute force (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
  ok('perfectly valid cue: epistemic value = H[D] (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2));
  ok('an arm is informative in the same way with a in place of v (bet: < 1e-10)', e4 < 1e-10, e4.toExponential(2));
  const i0 = M.information({}, M.build(D0).D);
  ok('page claim: at the opening settings the cue offers 0.693 nats and an arm 0.595 (bet: both to 3 decimals)', i0.cue.toFixed(3) === '0.693' && i0.left.toFixed(3) === '0.595', f(i0.cue) + ' ' + f(i0.left));
  // realised gain: equal to expected for a perfect cue; equal on average for an imperfect one
  const T = M.newTrial({}, 5); T.act(); const ev = T.arrive();
  ok('perfect cue: information actually gained = expected = ln 2 (bet: < 1e-9)', Math.abs(ev.gain - Math.LN2) < 1e-9 && Math.abs(ev.expected - Math.LN2) < 1e-9);
  let sum = 0, exp = 0, n = 0; for (let s = 1; s <= 4000; s++) { const T2 = M.newTrial({ v: 0.8, horizon: 2 }, s); T2.act(); const e = T2.arrive(); if (e.loc === 3) { sum += e.gain; exp = e.expected; n++; } }
  ok('imperfect cue (v = 0.8): mean information gained over 4,000 trials = expected (bet: within 0.01 nats)', n === 4000 && Math.abs(sum / n - exp) < 0.01, f(sum / n) + ' vs ' + f(exp)); }

// 5. Removing terms. NOTE: the assignment expected that with the epistemic term removed and a flat prior the agent
//    "goes straight to an arm and is shocked about half the time". In the canonical model that is not what the
//    mathematics gives: expected utility is exactly indifferent between the cue and an arm. The bets below state
//    what is true of the model, and the page's words follow them.
{ const N = 2000;
  const p1 = M.firstMove({ mode: 'noEpi', horizon: 1 }).plan.rows.map(r => r.G);
  ok('no epistemic value, flat prior, one-move policies: cue, left and right have exactly the same G (bet: spread < 1e-12)', Math.max(p1[1], p1[2], p1[3]) - Math.min(p1[1], p1[2], p1[3]) < 1e-12, p1.map(f).join(' '));
  const b1 = M.runBatch({ mode: 'noEpi', horizon: 1 }, N, 1), expShock = (2 / 3) * 0.5 + (1 / 3) * 0.02;
  ok('… so over 2,000 trials it enters an arm first on two trials in three (bet: 0.667 ± 0.04)', Math.abs(b1.armFirst / N - 2 / 3) < 0.04, f(b1.armFirst / N));
  ok('… and is shocked on (2/3)(1/2) + (1/3)(1 − a) = 0.340 of them (bet: ± 0.04)', Math.abs(b1.shock / N - expShock) < 0.04, f(b1.shock / N));
  note('assignment bet "straight to an arm, shocked about half the time"', 'does not hold: arm first ' + f(b1.armFirst / N) + ', shocked ' + f(b1.shock / N));
  const fm2 = M.firstMove({ mode: 'noEpi' }), live = fm2.plan.rows.filter(r => !r.policy.includes(0)).map(r => r.G);
  ok('no epistemic value, two-move policies: all five policies that avoid the centre have the same G (bet: spread < 1e-12; the first run of this test said "six", a miscount in the test: (cue, centre) visits the centre)', live.length === 5 && Math.max(...live) - Math.min(...live) < 1e-12, live.map(f).join(' '));
  ok('… and the cue is still the most probable first move, by the count of policies (bet: first move = cue)', fm2.best === 3, fm2.Qu.map(f).join(' '));
  for (const h of [1, 2]) { const b = M.runBatch({ horizon: h }, N, 1);
    ok(`full agent, ${h}-move policies: cue first on every trial and fed ≈ a of the time (bet: 2000/2000 and |rate − 0.98| < 0.015)`, b.cueFirst === N && Math.abs(b.reward / N - 0.98) < 0.015, 'fed ' + f(b.reward / N)); }
  const b3 = M.runBatch({ mode: 'noPref', horizon: 1 }, N, 1);
  ok('no preferences: cue first on every trial (bet: 2000/2000)', b3.cueFirst === N);
  const T = M.newTrial({ mode: 'noPref', horizon: 1 }, 3); T.act(); T.arrive();
  ok('no preferences: after the cue nothing is left to learn, so all four moves are equally probable (bet: |Q(u) − 0.25| < 1e-9)', T.plan.Qu.every(x => Math.abs(x - 0.25) < 1e-9), T.plan.Qu.map(f).join(' '));
  ok('no preferences: fed on about a quarter of trials (bet: 0.25 ± 0.04)', Math.abs(b3.reward / N - 0.25) < 0.04, f(b3.reward / N)); }

// 6. Unreliable cue, one-move policies, flat prior: the cue is visited exactly when it is a better witness than an arm
{ let good = true; const det = [];
  for (const a of [0.7, 0.8, 0.9]) for (const dv of [-0.03, 0.03]) { const best = M.firstMove({ horizon: 1, a, v: a + dv }).best; const want = dv > 0; if ((best === 3) !== want) good = false; det.push(`a=${a} v=${(a + dv).toFixed(2)}:${M.ACT[best]}`); }
  ok('one-move policies, flat prior: first move is the cue if v > a and an arm if v < a (bet: all six cases)', good, det.join(', '));
  ok('page claim (step 4): a = 0.8, v = 0.9 visits the cue; v = 0.75 does not (bet: both)', M.firstMove({ horizon: 1, a: 0.8, v: 0.9 }).best === 3 && M.firstMove({ horizon: 1, a: 0.8, v: 0.75 }).best !== 3);
  const hi = M.information({ v: 1 }, M.build(D0).D).cue, lo = M.information({ v: 0.7 }, M.build(D0).D).cue;
  ok('epistemic value of the cue falls as validity falls: 0.693 at v = 1, ln2 − H2(0.7) = 0.082 at v = 0.7 (bet: < 1e-3)', Math.abs(hi - 0.693) < 1e-3 && Math.abs(lo - 0.0823) < 1e-3, f(hi) + ' → ' + f(lo)); }

// 7. Threshold on the prior
{ const thr = M.cueThreshold({});
  ok('default threshold lies in (0.55, 0.58) [set after a first look: 0.563]', thr > 0.55 && thr < 0.58, f(thr));
  ok('just below the threshold the first move is the cue, just above it is the left arm (bet: both, ±0.003)', M.firstMove({ pL: thr - 0.003 }).best === 3 && M.firstMove({ pL: thr + 0.003 }).best === 1);
  const t1 = M.cueThreshold({ horizon: 1 }); ok('one-move policies: threshold is lower than with two-move policies and above 0.5 (bet: 0.5 < t1 < t2)', t1 > 0.5 && t1 < thr, f(t1));
  ok('weaker preferences raise the threshold (bet: c = 1 gives a higher threshold than c = 6)', M.cueThreshold({ c: 1 }) > thr, f(M.cueThreshold({ c: 1 })));
  ok('a less reliable cue lowers it (bet: v = 0.7 gives a lower threshold)', M.cueThreshold({ v: 0.7 }) < thr, f(M.cueThreshold({ v: 0.7 }))); }

// 8. Free energy of policies and precision
{ const T = M.newTrial({}, 2); const p0 = T.plan;
  ok('before any move F is equal for all policies and γ = 1/β0 (bet: < 1e-10)', p0.F.every(x => Math.abs(x) < 1e-12) && Math.abs(p0.gamma - 1) < 1e-10);
  T.act(); const ev = T.arrive(), p1 = T.plan; const dead = p1.rows.filter(r => !r.consistent), liveR = p1.rows.filter(r => r.consistent);
  ok('after going to the cue: 6 policies are contradicted, each with F = 16 nats and Q < 1e-5 (bet: exact count, |F − 16| < 1e-9)', dead.length === 6 && dead.every(r => Math.abs(r.F - 16) < 1e-9 && r.Q < 1e-5));
  const acc = T.beliefs.reduce((s, b) => s + b.surprise, 0);
  ok('for policies that fit the moves made, F = accumulated surprise of the outcomes (bet: < 1e-6)', liveR.every(r => Math.abs(r.F - acc) < 1e-6), f(liveR[0].F) + ' vs ' + f(acc));
  ok('after an informative cue γ rises above its prior (bet: γ > 1)', p1.gamma > 1, f(p1.gamma));
  // confident but wrong: prior 0.9 left, food on the right → straight to the left arm, shocked (2% of the time fed)
  let dip = null, burst = null;
  for (let s = 1; s < 400 && (dip === null || burst === null); s++) { const W = M.newTrial({ pL: 0.9 }, s, 1); W.act(); const e = W.arrive(); if (e.o === 2 && dip === null) dip = W.plan.gamma;
    const R = M.newTrial({ pL: 0.9 }, s, 0); R.act(); const e2 = R.arrive(); if (e2.o === 1 && burst === null) burst = R.plan.gamma; }
  ok('an unexpected shock lowers γ below its prior; expected food raises it (bet: γ_shock < 1 < γ_food)', dip !== null && burst !== null && dip < 1 && burst > 1, 'shock ' + f(dip) + ', food ' + f(burst));
  let same = true; for (let s = 1; s <= 50; s++) { const H = M.runTrial({ horizon: 1 }, s); if (H.gammaTrace.some(g => Math.abs(g.gamma - 1) > 1e-10)) same = false; }
  ok('one-move policies: γ stays at 1/β0 throughout (bet: < 1e-10 in 50 trials)', same);
  const pb = M.newTrial({ beta0: 4 }, 1).plan; ok('β0 = 4 gives γ = 0.25 at the start and a flatter Q(π) (bet: max Q smaller than at β0 = 1)', Math.abs(pb.gamma - 0.25) < 1e-10 && Math.max(...pb.Q) < Math.max(...p0.Q)); }

// 9. Ordering: nothing is sensed, and no belief changes, until arrival
{ const T = M.newTrial({}, 9); const before = JSON.stringify([T.post, T.obs, T.actions, T.plan.Q]);
  const nothing = T.arrive(); const u = T.act(), again = T.act();
  ok('arrive() before act() does nothing; a second act() does nothing (bet: both return null)', nothing === null && again === null && u !== null);
  ok('between act() and arrive() beliefs, outcomes, moves made and Q(π) are unchanged (bet: identical)', JSON.stringify([T.post, T.obs, T.actions, T.plan.Q]) === before && T.pending === u);
  const ev = T.arrive(); ok('arrive() adds exactly one outcome and one move, then recomputes the plan (bet: exact)', T.obs.length === 2 && T.actions.length === 1 && T.plans.length === 2 && ev.u === u);
  T.act(); T.arrive(); ok('a trial is two moves and three outcomes; then act() is refused (bet: exact)', T.phase === 'done' && T.obs.length === 3 && T.act() === null); }

// 10. Determinism and the world
{ const sig = T => JSON.stringify([T.ctx, T.obs, T.actions, T.gammaTrace.map(g => g.gamma), T.post]);
  let same = true, differ = new Set(); for (let s = 1; s <= 40; s++) { const P = { alpha: 1, beta0: 2, a: 0.8 }; if (sig(M.runTrial(P, s)) !== sig(M.runTrial(P, s))) same = false; differ.add(sig(M.runTrial(P, s))); }
  ok('same seed, same trial (bet: 40 of 40 identical); different seeds differ (bet: > 5 distinct)', same && differ.size > 5, differ.size + ' distinct');
  ok('a batch is reproducible (bet: identical counts)', JSON.stringify(M.runBatch({ alpha: 1 }, 300, 7)) === JSON.stringify(M.runBatch({ alpha: 1 }, 300, 7)));
  let left = 0; for (let s = 1; s <= 4000; s++) if (M.newTrial({ pL: 0.7 }, s).ctx === 0) left++;
  ok('the world is drawn from the prior: P(left) = 0.7 gives 0.7 ± 0.03 of 4,000 trials (bet)', Math.abs(left / 4000 - 0.7) < 0.03, f(left / 4000));
  const b = M.runBatch({ alpha: 1, beta0: 4 }, 2000, 1), c = M.runBatch({}, 2000, 1);
  ok('page claim (step 6): with β0 = 4 and sampled moves the rat is fed less often than at the opening settings (bet: at least 0.15 less)', c.reward / 2000 - b.reward / 2000 > 0.15, f(b.reward / 2000) + ' vs ' + f(c.reward / 2000)); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
