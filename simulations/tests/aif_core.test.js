// Checks of simulations/kit/aif-core.js. Bets are stated in each line; run: node simulations/tests/aif_core.test.js
const A_ = require('../kit/aif-core.js'); const r = A_.rng(7); let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const randDist = n => A_.normalise(Array.from({ length: n }, () => r() + 0.02));
const randA = (no, ns) => A_.normaliseCols(Array.from({ length: no }, () => Array.from({ length: ns }, () => r() + 0.02)));
let e1 = 0, e2 = 0, e3 = 0, minGap = 1, e4 = 0, e5 = 0;
for (let k = 0; k < 2000; k++) {
  const ns = 2 + Math.floor(r() * 5), no = 2 + Math.floor(r() * 5), A = randA(no, ns), prior = randDist(ns), q = randDist(ns), o = Math.floor(r() * no);
  const f = A_.vfe(q, prior, A, o);
  e1 = Math.max(e1, Math.abs(f.F - (f.divergence + f.surprise)));
  const direct = A_.sum(q.map((x, s) => x * (Math.log(x) - Math.log(prior[s] * A[o][s]))));
  e2 = Math.max(e2, Math.abs(f.F - direct)); minGap = Math.min(minGap, f.F - f.surprise);
  const b = A_.bayes(prior, A, o); e3 = Math.max(e3, Math.abs(A_.vfe(b.posterior, prior, A, o).F - b.surprise));
  const C = randDist(no), g = A_.efe(q, A, C);
  e4 = Math.max(e4, Math.abs(g.G - (-g.epistemic - g.pragmatic)));
  // epistemic value equals expected KL from prior to posterior over outcomes
  let ig = 0; for (let oo = 0; oo < no; oo++) { const bb = A_.bayes(q, A, oo); ig += bb.evidence * A_.kl(bb.posterior, q); }
  e5 = Math.max(e5, Math.abs(ig - g.epistemic));
}
ok('F = complexity − accuracy = divergence + surprise (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2));
ok('F equals E_q[ln q − ln p(o,s)] computed directly (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
ok('F ≥ surprise for every q (bet: min gap ≥ 0)', minGap >= -1e-12, minGap.toExponential(2));
ok('F = surprise at the exact posterior (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2));
ok('risk + ambiguity = −epistemic − pragmatic (bet: < 1e-10)', e4 < 1e-10, e4.toExponential(2));
ok('epistemic value = expected KL[q(s|o)||q(s)] (bet: < 1e-10)', e5 < 1e-10, e5.toExponential(2));

// Precision fixed point: β = β0 + (π − π0)·G
{ const G = [2.1, 0.4, 3.3, 1.0], F = [0.2, 1.5, 0.1, 0.9]; const p = A_.precision(G, { beta0: 1, F, iters: 200 });
  const rhs = 1 + A_.dot(p.pi.map((x, k) => x - p.pi0[k]), G);
  ok('precision fixed point β = β0 + (π−π0)·G (bet: < 1e-8)', Math.abs(p.beta - rhs) < 1e-8, `β=${p.beta.toFixed(6)}`);
  const p2 = A_.precision(G, { beta0: 1 }); ok('with no evidence about policies γ stays at 1/β0 (bet: < 1e-10)', Math.abs(p2.gamma - 1) < 1e-10); }

// Canonical T-maze (Friston et al. 2015; Parr, Pezzulo & Friston 2022, ch. 7)
{ const a = 0.98; // states: location {centre, left, right, cue} × context {reward-left, reward-right}; s = loc*2 + ctx
  const S = 8, O = 7; // outcomes: 0 centre, 1 left+reward, 2 left+shock, 3 right+reward, 4 right+shock, 5 cue says left, 6 cue says right
  const A = Array.from({ length: O }, () => Array(S).fill(0));
  for (let ctx = 0; ctx < 2; ctx++) { A[0][0 + ctx] = 1;
    A[1][2 + ctx] = ctx === 0 ? a : 1 - a; A[2][2 + ctx] = ctx === 0 ? 1 - a : a;
    A[3][4 + ctx] = ctx === 1 ? a : 1 - a; A[4][4 + ctx] = ctx === 1 ? 1 - a : a;
    A[5 + ctx][6 + ctx] = 1; }
  const B = [0, 1, 2, 3].map(target => { const M = Array.from({ length: S }, () => Array(S).fill(0));
    for (let loc = 0; loc < 4; loc++) for (let ctx = 0; ctx < 2; ctx++) { const absorbing = loc === 1 || loc === 2; const to = absorbing ? loc : target; M[to * 2 + ctx][loc * 2 + ctx] = 1; } return M; });
  const C = A_.softmax([0, 3, -3, 3, -3, 0, 0]); const D = [0.5, 0.5, 0, 0, 0, 0, 0, 0];
  const policies = []; for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) policies.push([u, v]);
  const ev = A_.evaluatePolicies(D, A, B, C, policies); const G = ev.map(e => e.G); const q = A_.policyPosterior(G, { gamma: 1 });
  const best = policies[q.indexOf(Math.max(...q))];
  ok('T-maze, flat context prior: best policy visits the cue first (bet: first move = cue)', best[0] === 3, 'best=' + best);
  const cueThenLeft = ev[3 * 4 + 1]; ok('cue step carries ln 2 nats of epistemic value (bet: |Δ| < 1e-9)', Math.abs(cueThenLeft.steps[0].epistemic - Math.log(2)) < 1e-9, cueThenLeft.steps[0].epistemic.toFixed(6));
  const f = A_.filter(D, A, B, [0, 5], [3]); const ev2 = A_.evaluatePolicies(f[1].posterior, A, B, C, [[0], [1], [2], [3]]);
  const q2 = A_.policyPosterior(ev2.map(e => e.G)); ok('after the cue says left, the agent goes left (bet: argmax = left)', q2.indexOf(Math.max(...q2)) === 1, q2.map(x => x.toFixed(3)).join(' '));
  const D2 = [0.999, 0.001, 0, 0, 0, 0, 0, 0]; const ev3 = A_.evaluatePolicies(D2, A, B, C, policies); const q3 = A_.policyPosterior(ev3.map(e => e.G));
  ok('with a confident context prior the agent skips the cue (bet: first move = left)', policies[q3.indexOf(Math.max(...q3))][0] === 1); }

// Novelty is non-negative and shrinks with experience
{ const a = [[1, 1], [1, 1]], qs = [0.5, 0.5]; const n1 = A_.novelty(a, qs), n2 = A_.novelty(a.map(rw => rw.map(x => x * 50)), qs);
  ok('novelty ≥ 0 and falls as counts grow (bet: n1 > n2 ≥ 0)', n1 > n2 && n2 >= 0, `${n1.toFixed(4)} → ${n2.toFixed(4)}`); }
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
