// Model checks for simulations/apple_frog_v2.html. Each bet is stated in its line, and was written before the first run.
// Run: node simulations/tests/apple_frog_v2.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'apple_frog_v2.html'), 'utf8');
const code = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', code)(mod); const M = mod.exports, A = M.AIF;
let fail = 0; const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) fail++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const T = M.TEXTBOOK, r = A.rng(11);

// ── The textbook's numbers (Parr, Pezzulo & Friston 2022, ch. 2) ──
ok('settings are the textbook\'s: P(frog)=0.1, P(jumps|frog)=0.81, P(jumps|apple)=0.01 (bet: exact)', T.priorFrog === 0.1 && T.jumpFrog === 0.81 && T.jumpApple === 0.01);
const j = M.infer(T.priorFrog, T.jumpFrog, T.jumpApple, 0);
ok('eq 2.2: P(jumps) = 0.09 (bet: |err| < 1e-12)', near(j.evidence, 0.09, 1e-12), j.evidence);
ok('fig 2.1: posterior P(frog | jumps) = 0.9 (bet: |err| < 1e-12)', near(j.posterior[0], 0.9, 1e-12), j.posterior[0]);
ok('p.19: surprise −ln 0.09 "= 2.4 nats" (bet: rounds to 2.4)', j.surprise.toFixed(1) === '2.4', j.surprise.toFixed(4));
ok('eq 2.4: Bayesian surprise "≈ 1.8 nats" (bet: rounds to 1.8)', j.bayesianSurprise.toFixed(1) === '1.8', j.bayesianSurprise.toFixed(4));
ok('p.19: prior of all frogs gives surprise "about 0.2 nats" (bet: rounds to 0.2)', M.infer(1, 0.81, 0.01, 0).surprise.toFixed(1) === '0.2', M.infer(1, 0.81, 0.01, 0).surprise.toFixed(4));
const allApple = M.infer(0, 0.81, 0.01, 0);
ok('p.21: prior of all apples gives surprise 4.6 nats and Bayesian surprise 0 (bet: 4.6, exactly 0)', allApple.surprise.toFixed(1) === '4.6' && allApple.bayesianSurprise === 0, allApple.surprise.toFixed(4) + ', ' + allApple.bayesianSurprise);

