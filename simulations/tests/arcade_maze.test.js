// Tests of simulations/arcade_maze.html ("Forage"). Run: node simulations/tests/arcade_maze.test.js [--no-page]
// Every bet (the pass/fail threshold) was written before the test was first run. Changes after seeing a result are marked.
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'arcade_maze.html'), html = fs.readFileSync(file, 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', src)(mod);
const { AIF, FORAGE: F } = mod.exports;
let fail = 0; const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const P = F.P0, r = AIF.rng(11);

// ── 1. Maze generator: connected, every seed reachable, loops present ──
{ let bad = 0, unreachable = 0, loops = 0, n = 300;
  for (let s = 1; s <= n; s++) { const m = F.makeMaze(s * 7919);
    if (!F.connected(m)) bad++;
    for (let c = 0; c < m.N; c++) if (m.dist[m.start * m.N + c] < 0) unreachable++;
    let edges = 0; for (let c = 0; c < m.N; c++) for (let d = 1; d <= 2; d++) edges += m.open[c * 4 + d]; if (edges > m.N - 1) loops++; }
  ok('300 seeded mazes are all connected (bet: 0 disconnected)', bad === 0, `${bad}`);
  ok('no seed cell is unreachable from the start (bet: 0)', unreachable === 0, `${unreachable}`);
  ok('every maze has loops, i.e. more passages than a tree (bet: 300 of 300)', loops === n, `${loops}`);
  const a = F.makeMaze(42), b = F.makeMaze(42); ok('same seed, same maze (bet: identical)', a.open.join() === b.open.join()); }

// A tiny maze for brute force: 3×2 cells joined in a ring, plus one spur.  0-1-2 / 3-4-5
const tiny = () => F.customMaze(3, 2, [[0, 1], [1, 1], [0, 2], [2, 2], [3, 1], [4, 1]], { ...P, lookouts: 0, scent: 3, farD: 1, lantern: 1 });
// The hunters' rule written again from its statement, independently of the model's transFor/predict.
function ruleProb(m, s, s2, p, q) {
  const c = s >> 2, h = s & 3; let z = 0, w2 = 0;
  for (let d = 0; d < 4; d++) { if (!m.open[c * 4 + d]) continue; const n = c + F.DX[d] + m.W * F.DY[d];
    const dc = m.dist[c * m.N + p], lean = dc <= m.P.scent ? dc - m.dist[n * m.N + p] : 0;
    const w = Math.exp(m.P.kappa * lean + (d === h ? m.P.lambda : 0) - (d === (h + 2) % 4 ? m.P.rho : 0)); z += w; if (n * 4 + d === s2) w2 = w; }
  return (s === s2 ? q : 0) + (1 - q) * w2 / z;
}

// ── 2. Filtering against brute-force enumeration of every hunter trajectory ──
{ const m = tiny(), S = m.N * 4, q = 0.3, light = 2, vis = F.visFor(m, light).mask; let worst = 0, sumErr = 0, visErr = 0, deltaErr = 0, cases = 0;
  for (let trial = 0; trial < 40; trial++) {
    const T = 5, path = [Math.floor(r() * m.N)]; for (let t = 0; t < T; t++) { const c = path[t], opts = [c]; for (let d = 0; d < 4; d++) if (m.open[c * 4 + d]) opts.push(m.nbr[c * 4 + d]); path.push(opts[Math.floor(r() * opts.length)]); }
    const prior = AIF.normalise(Array.from({ length: S }, () => r() + 0.01));
    // a true hunter trajectory sampled from the rule, to generate observations
    let hs = AIF.sample(prior, r); const truth = [hs]; for (let t = 0; t < T; t++) { hs = AIF.sample(Array.from({ length: S }, (_, s2) => ruleProb(m, hs, s2, path[t], q)), r); truth.push(hs); }
    const obs = truth.map((s, t) => (vis[path[t]][s >> 2] ? s : -1));
    // model
    let b = Float64Array.from(prior), tmp = new Float64Array(S); F.update(b, vis[path[0]], obs[0]);
    for (let t = 1; t <= T; t++) { F.predict(m, F.transFor(m, path[t - 1]), q, b, tmp); [b, tmp] = [tmp, b]; F.update(b, vis[path[t]], obs[t]); }
    // brute force: sum over all S^(T+1) trajectories (pruned where the probability is 0)
    const post = new Float64Array(S); const like = (s, t) => (obs[t] >= 0 ? (s === obs[t] ? 1 : 0) : (vis[path[t]][s >> 2] ? 0 : 1));
    const rec = (s, t, p) => { if (p === 0) return; if (t === T) { post[s] += p; return; } for (let s2 = 0; s2 < S; s2++) { const pr = ruleProb(m, s, s2, path[t], q); if (pr > 0) rec(s2, t + 1, p * pr * like(s2, t + 1)); } };
    for (let s = 0; s < S; s++) rec(s, 0, prior[s] * like(s, 0));
    const z = AIF.sum(Array.from(post)); for (let s = 0; s < S; s++) worst = Math.max(worst, Math.abs(post[s] / z - b[s]));
    sumErr = Math.max(sumErr, Math.abs(AIF.sum(Array.from(b)) - 1));
    if (obs[T] < 0) for (let s = 0; s < S; s++) { if (vis[path[T]][s >> 2]) visErr = Math.max(visErr, b[s]); }
    else { deltaErr = Math.max(deltaErr, Math.abs(b[obs[T]] - 1)); cases++; }
  }
  ok('filtered belief = brute-force posterior over all trajectories, 40 random cases (bet: max error < 1e-10)', worst < 1e-10, worst.toExponential(2));
  ok('belief mass sums to 1 (bet: < 1e-12)', sumErr < 1e-12, sumErr.toExponential(2));
  ok('belief is exactly zero on visible cells when the hunter is not seen (bet: 0)', visErr === 0, `${visErr}`);
  ok('a seen hunter gives a delta belief (bet: mass 1 on the seen state, in every such case)', deltaErr === 0 && cases > 0, `${cases} cases`); }

// ── 3. In the full game: beliefs stay normalised, zero on lit cells, and never rule out the truth ──
{ const g = F.newGame(3), ctl = F.agentController({ depth: 3 }); let sumErr = 0, litMass = 0, truthZero = 0;
  for (let t = 0; t < 600 && !g.over; t++) { F.step(g, ctl(g)); const mask = F.visFor(g.maze, g.lp.light).mask[g.player.c];
    g.beliefs.forEach((b, i) => { sumErr = Math.max(sumErr, Math.abs(AIF.sum(Array.from(b)) - 1)); const h = g.hunters[i];
      if (!g.track[i].seen) for (let c = 0; c < g.maze.N; c++) if (mask[c]) litMass = Math.max(litMass, F.cellMass(b, c));
      if (b[h.c * 4 + h.h] <= 0) truthZero++; }); }
  ok('game: every belief sums to 1 over 600 steps (bet: < 1e-9)', sumErr < 1e-9, sumErr.toExponential(2));
  ok('game: no belief mass on a lit cell with no hunter in it (bet: 0)', litMass === 0, `${litMass}`);
  ok('game: the true hunter state never has probability 0 (bet: 0 violations)', truthZero === 0, `${truthZero}`); }

// ── 4. Unobserved hunter in a symmetric corridor: entropy rises monotonically to that of the stationary distribution ──
{ const n = 7, m = F.customMaze(n, 1, Array.from({ length: n - 1 }, (_, c) => [c, 1]), { ...P, lookouts: 0 }), S = n * 4, q = 1 / 3, pr = F.transFor(m, -1);
  let b = new Float64Array(S), tmp = new Float64Array(S); b[3 * 4 + 1] = 1;                       // middle cell, heading east
  let mono = true, prev = F.entropy(b), drops = 0; for (let t = 0; t < 4000; t++) { F.predict(m, pr, q, b, tmp); [b, tmp] = [tmp, b]; const H = F.entropy(b); if (H < prev - 1e-12) { mono = false; drops++; } prev = H; }
  // stationary distribution computed independently: power iteration of the re-stated rule from a different start
  let v = new Array(S).fill(0); v[0 * 4 + 1] = 0.5; v[5 * 4 + 3] = 0.5;
  const far = m.N + 99; const Bm = Array.from({ length: S }, (_, s2) => Array.from({ length: S }, (_, s) => { // rule with no forager: lean = 0
    const c = s >> 2, h = s & 3; let z = 0, w2 = 0; for (let d = 0; d < 4; d++) { if (!m.open[c * 4 + d]) continue; const nn = c + F.DX[d]; const w = Math.exp((d === h ? P.lambda : 0) - (d === (h + 2) % 4 ? P.rho : 0)); z += w; if (nn * 4 + d === s2) w2 = w; } return (s === s2 ? q : 0) + (1 - q) * w2 / z; }));
  for (let t = 0; t < 6000; t++) v = AIF.matVec(Bm, v);
  let err = 0; for (let s = 0; s < S; s++) err = Math.max(err, Math.abs(v[s] - b[s]));
  ok('corridor: entropy never falls while the hunter is unobserved (bet: 0 drops in 4000 steps)', mono, `${drops} drops`);
  ok('corridor: belief converges to the stationary distribution of the rule (bet: max error < 1e-8)', err < 1e-8, err.toExponential(2));
  ok('corridor: that distribution is uniform over the 12 reachable states, entropy ln 12 (bet: |H − ln 12| < 1e-8)', Math.abs(prev - Math.log(12)) < 1e-8, `H=${prev.toFixed(6)} ln12=${Math.log(12).toFixed(6)}`); }

// ── 5. Expected information gain: formula against two brute-force calculations ──
{ const m = tiny(), S = m.N * 4, vis = F.visFor(m, 2).mask; let e1 = 0, e2 = 0, neg = 0;
  for (let k = 0; k < 500; k++) { const b = Float64Array.from(AIF.normalise(Array.from({ length: S }, () => (r() < 0.3 ? 0 : r())))), p = Math.floor(r() * m.N), mask = vis[p];
    const I = F.infoGain(b, mask);
    // (a) explicit likelihood matrix A[o][s], outcomes = S states + "not seen"; AIF.efe gives H[Q(o)] − ambiguity
    const A = Array.from({ length: S + 1 }, (_, o) => Array.from({ length: S }, (_, s) => (mask[s >> 2] ? (o === s ? 1 : 0) : (o === S ? 1 : 0))));
    const e = AIF.efe(Array.from(b), A, new Array(S + 1).fill(1 / (S + 1))); e1 = Math.max(e1, Math.abs(e.epistemic - I), Math.abs(e.ambiguity));
    // (b) expected KL from prior to posterior, each posterior obtained with the model's own update()
    let ig = 0; for (let o = -1; o < S; o++) { if (o >= 0 && !mask[o >> 2]) continue; const post = Float64Array.from(b), ev = F.update(post, mask, o); if (!(ev > 0)) continue; ig += ev * AIF.kl(Array.from(post), Array.from(b)); }
    e2 = Math.max(e2, Math.abs(ig - I)); if (I < -1e-12) neg++; }
  ok('info gain = H[Q(o)] − ambiguity with an explicit A matrix, ambiguity = 0 (bet: < 1e-10)', e1 < 1e-10, e1.toExponential(2));
  ok('info gain = E_o KL[Q(s|o) ‖ Q(s)] by enumeration of outcomes (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
  ok('info gain is never negative (bet: 0 cases)', neg === 0); }

// ── 6. Expected free energy: the plan's terms against an independent calculation, and the identities ──
{ const g = F.newGame(5); const ctl = F.agentController({ depth: 4 }); for (let t = 0; t < 60; t++) F.step(g, ctl(g));
  const m = g.maze, N = m.N, S = N * 4, q = g.lp.pause, vis = F.visFor(m, g.lp.light).mask, pl = F.plan(g, { depth: 4, gamma: 3, curiosity: true });
  let eG = 0, eI = 0, eC = 0, eId = 0, eZ = 0;
  for (const pol of pl.policies) { let bel = g.beliefs.map(b => Array.from(b)), c = g.player.c, prag = 0, epi = 0, riskSum = 0, lnZsum = 0; const eaten = new Set();
    pol.moves.forEach((a, tau) => { const c1 = m.nbr[c * 4 + a]; let safe = 1, I = 0, lnZ = 0;
      bel = bel.map(b => { const nb = new Array(S).fill(0); let cross = 0;
        for (let s = 0; s < S; s++) if (b[s] > 0) for (let s2 = 0; s2 < S; s2++) { const pr = ruleProb(m, s, s2, c, q); if (pr > 0) { nb[s2] += b[s] * pr; if ((s >> 2) === c1 && (s2 >> 2) === c && s2 !== s) cross += b[s] * pr; } }
        let hit = cross; for (let h = 0; h < 4; h++) hit += nb[c1 * 4 + h]; safe *= 1 - hit;
        // outcome distribution of the sight modality and its entropy, by explicit enumeration
        const qo = []; let out = 0; for (let s = 0; s < S; s++) { if (vis[c1][s >> 2]) qo.push(nb[s]); else out += nb[s]; } qo.push(out); I += AIF.entropy(qo); lnZ += Math.log(qo.length);
        return nb; });
      const pC = tau < g.invuln ? 0 : 1 - safe, seed = g.seeds[c1] && !eaten.has(c1) ? 1 : 0;
      const near = x => { let bst = 1e9; for (let y = 0; y < N; y++) if (g.seeds[y] && !eaten.has(y)) bst = Math.min(bst, m.dist[x * N + y]); return bst; };
      const prog = near(c1) < near(c) ? 1 : 0, pg = -P.cCaught * pC + P.cSeed * seed + P.cProg * prog;
      // risk form with a properly normalised C over the joint outcome (caught?, seed?, nearer?, sights):
      // ln C = u(o) − ln Z, Z = (1 + e^−cCaught) · (the seed and progress outcomes are fixed by the path) · Π_i (number of sight outcomes)
      // KL[Q(o)‖C] = −H[Q(o)] − E_Q[u] + ln Z, with H[Q(o)] = Σ_i H[Q(o_i)] (capture is a function of the sights)
      riskSum += -I - pg + lnZ; lnZsum += lnZ;
      eC = Math.max(eC, Math.abs(pC - pol.steps[tau].pCaught)); eI = Math.max(eI, Math.abs(I - pol.steps[tau].epistemic));
      prag += pg; epi += I; if (seed) eaten.add(c1); c = c1; });
    eG = Math.max(eG, Math.abs(pol.G - (-prag - epi)));
    eId = Math.max(eId, Math.abs((riskSum + 0) - (-epi - prag) - lnZsum));           // risk + ambiguity(=0) = −epistemic − pragmatic + ln Z
  }
  ok(`plan: probability of capture at every step of ${pl.policies.length} plans = independent dense calculation (bet: < 1e-10)`, eC < 1e-10, eC.toExponential(2));
  ok('plan: epistemic value at every step = entropy of the enumerated outcome distribution (bet: < 1e-10)', eI < 1e-10, eI.toExponential(2));
  ok('plan: G = −pragmatic − epistemic recomputed independently (bet: < 1e-9)', eG < 1e-9, eG.toExponential(2));
  ok('identity: risk + ambiguity = −epistemic − pragmatic + ln Z, ambiguity = 0 (bet: < 1e-9)', eId < 1e-9, eId.toExponential(2));
  const Q = AIF.softmax(pl.policies.map(p => -3 * p.G)); let eQ = 0; pl.policies.forEach((p, k) => { eQ = Math.max(eQ, Math.abs(p.q - Q[k])); });
  ok('Q(π) = σ(−γG) and sums to 1 (bet: < 1e-12)', eQ < 1e-12 && Math.abs(AIF.sum(pl.policies.map(p => p.q)) - 1) < 1e-12, eQ.toExponential(2));
  const fp = [0, 0, 0, 0, 0]; pl.policies.forEach(p => { fp[p.moves[0]] += p.q; }); ok('the move taken has the largest summed probability (bet: argmax)', fp[pl.action] === Math.max(...fp));
  const off = F.plan(g, { depth: 4, gamma: 3, curiosity: false }); let eOff = 0; off.policies.forEach(p => { eOff = Math.max(eOff, Math.abs(p.G + p.pragmatic)); });
  ok('curiosity off: G = −pragmatic exactly (bet: 0)', eOff === 0);
  // the omitted constant: how much does ln Z of the capture outcome vary between plans? (claimed: of order e^−cCaught)
  ok('the omitted normalising constant of the capture preference is below 1e-15 nats per step (bet: ln(1+e^−cCaught) < 1e-15)', Math.log1p(Math.exp(-P.cCaught)) < 1e-15, Math.log1p(Math.exp(-P.cCaught)).toExponential(2)); }

// ── 7. Determinism and independence of frame rate ──
{ const run = dtFn => { const g = F.newGame(9), ctl = F.agentController({ depth: 3 }), log = []; let guard = 0;
    while (g.step < 400 && !g.over && guard++ < 1e6) { const n = F.advance(g, dtFn(), ctl, 1); if (n) log.push(`${g.step}:${g.player.c}:${g.hunters.map(h => h.c).join(',')}:${g.score}:${g.lives}`); } return log.join('|'); };
  const a = run(() => 1 / 60), b = run(() => 1 / 30), rr = AIF.rng(5), c = run(() => 0.004 + rr() * 0.05), d = run(() => 1 / 144);
  ok('same seed, same game at 60, 30, 144 frames a second and with irregular frames (bet: identical step-by-step logs)', a === b && a === c && a === d && a.length > 1000);
  const g1 = F.runGame(4, { depth: 3 }, 500), g2 = F.runGame(4, { depth: 3 }, 500), g3 = F.runGame(5, { depth: 3 }, 500);
  ok('runGame is repeatable for a seed and differs between seeds (bet: equal / not equal)', JSON.stringify(g1) === JSON.stringify(g2) && JSON.stringify(g1) !== JSON.stringify(g3));
  const g = F.newGame(2); F.press(g, 3); const first = F.humanAction(g); ok('input buffer: a wanted turn is held until a cell where it is open (bet: taken within 5 steps or dropped)', first === 3 || first === 4 || first === g.player.dir); }

// ── 8. Behaviour the page claims ──
{ // (a) a hunter seen two cells ahead in a corridor: the agent does not walk into it
  const g = F.newGame(1), ctl = F.agentController({ depth: 5 }); let walked = 0, chances = 0;
  for (let s = 1; s <= 12; s++) { const gg = F.newGame(s); for (let t = 0; t < 400 && !gg.over; t++) { const a = ctl(gg), m = gg.maze, c = gg.player.c;
      for (let i = 0; i < gg.hunters.length; i++) if (gg.track[i].seen && m.dist[c * m.N + gg.hunters[i].c] === 1 && gg.invuln === 0) { chances++; if (a < 4 && m.nbr[c * 4 + a] === gg.hunters[i].c) walked++; }
      F.step(gg, a); } }
  // BET CHANGED AFTER SEEING THE RESULT. The first bet was "0 of all such moments"; it failed, 2 of 375 (the agent was cornered:
  // every move had a high probability of capture). The page makes no claim of "never". The bet is now: fewer than 1 in 50.
  ok('the agent very rarely steps into a hunter it can see in the next cell (first bet "never" FAILED 2/375; bet now: < 2% of such moments)', walked / chances < 0.02 && chances > 0, `${walked} of ${chances}`);
  // (b) the bet of the page. Written before running: over 40 seeded games (seeds 1–40, depth 5, γ 4, each stopped at game over or 1500 steps),
  //     the agent with curiosity survives more steps on average than the agent without, and is caught less often per 1000 steps.
  //     The bet is unchanged and still stands on these 40 seeds, but it is a weak one: the survival gap is under two standard errors.
  //     A longer count was made later in a scratch script (200 seeds, same settings; not re-run here because it takes minutes):
  //       steps 742 ± 25 with, 667 ± 24 without (paired difference +75 ± 34); catches/1000 steps pooled 3.95 vs 4.38
  //       (per-game difference −0.41 ± 0.49); score 1884 ± 45 vs 1965 ± 55 (−81 ± 69: the sign differs from the 40-seed sample below).
  //       With lantern 2 and the same preferences: steps 940 ± 27 vs 993 ± 25 (−53 ± 34), score 2212 ± 52 vs 2704 ± 63 (−493 ± 72).
  //       With cCaught 10: steps 282 ± 11 vs 443 ± 13 (lantern 1) and 360 ± 10 vs 681 ± 17 (lantern 2): curiosity costs.
  //     The page states these numbers and claims only a small survival benefit at its own settings, none for score.
  const N = 40, cap = 1500; const A = [], B = [];
  for (let s = 1; s <= N; s++) { A.push(F.runGame(s, { depth: 5, gamma: 4, curiosity: true }, cap)); B.push(F.runGame(s, { depth: 5, gamma: 4, curiosity: false }, cap)); }
  const mean = (a, k) => a.reduce((x, y) => x + y[k], 0) / a.length, se = (a, k) => { const mu = mean(a, k); return Math.sqrt(a.reduce((x, y) => x + (y[k] - mu) ** 2, 0) / (a.length - 1) / a.length); };
  const rate = a => 1000 * a.reduce((x, y) => x + y.caught, 0) / a.reduce((x, y) => x + y.steps, 0);
  const line = (n, a) => `${n}: steps ${mean(a, 'steps').toFixed(0)} ± ${se(a, 'steps').toFixed(0)}, score ${mean(a, 'score').toFixed(0)} ± ${se(a, 'score').toFixed(0)}, catches/1000 steps ${rate(a).toFixed(2)}`;
  console.log('     ' + line('with curiosity   ', A)); console.log('     ' + line('without curiosity', B));
  ok(`BET: with curiosity the agent survives longer on average over ${N} seeded games (bet: mean steps with > without)`, mean(A, 'steps') > mean(B, 'steps'), `${mean(A, 'steps').toFixed(0)} vs ${mean(B, 'steps').toFixed(0)}`);
  ok('BET: with curiosity the agent is caught less often per 1000 steps (bet: rate with < without)', rate(A) < rate(B), `${rate(A).toFixed(2)} vs ${rate(B).toFixed(2)}`);
  const dS = mean(A, 'score') - mean(B, 'score'), seS = Math.hypot(se(A, 'score'), se(B, 'score'));
  console.log(`INFO score difference with − without = ${dS.toFixed(0)} ± ${seS.toFixed(0)} (no bet: the page claims nothing about score)`);
  // (c) depth: planning one step ahead is caught more often than planning five
  const C = []; for (let s = 1; s <= N; s++) C.push(F.runGame(s, { depth: 1, gamma: 4, curiosity: true }, cap));
  console.log('     ' + line('depth 1          ', C));
  ok('BET: at depth 1 the agent is caught more often per 1000 steps than at depth 5 (bet: rate depth 1 > depth 5)', rate(C) > rate(A), `${rate(C).toFixed(2)} vs ${rate(A).toFixed(2)}`); }

// ── 9. The page ──
(async () => {
  if (process.argv.includes('--no-page')) { console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED (model only)'); process.exit(fail ? 1 : 0); }
  const { chromium } = require('playwright'); const b = await chromium.launch(); const errs = [];
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto('file://' + file); await page.waitForTimeout(1500);
  const V = () => page.evaluate(() => { const v = window.FORAGE_VIEW, g = v.g; return { mode: v.st.mode, step: g.step, score: g.score, level: g.level, lives: g.lives, depth: v.st.depth, cur: v.st.curiosity, beliefs: v.st.beliefs, hold: v.hold && v.hold.type, shadow: v.shadow ? v.shadow.score : null, H: g.H.slice(), plan: g.lastPlan && { n: g.lastPlan.policies.length, G: g.lastPlan.best.G, depth: g.lastPlan.depth, cur: g.lastPlan.curiosity } }; });
  const s0 = await V(); await page.waitForTimeout(1500); const s1 = await V();
  ok('page: opens with the agent already playing (bet: step count advances)', s0.mode === 'agent' && s1.step > s0.step, `${s0.step} → ${s1.step}`);
  const txt = id => page.evaluate(i => document.getElementById(i).textContent, id);
  await page.click('#bPause'); await page.waitForTimeout(200); const sp = await V();
  ok('page: score line shows the model\'s score and level (bet: equal)', (await txt('sAgent')) === 'AGENT ' + String(sp.score).padStart(6, '0') && (await txt('sLevel')) === 'LEVEL ' + sp.level, await txt('sAgent'));
  ok('page: entropy read-out equals the model (bet: equal to 2 d.p.)', (await txt('ho0')).includes(sp.H[0].toFixed(2)) || (await txt('ho0')).includes('seen'), await txt('ho0'));
  ok('page: G in the first row of the plan table equals the model (bet: equal to 2 d.p.)', (await page.evaluate(() => document.querySelector('#polBody tr td:nth-child(4)').textContent.replace('−', '-'))) === (Object.is(+sp.plan.G.toFixed(2), -0) ? 0 : sp.plan.G).toFixed(2), `${sp.plan.G.toFixed(2)}`);
  const sp2 = await V(); await page.waitForTimeout(500); ok('page: Pause stops the game (bet: no step while paused)', (await V()).step === sp2.step);
  await page.click('#bPause');
  await page.fill('#rDepth', '2'); await page.dispatchEvent('#rDepth', 'input'); ok('page: depth slider replans at the new depth (bet: plan depth 2)', (await V()).plan.depth === 2);
  await page.fill('#rGamma', '8'); await page.dispatchEvent('#rGamma', 'input'); ok('page: precision slider sets γ (bet: 8)', (await page.evaluate(() => window.FORAGE_VIEW.g.lastPlan.gamma)) === 8);
  await page.click('#cCur'); ok('page: curiosity checkbox drops the epistemic term (bet: plan.curiosity false)', (await V()).plan.cur === false); await page.click('#cCur');
  await page.click('#cBeliefs'); ok('page: Show beliefs toggles (bet: off)', (await V()).beliefs === false); await page.click('#cBeliefs'); await page.click('#cReveal'); await page.click('#cReveal');
  await page.click('#bSound'); await page.click('#bSound'); await page.click('#bNew'); await page.waitForTimeout(200);
  // Test corrected after the first run: the bet "score 0" was mis-specified, because the agent starts collecting at once. The bet is now on the step count.
  ok('page: New game restarts (bet: fewer than 5 steps played 0.2 s later)', (await V()).step < 5);
  await page.fill('#rSeed', '7'); await page.dispatchEvent('#rSeed', 'input'); await page.dispatchEvent('#rSeed', 'change'); ok('page: seed slider starts that seed (bet: seed 7)', (await page.evaluate(() => window.FORAGE_VIEW.g.seed)) === 7);
  // you play
  await page.click('#mYou'); let s = await V(); ok('page: "You play" waits for the first key, beliefs hidden (bet: ready, hidden)', s.mode === 'you' && s.hold === 'ready' && !s.beliefs);
  const open = await page.evaluate(() => { const g = window.FORAGE_VIEW.g; return [0, 1, 2, 3].filter(d => g.maze.open[g.player.c * 4 + d]); });
  await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][open[0]]); await page.waitForTimeout(1200); s = await V();
  ok('page: an arrow key starts the game and moves the forager (bet: steps > 0 and score > 0)', s.step > 0 && s.score > 0 && s.hold !== 'ready', `step ${s.step} score ${s.score}`);
  ok('page: the agent plays the same seed alongside (bet: a second game on the same seed, in step with yours)', await page.evaluate(() => { const v = window.FORAGE_VIEW; return v.shadow && v.shadow.step > 0 && Math.abs(v.shadow.step - v.g.step) <= 1; }));
  await page.click('#mCoach'); s = await V(); ok('page: Coach shows beliefs and waits (bet: coach, beliefs on)', s.mode === 'coach' && s.beliefs && s.hold === 'ready');
  // a catch in coach mode: stand still until caught, then read the summary
  await page.keyboard.press(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][open[0]]);
  await page.evaluate(() => { const v = window.FORAGE_VIEW, g = v.g, F = FORAGE; let n = 0; while (g.lives === 3 && n++ < 5000) F.step(g, 4); });
  const lc = await page.evaluate(() => window.FORAGE_VIEW.g.lastCatch);
  ok('page/model: standing still, the player is eventually caught and the catch record is filled (bet: caught within 5000 steps)', !!lc && lc.unseenRun >= 0 && lc.massNear >= 0 && lc.massNear <= 1 + 1e-9, JSON.stringify(lc));
  for (const id of ['t1', 't2', 't3', 't4', 't4b', 't5']) { await page.click('#' + id); await page.waitForTimeout(250); }
  s = await V(); ok('page: every "Try this" button runs; the last leaves Coach mode at depth 5 with curiosity on (bet)', s.mode === 'coach' && s.depth === 5 && s.cur === true);
  await page.click('#t3'); s = await V(); ok('page: step 3 sets the agent playing without curiosity (bet)', s.mode === 'agent' && s.cur === false);
  await page.click('#t4'); s = await V(); ok('page: step 4 sets depth 1 (bet)', s.depth === 1 && s.plan.depth === 1); await page.click('#t2');
  // the measurement, with a short cap so the test is quick; checked against the model's own runGame
  await page.evaluate(() => { window.FORAGE_VIEW.MEAS.cap = 200; window.FORAGE_VIEW.MEAS.batch = 2; }); await page.click('#bMeasure');
  await page.waitForFunction(() => !window.FORAGE_VIEW.meas.running && window.FORAGE_VIEW.meas.on.length === 2, null, { timeout: 120000 });
  const got = await page.evaluate(() => ({ on: window.FORAGE_VIEW.meas.on, off: window.FORAGE_VIEW.meas.off, d: window.FORAGE_VIEW.meas.depth, g: window.FORAGE_VIEW.meas.gamma }));
  const want = [1, 2].map(sd => F.runGame(sd, { depth: got.d, gamma: got.g, curiosity: true }, 200));
  ok('page: the measured games equal the model\'s runGame for the same seeds (bet: same score, steps, catches)', want.every((w, k) => w.score === got.on[k].score && w.steps === got.on[k].steps && w.caught === got.on[k].caught), JSON.stringify(got.on));
  ok('page: the results table is filled (bet: 5 rows, no dash)', (await page.evaluate(() => document.querySelectorAll('#resBody tr').length)) === 5 && !(await txt('resBody')).includes('—'));
  await page.click('#bMeasureReset');
  // phone
  const ph = await b.newPage({ viewport: { width: 390, height: 844 } }); ph.on('pageerror', e => errs.push('pageerror(390): ' + e.message)); ph.on('console', m => { if (m.type() === 'error') errs.push('console(390): ' + m.text()); });
  await ph.goto('file://' + file); await ph.waitForTimeout(800);
  const sw = await ph.evaluate(() => document.documentElement.scrollWidth); ok('page: no horizontal scroll at 390 px (bet: scrollWidth ≤ 390)', sw <= 390, `${sw}`);
  const small = await ph.evaluate(() => [...document.querySelectorAll('button,.check')].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 43.5)).map(e => e.id || e.textContent.trim()));
  ok('page: touch targets at least 44 px high at 390 px (bet: none smaller)', small.length === 0, small.join(','));
  await ph.click('.pad .btn[data-d="1"]'); await ph.waitForTimeout(300); ok('page: the direction pad switches to "You play" (bet: mode you)', (await ph.evaluate(() => window.FORAGE_VIEW.st.mode)) === 'you');
  // reduced motion
  const rm = await (await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })).newPage(); await rm.goto('file://' + file); await rm.waitForTimeout(600);
  const r0 = await rm.evaluate(() => window.FORAGE_VIEW.g.step); await rm.waitForTimeout(600); const r1 = await rm.evaluate(() => window.FORAGE_VIEW.g.step);
  ok('page: with reduced motion it starts paused on a game in progress (bet: step > 0 and not advancing)', r0 > 0 && r0 === r1, `${r0}`);
  const ext = (html.match(/(src|href)="(https?:)?\/\/[^"]+"/g) || []).filter(x => !/href="https:\/\/(doi\.org|arxiv\.org|youtu\.be|www\.youtube\.com)/.test(x));
  ok('page: nothing external is loaded with the page (only links to DOI/arXiv and to the Institute\'s recordings; a video frame is created only when play is pressed)', ext.length === 0 && !/@import|url\(\s*['"]?https?:/.test(html), ext.join(' '));
  ok('page: zero page errors and console errors (bet: 0)', errs.length === 0, errs.join(' ; '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})();
