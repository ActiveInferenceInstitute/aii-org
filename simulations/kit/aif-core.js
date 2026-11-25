/* aif-core.js — exact discrete-state active inference. No dependencies.
   Conventions (Parr, Pezzulo & Friston 2022, ch. 4 & 7; Da Costa et al. 2020; Smith, Friston & Whyte 2022):
     A[o][s]   = P(o | s)            likelihood, columns sum to 1
     B[u][s2][s] = P(s2 | s, u)      transitions, columns sum to 1
     C[o]      = P(o)  preferred outcomes as a proper distribution (use softmax of log-preferences)
     D[s]      = P(s)  initial state prior
   All logs are natural. 0·ln 0 is taken as 0. */
const AIF = (() => {
  const xlogy = (x, y) => (x === 0 ? 0 : x * Math.log(y));
  const sum = v => v.reduce((a, b) => a + b, 0);
  const normalise = v => { const z = sum(v); return v.map(x => x / z); };
  const softmax = v => { const m = Math.max(...v); const e = v.map(x => Math.exp(x - m)); return normalise(e); };
  const entropy = p => -sum(p.map(x => xlogy(x, x)));
  const kl = (q, p) => sum(q.map((x, i) => (x === 0 ? 0 : x * (Math.log(x) - Math.log(p[i])))));
  const dot = (a, b) => sum(a.map((x, i) => x * b[i]));
  const matVec = (M, v) => M.map(row => dot(row, v));
  const col = (M, j) => M.map(row => row[j]);
  const normaliseCols = M => { const n = M[0].length; const z = Array.from({ length: n }, (_, j) => sum(col(M, j)));
    return M.map(row => row.map((x, j) => x / z[j])); };

  /* Exact Bayes for one observation o: posterior ∝ prior · P(o|s). */
  function bayes(prior, A, o) {
    const joint = prior.map((p, s) => p * A[o][s]);
    const evidence = sum(joint);
    return { posterior: joint.map(x => x / evidence), evidence, surprise: -Math.log(evidence) };
  }

  /* Variational free energy of any belief q about states, given prior and observation o.
     F = E_q[ln q(s) − ln p(o,s)]
       = complexity − accuracy          = KL[q || prior] − E_q[ln p(o|s)]
       = divergence + surprise          = KL[q || p(s|o)] − ln p(o)          (so F ≥ −ln p(o)) */
  function vfe(q, prior, A, o) {
    const complexity = kl(q, prior);
    const accuracy = sum(q.map((x, s) => xlogy(x, A[o][s])));
    const b = bayes(prior, A, o);
    const divergence = kl(q, b.posterior);
    return { F: complexity - accuracy, complexity, accuracy, divergence, surprise: b.surprise };
  }

  /* One-step expected free energy for predicted states qs under a policy.
     G = risk + ambiguity = KL[q(o) || C] + E_q(s)[H[P(o|s)]]
       = −epistemic − pragmatic,  epistemic = E_q(o) KL[q(s|o) || q(s)] = H[q(o)] − ambiguity,
                                  pragmatic = E_q(o)[ln C(o)]. */
  function efe(qs, A, C) {
    const qo = matVec(A, qs);
    const risk = kl(qo, C);
    const ambiguity = sum(qs.map((x, s) => x * entropy(col(A, s))));
    const epistemic = entropy(qo) - ambiguity;
    const pragmatic = sum(qo.map((x, o) => xlogy(x, C[o])));
    return { G: risk + ambiguity, risk, ambiguity, epistemic, pragmatic, qo };
  }

  /* Expected information gain about likelihood parameters (novelty), for Dirichlet counts a[o][s].
     W = ½(1/a − 1/a0), a0 = column sums (Friston et al. 2017; Smith et al. 2022, eq. for A-novelty). ≥ 0. */
  function novelty(a, qs) {
    const n = a[0].length; const a0 = Array.from({ length: n }, (_, j) => sum(col(a, j)));
    const An = a.map(row => row.map((x, j) => x / a0[j])); const qo = matVec(An, qs);
    let w = 0;
    for (let o = 0; o < a.length; o++) for (let s = 0; s < n; s++) if (a[o][s] > 0) w += qo[o] * qs[s] * 0.5 * (1 / a[o][s] - 1 / a0[s]);
    return w;
  }

  /* Evaluate policies (arrays of action indices) from current belief qs.
     Returns per-policy totals and per-step terms. Optional Dirichlet counts `a` add −novelty to G. */
  function evaluatePolicies(qs0, A, B, C, policies, opts = {}) {
    return policies.map(pi => {
      let qs = qs0.slice(); const steps = []; const tot = { G: 0, risk: 0, ambiguity: 0, epistemic: 0, pragmatic: 0, novelty: 0 };
      for (const u of pi) {
        qs = matVec(B[u], qs);
        const e = efe(qs, A, typeof C[0] === 'number' ? C : C[steps.length]);
        e.novelty = opts.a ? novelty(opts.a, qs) : 0; e.G -= e.novelty; e.qs = qs.slice();
        for (const k in tot) tot[k] += e[k];
        steps.push(e);
      }
      return { policy: pi, ...tot, steps };
    });
  }

  /* Policy posterior q(π) = σ(ln E − γ·G − F). */
  function policyPosterior(G, opts = {}) {
    const g = opts.gamma ?? 1, lnE = opts.lnE ?? G.map(() => 0), F = opts.F ?? G.map(() => 0);
    return softmax(G.map((x, i) => lnE[i] - g * x - F[i]));
  }

  /* Expected precision γ = 1/β (Friston et al. 2017, "Active inference: a process theory").
     π0 = σ(ln E − γG), π = σ(ln E − γG − F); fixed point β = β0 + (π − π0)·G.
     The change in γ is the model's account of phasic dopamine. */
  function precision(G, opts = {}) {
    const beta0 = opts.beta0 ?? 1, lnE = opts.lnE ?? G.map(() => 0), F = opts.F ?? G.map(() => 0), iters = opts.iters ?? 64;
    let beta = beta0; const trace = [];
    for (let i = 0; i < iters; i++) {
      const g = 1 / beta;
      const pi0 = softmax(G.map((x, k) => lnE[k] - g * x));
      const pi = softmax(G.map((x, k) => lnE[k] - g * x - F[k]));
      const dFdbeta = beta - beta0 - dot(pi.map((x, k) => x - pi0[k]), G);
      beta = Math.max(1e-6, beta - dFdbeta / 2); trace.push(1 / beta);
    }
    const g = 1 / beta;
    return { gamma: g, beta, trace, pi0: softmax(G.map((x, k) => lnE[k] - g * x)), pi: softmax(G.map((x, k) => lnE[k] - g * x - F[k])) };
  }

  /* Exact forward filtering: belief after each observation, given the actions taken between them. */
  function filter(D, A, B, obs, actions) {
    let prior = D.slice(); const out = [];
    for (let t = 0; t < obs.length; t++) {
      if (t > 0) prior = matVec(B[actions[t - 1]], out[t - 1].posterior);
      out.push({ prior: prior.slice(), ...bayes(prior, A, obs[t]) });
    }
    return out;
  }

  /* Dirichlet learning: a ← a + η · o ⊗ q(s). Returns new counts. */
  const learnA = (a, o, qs, eta = 1) => a.map((row, i) => row.map((x, s) => x + (i === o ? eta * qs[s] : 0)));

  const sample = (p, rnd = Math.random) => { let r = rnd(), c = 0; for (let i = 0; i < p.length; i++) { c += p[i]; if (r < c) return i; } return p.length - 1; };
  /* Small seeded generator so runs can be replayed. */
  const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  return { xlogy, sum, normalise, softmax, entropy, kl, dot, matVec, col, normaliseCols, bayes, vfe, efe, novelty, evaluatePolicies, policyPosterior, precision, filter, learnA, sample, rng };
})();
if (typeof module !== 'undefined') module.exports = AIF;