// ── Identities over random models and beliefs ──
let e1 = 0, e2 = 0, e3 = 0, e4 = 0, minGap = 1, eBrute = 0, ePost = 0, eGrad = 0, nan = 0;
for (let k = 0; k < 4000; k++) {
  const pf = 0.01 + 0.98 * r(), jf = 0.01 + 0.98 * r(), ja = 0.01 + 0.98 * r(), q = 0.01 + 0.98 * r(), o = r() < 0.5 ? 0 : 1;
  const i = M.infer(pf, jf, ja, o), f = M.freeEnergy(q, pf, jf, ja, o);
  // independent brute-force: joint table
  const lik = x => (o === 0 ? [jf, ja][x] : [1 - jf, 1 - ja][x]), pr = [pf, 1 - pf], Q = [q, 1 - q];
  const py = pr[0] * lik(0) + pr[1] * lik(1), direct = Q[0] * Math.log(Q[0] / (pr[0] * lik(0))) + Q[1] * Math.log(Q[1] / (pr[1] * lik(1)));
  ePost = Math.max(ePost, Math.abs(i.posterior[0] - pr[0] * lik(0) / py), Math.abs(i.surprise + Math.log(py)));
  eBrute = Math.max(eBrute, Math.abs(f.F - direct));
  e1 = Math.max(e1, Math.abs(f.F - (f.complexity - f.accuracy))); e2 = Math.max(e2, Math.abs(f.F - (f.divergence + f.surprise))); e3 = Math.max(e3, Math.abs(f.F - (f.energy - f.entropy)));
  minGap = Math.min(minGap, f.F - f.surprise);
  e4 = Math.max(e4, Math.abs(M.freeEnergy(i.posterior[0], pf, jf, ja, o).F - i.surprise));
  // dF/dQ(frog) = logit(q) − logit(posterior), by central finite difference
  const h = 1e-6, fd = (M.freeEnergy(q + h, pf, jf, ja, o).F - M.freeEnergy(q - h, pf, jf, ja, o).F) / (2 * h);
  eGrad = Math.max(eGrad, Math.abs(fd - (M.logit(q) - M.logit(i.posterior[0]))) / (1 + Math.abs(fd)));
  if ([f.F, f.complexity, f.accuracy, f.divergence, i.surprise, i.bayesianSurprise].some(Number.isNaN)) nan++;
}
ok('posterior and surprise equal a brute-force joint table (bet: < 1e-12)', ePost < 1e-12, ePost.toExponential(2));
ok('F equals E_Q[ln Q − ln P(y,x)] computed directly (bet: < 1e-10)', eBrute < 1e-10, eBrute.toExponential(2));
ok('F = complexity − accuracy (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2));
ok('F = divergence + surprise (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
ok('F = energy − entropy (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2));
ok('F ≥ surprise for every Q (bet: min gap ≥ −1e-12)', minGap >= -1e-12, minGap.toExponential(2));
ok('F = surprise at the exact posterior (bet: < 1e-10)', e4 < 1e-10, e4.toExponential(2));
ok('∂F/∂Q(frog) = log-odds of Q − log-odds of posterior, vs finite difference (bet: relative error < 1e-5)', eGrad < 1e-5, eGrad.toExponential(2));

// ── The curve touches the surprise line only at the posterior ──
{ const c = M.curve(T.priorFrog, T.jumpFrog, T.jumpApple, 0, 1001); let kmin = 0; for (let k = 0; k < c.F.length; k++) if (c.F[k] < c.F[kmin]) kmin = k;
  ok('page claim: F(Q) is lowest at Q(frog) = posterior = 0.9 (bet: argmin on a 0.001 grid is 0.900)', near(c.q[kmin], 0.9, 1e-9), c.q[kmin]);
  const touching = c.F.filter(v => v - j.surprise < 1e-9).length;
  ok('page claim: the curve touches the surprise line at one point only (bet: exactly 1 grid point within 1e-9)', touching === 1, touching);
  ok('step 3 text: F at Q = 0.5 with textbook numbers (bet: equals −½ln(0.081·0.009) − ln 2 within 1e-12)', near(M.freeEnergy(0.5, 0.1, 0.81, 0.01, 0).F, -0.5 * Math.log(0.081 * 0.009) - Math.log(2), 1e-12)); }

// ── Zeros and ones: no NaN anywhere (TO-DO G24-SIM-A2) ──
{ let bad = 0, cases = 0, impossibleOK = true;
  const grid = [0, 0.01, 0.1, 0.5, 0.9, 0.99, 1];
  for (const pf of grid) for (const jf of grid) for (const ja of grid) for (const o of [0, 1]) for (const q of grid) {
    cases++; const i = M.infer(pf, jf, ja, o), f = M.freeEnergy(q, pf, jf, ja, o);
    const vals = [i.evidence, i.surprise, f.F, f.complexity, f.accuracy, f.energy, f.entropy, f.surprise];
    if (!i.impossible) vals.push(i.posterior[0], i.posterior[1], i.bayesianSurprise, f.divergence);
    if (vals.some(v => typeof v !== 'number' || Number.isNaN(v))) bad++;
    if (i.impossible && !(i.posterior === null && i.surprise === Infinity && i.bayesianSurprise === null && f.F === Infinity && f.divergence === null)) impossibleOK = false;
    if (!i.impossible && f.F < i.surprise - 1e-12) bad++;
    if (!i.impossible && Math.abs((f.complexity - f.accuracy) - f.F) > 1e-10 && isFinite(f.F)) bad++;
  }
  ok('priors, likelihoods and beliefs of exactly 0 or 1: no NaN, bound holds (bet: 0 bad of ' + cases + ')', bad === 0, bad);
  ok('P(y) = 0 is reported as impossible: posterior null, surprise ∞, F ∞ (bet: every such case)', impossibleOK);
  const z = M.infer(0.1, 0, 0, 0); ok('both likelihoods 0 and "jumps": impossible (bet: flag true, evidence exactly 0)', z.impossible && z.evidence === 0);
  const c = M.infer(1, 0.81, 0.01, 0); ok('prior exactly 1: posterior stays 1 and Bayesian surprise is exactly 0 (bet: exact)', c.posterior[0] === 1 && c.bayesianSurprise === 0);
  const p0 = M.run({ priorFrog: 0, jumpFrog: 0.81, jumpApple: 0.01 }, Array(50).fill({ o: 0 }));
  ok('page claim (step 2): with prior P(frog) exactly 0, fifty jumps leave it at 0 (bet: exactly 0)', p0.belief === 0, p0.belief); }

// ── Uninformative observation ──
{ const u = M.infer(0.1, 0.3, 0.3, 0);
  ok('page claim (step 4): equal likelihoods give posterior = prior, Bayesian surprise 0, surprise −ln 0.3 > 0 (bet: 1e-12)', near(u.posterior[0], 0.1, 1e-12) && Math.abs(u.bayesianSurprise) < 1e-12 && near(u.surprise, -Math.log(0.3), 1e-12), u.posterior[0] + ', ' + u.bayesianSurprise.toExponential(1)); }

// ── Sequential observation ──
{ let eB = 0, eL = 0, eO = 0;
  for (let k = 0; k < 500; k++) { const p = { priorFrog: 0.02 + 0.96 * r(), jumpFrog: 0.02 + 0.96 * r(), jumpApple: 0.02 + 0.96 * r() }, n = 1 + Math.floor(r() * 12);
    const obs = Array.from({ length: n }, () => (r() < 0.5 ? 0 : 1)), run = M.run(p, obs.map(o => ({ o })));
    const nj = obs.filter(o => o === 0).length, lf = Math.pow(p.jumpFrog, nj) * Math.pow(1 - p.jumpFrog, n - nj), la = Math.pow(p.jumpApple, nj) * Math.pow(1 - p.jumpApple, n - nj);
    const ev = p.priorFrog * lf + (1 - p.priorFrog) * la;
    eB = Math.max(eB, Math.abs(run.belief - p.priorFrog * lf / ev)); eL = Math.max(eL, Math.abs(run.cumLogEvidence - Math.log(ev)));
    eO = Math.max(eO, Math.abs(M.run(p, obs.slice().reverse().map(o => ({ o }))).belief - run.belief)); }
  ok('posterior-as-next-prior equals the batch posterior from all data at once (bet: < 1e-10)', eB < 1e-10, eB.toExponential(2));
  ok('accumulated log evidence equals ln P(all observations) computed in one go (bet: < 1e-9)', eL < 1e-9, eL.toExponential(2));
  ok('the final belief does not depend on the order of observations (bet: < 1e-10)', eO < 1e-10, eO.toExponential(2));
  const a1 = M.run({ priorFrog: 0.01, jumpFrog: 0.81, jumpApple: 0.01 }, [{ o: 0 }]), a2 = M.run({ priorFrog: 0.01, jumpFrog: 0.81, jumpApple: 0.01 }, [{ o: 0 }, { o: 0 }]);
  ok('page claim (step 2): from a 0.99 apple prior, one jump is not enough and two are (bet: belief < 0.5 then > 0.5)', a1.belief < 0.5 && a2.belief > 0.5, a1.belief.toFixed(3) + ' → ' + a2.belief.toFixed(3));
  const lk = M.run(T, [{ o: 0 }, { o: 0 }, { o: 1, look: true }]);
  ok('looking at a new tree restarts from the slider prior (bet: third step prior exactly 0.1)', lk.steps[2].priorFrog === 0.1, lk.steps[2].priorFrog);
  const br = M.run({ priorFrog: 0.1, jumpFrog: 0, jumpApple: 0 }, [{ o: 1 }, { o: 0 }, { o: 1 }]);
  ok('an impossible observation in a run: log evidence −∞ from then on, belief kept, no NaN (bet: exact)', br.impossible && br.cumLogEvidence === -Infinity && br.steps[2].cumLogEvidence === -Infinity && br.belief === 0.1 && !Number.isNaN(br.belief), br.belief); }

// ── Perception as descent ──
{ let mono = true, conv = true, indep = 0;
  for (let k = 0; k < 300; k++) { const pf = 0.02 + 0.96 * r(), jf = 0.02 + 0.96 * r(), ja = 0.02 + 0.96 * r(), o = r() < 0.5 ? 0 : 1, i = M.infer(pf, jf, ja, o);
    let q = r(), F = M.freeEnergy(q, pf, jf, ja, o).F; const q0 = q;
    for (let s = 0; s < 400; s++) { q = M.perceive(q, i.posterior[0], 1 / 60, 2.6); const F2 = M.freeEnergy(q, pf, jf, ja, o).F; if (F2 > F + 1e-12) mono = false; F = F2; }
    if (Math.abs(F - i.surprise) > 1e-6 || q !== i.posterior[0]) conv = false;
    let a = q0, b = q0; for (let s = 0; s < 60; s++) a = M.perceive(a, i.posterior[0], 1 / 60, 2.6); for (let s = 0; s < 20; s++) b = M.perceive(b, i.posterior[0], 1 / 20, 2.6);
    indep = Math.max(indep, Math.abs(a - b)); }
  ok('page claim: with perception running F never rises (bet: no increase > 1e-12 in 300 runs)', mono);
  ok('page claim: perception carries Q to the exact posterior, where F = surprise (bet: reached exactly within 400 steps)', conv);
  ok('the path of Q does not depend on the frame rate: 60 steps of 1/60 s = 20 steps of 1/20 s (bet: < 1e-9)', indep < 1e-9, indep.toExponential(2));
  let q = 0; for (let s = 0; s < 2000; s++) q = M.perceive(q, 0.9, 1 / 60, 2.6); ok('a belief of exactly 0 can still be moved to the posterior (bet: reaches 0.9)', q === 0.9, q);
  q = 0.3; for (let s = 0; s < 3000; s++) q = M.perceive(q, 1, 1 / 60, 2.6); ok('a posterior of exactly 1 is reached without NaN (bet: reaches 1)', q === 1, q); }

// ── The choice between looking here and looking away ──
{ const after = M.run(T, [{ o: 0 }]).belief, ch = M.choice(after, T, 0.91);
  const S = qo => -(qo[0] * Math.log(0.09) + qo[1] * Math.log(0.91)), qs = [0.9 * 0.81 + 0.1 * 0.01, 0], qa = [0.09, 0.91]; qs[1] = 1 - qs[0];
  ok('expected surprise equals −Σ Q(y|u) ln C(y) computed by hand (bet: < 1e-9)', near(ch.stay.expectedSurprise, S(qs), 1e-9) && near(ch.away.expectedSurprise, S(qa), 1e-9), ch.stay.expectedSurprise.toFixed(4) + ', ' + ch.away.expectedSurprise.toFixed(4));
  ok('page claim (step 6): after the jump, looking away is preferred (bet: S(away) < S(stay) and Q(away) > 0.5)', ch.away.expectedSurprise < ch.stay.expectedSurprise && ch.prob[1] > 0.5, 'Q(away) = ' + ch.prob[1].toFixed(3));
  ok('choice probabilities are σ(−S) and sum to 1 (bet: < 1e-12)', near(ch.prob[0] + ch.prob[1], 1, 1e-12) && near(ch.prob[1], 1 / (1 + Math.exp(ch.away.expectedSurprise - ch.stay.expectedSurprise)), 1e-12));
  const flat = M.choice(after, T, 0.5);
  ok('page claim (step 6): with no preference (0.50) the two choices are equally good (bet: |ΔS| < 1e-12, Q = 0.5)', near(flat.stay.expectedSurprise, flat.away.expectedSurprise, 1e-12) && near(flat.prob[0], 0.5, 1e-12));
  const tie = M.choice(T.priorFrog, T, 0.91); ok('before any observation the belief is the prior, so the choices tie (bet: exact)', tie.stay.expectedSurprise === tie.away.expectedSurprise);
  let e = 0; for (let k = 0; k < 500; k++) { const p = { priorFrog: r(), jumpFrog: 0.02 + 0.96 * r(), jumpApple: 0.02 + 0.96 * r() }, c = M.choice(r(), p, 0.5 + 0.49 * r());
    for (const u of [c.stay, c.away]) e = Math.max(e, Math.abs(u.G - (u.expectedSurprise - u.epistemic)), Math.abs(u.G - (u.risk + u.ambiguity))); }
  ok('full G = expected surprise − epistemic value = risk + ambiguity (bet: < 1e-10)', e < 1e-10, e.toExponential(2));
  ok('with textbook numbers the full G gives the same ordering as expected surprise (bet: G(away) < G(stay))', ch.away.G < ch.stay.G, ch.stay.G.toFixed(3) + ' vs ' + ch.away.G.toFixed(3)); }

// ── The session: replayable, and the world behaves as stated ──
{ const a = new M.Session(5), b = new M.Session(5); const sa = [], sb = [];
  for (let k = 0; k < 40; k++) { sa.push(k % 7 === 3 ? a.lookAway() : a.watch()); sb.push(k % 7 === 3 ? b.lookAway() : b.watch()); }
  ok('same seed, same run (bet: identical outcomes and belief)', sa.join('') === sb.join('') && a.state().belief === b.state().belief);
  const s = new M.Session(9); s.clear(); s.truth = 0; let nj = 0; const N = 20000; for (let k = 0; k < N; k++) nj += s.drawOutcome() === 0 ? 1 : 0;
  ok('a real frog jumps with the frequency of its likelihood, 0.81 (bet: within 0.01 over 20000 draws)', Math.abs(nj / N - 0.81) < 0.01, (nj / N).toFixed(4));
  const w = new M.Session(3); w.clear(); w.truth = 0; for (let k = 0; k < 12; k++) w.watch();
  ok('page claim (step 5): twelve looks at a real frog leave the belief near frog (bet: P(frog) > 0.99, seed 3)', w.state().belief > 0.99, w.state().belief.toFixed(6));
  const o = new M.Session(1).state();
  ok('opening state: textbook numbers and one jump already observed (bet: posterior 0.9, n = 1)', o.n === 1 && near(o.belief, 0.9, 1e-12));
  let frogs = 0; const t = new M.Session(4); for (let k = 0; k < 20000; k++) { t.events.length = 0; t.lookAway(); frogs += t.truth === 0 ? 1 : 0; }
  ok('another tree holds a frog with the prior probability 0.1 (bet: within 0.01 over 20000 looks)', Math.abs(frogs / 20000 - 0.1) < 0.01, (frogs / 20000).toFixed(4)); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
