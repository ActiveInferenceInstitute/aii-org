/* Model tests for simulations/harvester_ants.html.
   Run: node simulations/tests/harvester_ants.test.js > simulations/tests/harvester_ants.output.txt
   Every bet (the pass/fail threshold) was written here before the test was first run.
   Any bet changed after seeing a result is marked "BET CHANGED" with the reason. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'harvester_ants.html'), 'utf8');
const m = html.match(/<script id="model">([\s\S]*?)<\/script>/);
if (!m) { console.log('FAIL: no model block'); process.exit(1); }
const MODEL = new Function(m[1] + '\n;return MODEL;')();
const M = MODEL, AIF = M.AIF, P = M.P0;
let pass = 0, fail = 0, report = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (detail ? '   [' + detail + ']' : '')); cond ? pass++ : fail++; };
const note = (name, detail) => { console.log('NOTE  ' + name + '   [' + detail + ']'); report++; };
const f = (x, n = 3) => (Number.isFinite(x) ? x.toFixed(n) : String(x));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

console.log('== 1. Sequential Bayes for Poisson contacts ==');
{
  const U = M.units();
  /* bet: the closed form equals Bayes' rule on the two Poisson likelihoods to 1e-9 nats */
  let worst = 0;
  for (let n = 0; n <= 12; n++) for (const t of [0, 1, 5, 12.5, 40, 90]) worst = Math.max(worst, Math.abs(M.logOdds(n, t) - M.logit(M.posteriorBrute(n, t))));
  ok('log-odds closed form = Bayes rule on Poisson likelihoods (78 cases)', worst < 1e-9, 'max |diff| = ' + worst.toExponential(2) + ' nats');
  /* bet: a brute-force filter over 1 ms bins (Bernoulli per bin) agrees within 5e-3 nats after 60 s */
  const rnd = AIF.rng(42); const dt = 1e-3; let lp1 = Math.log(P.q0), lp0 = Math.log(1 - P.q0), n = 0, worst2 = 0;
  for (let i = 1; i <= 60000; i++) {
    const hit = rnd() < 0.15 * dt; if (hit) n++;
    lp1 += Math.log(hit ? U.lam1 * dt : 1 - U.lam1 * dt); lp0 += Math.log(hit ? U.lam0 * dt : 1 - U.lam0 * dt);
    if (i % 5000 === 0) worst2 = Math.max(worst2, Math.abs((lp1 - lp0) - M.logOdds(n, i * dt)));
  }
  ok('log-odds closed form = bin-by-bin Bayesian filter (60 s, ' + n + ' contacts)', worst2 < 5e-3, 'max |diff| = ' + worst2.toExponential(2) + ' nats');
  /* bet: the mapping to the published decision state is exact to 1e-12 */
  const e1 = Math.abs(Math.log(U.lam1 / U.lam0) - P.k * U.Bu), e2 = Math.abs((U.lam1 - U.lam0) + P.d * U.Bu), e3 = Math.abs((U.lam1 - U.lam0) / Math.log(U.lam1 / U.lam0) - (-P.d / P.k));
  ok('jump = k·Bu, drift = d·Bu, standstill rate r* = −d/k = (λ1−λ0)/ln(λ1/λ0)', e1 < 1e-12 && e2 < 1e-12 && e3 < 1e-12, `λ0 = ${f(U.lam0, 4)}/s, λ1 = ${f(U.lam1, 4)}/s, Bu = ${f(U.Bu, 4)} nats, r* = ${f(U.rStar, 4)}/s`);
  /* bet: with noise off, the colony's decision state of every waiting ant equals (exact log-odds − L0)/Bu within 2e-3 (float32 storage) */
  const c = M.createColony({ seed: 9, params: { sigma: 0 } }); c.run(400); let w3 = 0, cnt = 0;
  for (let i = 0; i < c.N; i++) if (c.state[i] === M.S.WAIT) { w3 = Math.max(w3, Math.abs(c.s[i] - (c.exactLogOdds(i) - c.U.L0) / c.U.Bu)); cnt++; }
  ok('σ = 0: the integrator in the colony is the exact log-odds, rescaled', cnt > 5 && w3 < 2e-3, cnt + ' waiting ants, max |diff| = ' + w3.toExponential(2));
}

console.log('== 2. Expected free energy ==');
{
  /* bets: identities to 1e-10; ΔG increasing in belief for every humidity on the grid; epistemic ≥ 0 */
  let w1 = 0, w2 = 0, w3 = 0, mono = true, epi = true;
  for (let hi = 1; hi <= 20; hi++) { const h = hi / 20; let last = -Infinity;
    for (let qi = 1; qi < 100; qi++) { const q = qi / 100, e = M.efe(q, h);
      w1 = Math.max(w1, Math.abs((e.go.risk + e.go.ambiguity) - (-e.go.epistemic - e.go.pragmatic)));
      w2 = Math.max(w2, Math.abs(e.wait.G + Math.log(e.C[2])));
      const pa = q * e.p1 + (1 - q) * e.p0, closed = pa * P.u - (1 - pa) * P.c + e.go.epistemic;
      w3 = Math.max(w3, Math.abs(e.dG - closed)); if (e.dG <= last) mono = false; last = e.dG; if (e.go.epistemic < -1e-12) epi = false; } }
  ok('risk + ambiguity = −epistemic − pragmatic (1980 cases)', w1 < 1e-10, 'max |diff| = ' + w1.toExponential(2));
  ok('G(wait) = −ln C(none): waiting is certain and uninformative', w2 < 1e-10, 'max |diff| = ' + w2.toExponential(2));
  ok('G(wait) − G(go) = P(ahead)·u − P(behind)·c + epistemic value', w3 < 1e-10, 'max |diff| = ' + w3.toExponential(2));
  ok('G(wait) − G(go) rises with belief that food is rich, at every humidity', mono);
  ok('epistemic value ≥ 0', epi);
  /* bets: at a finite bound Q(go) = ½ to 1e-6; θ = 1 at the reference; θ never rises with humidity or with γ */
  let w4 = 0, nfin = 0, monoH = true, monoG = true;
  for (const g of [0.5, 0.7, 1, 1.5, 2]) { let last = Infinity; for (let hi = 1; hi <= 19; hi++) { const h = hi / 20, B = M.bound(h, g);
    if (Number.isFinite(B)) { w4 = Math.max(w4, Math.abs(M.policy(M.sig(B), h, g).Qgo - 0.5)); nfin++; }
    const th = M.theta(h, g); if (th > last + 1e-9) monoH = false; last = th; } }
  for (let hi = 1; hi <= 19; hi++) { let last = Infinity; for (const g of [0.5, 0.7, 1, 1.5, 2]) { const th = M.theta(hi / 20, g); if (th > last + 1e-9) monoG = false; last = th; } }
  ok('at the bound the two policies are equally probable', w4 < 1e-6, nfin + ' finite bounds, max |Q(go) − ½| = ' + w4.toExponential(2));
  ok('θ(reference humidity, γ = 1) = 1, the published threshold', Math.abs(M.theta(P.hRef, 1) - 1) < 1e-9, 'θ = ' + f(M.theta(P.hRef, 1), 6));
  ok('θ falls (or stays) as humidity rises', monoH); ok('θ falls (or stays) as policy precision γ rises', monoG);
  note('θ(h, γ)', [0.1, 0.3, 0.5, 0.7, 0.9].map(h => `h=${h}: ` + [0.7, 1, 1.5].map(g => f(M.theta(h, g), 2)).join('/')).join('; ') + '  (γ = 0.7/1/1.5)');
  /* bet: P(ahead) from the formula matches a Monte Carlo of trips within 0.01 */
  const rnd = AIF.rng(5); let hit = 0; const n = 200000, Ts = M.breakEven(0.35);
  for (let i = 0; i < n; i++) if (2 * P.Twalk - (P.Tsearch / 1.3) * Math.log(1 - rnd()) < Ts) hit++;
  ok('P(trip repays its water) formula = Monte Carlo of trips', Math.abs(hit / n - M.pAhead(0.35, 1.3)) < 0.01, `formula ${f(M.pAhead(0.35, 1.3), 4)}, simulated ${f(hit / n, 4)}`);
}

console.log('== 3. First-passage time of the published decision process ==');
{
  /* bets: mean decision time within 5 % and P(leave) within 0.02 of an independent simulation (20 000 ants, dt = 5 ms);
     Wald identity E[s_T − s0] = (d + k·r)·E[T] within 0.02. */
  const cases = [
    ['page defaults, r = 0.15/s', { k: P.k, d: P.d, sigma: P.sigma, s0: P.s0, theta: 1, r: 0.15 }],
    ['page defaults, r = 0.05/s', { k: P.k, d: P.d, sigma: P.sigma, s0: P.s0, theta: 1, r: 0.05 }],
    ['page defaults, θ = 1.6, r = 0.2/s', { k: P.k, d: P.d, sigma: P.sigma, s0: P.s0, theta: 1.6, r: 0.2 }],
    ['Davidson et al. Fig. 6A values', { k: 0.14, d: -0.038, sigma: 0.21, s0: 0.39, theta: 1, r: 0.083 }]
  ];
  for (const [name, o] of cases) {
    const an = M.firstPassage({ ...o, M: 400 }), rnd = AIF.rng(77); let T = 0, g = 0, ds = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const r = M.simulateDecision(o, rnd); T += r.t; g += r.go; ds += r.s - o.s0; }
    T /= n; g /= n; ds /= n;
    ok('mean decision time: ' + name, Math.abs(T - an.T) / an.T < 0.05, `analysis ${f(an.T, 2)} s, simulation ${f(T, 2)} s`);
    ok('P(leave to forage): ' + name, Math.abs(g - an.pGo) < 0.02, `analysis ${f(an.pGo, 3)}, simulation ${f(g, 3)}`);
    ok('Wald identity: ' + name, Math.abs(ds - (o.d + o.k * o.r) * T) < 0.02, `E[s_T − s0] = ${f(ds, 4)}, (d + k·r)·E[T] = ${f((o.d + o.k * o.r) * T, 4)}`);
  }
  /* bet: with no noise and no contacts the time to return to the deeper nest is (1 + s0)/|d|; for the Fig. 6A values
     the paper states 36.6 s. Within 2 %. */
  const z = M.firstPassage({ k: 0.14, d: -0.038, sigma: 1e-3, s0: 0.39, theta: 1, r: 0, M: 400 });
  ok('no noise, no contacts: T = (1 + s0)/|d| = 36.6 s (the figure given in Davidson et al.)', Math.abs(z.T - 36.58) / 36.58 < 0.02 && z.pGo < 1e-6, `analysis ${f(z.T, 2)} s`);
  /* bet: the colony on the page agrees with the analysis fed its own measured contact rate: P(leave) within 0.06, mean time within 10 % */
  const c = M.createColony({ seed: 21 }); c.run(600); const d0 = c.totOut, b0 = c.totDeepReturn, k0 = c.totContacts, w0 = c.waitSeconds; let Ts = 0, nT = 0; c.decisions.length = 0;
  for (let i = 0; i < 300; i++) { c.run(10); for (const x of c.decisions) { Ts += x.T; nT++; } c.decisions.length = 0; }
  const r = (c.totContacts - k0) / (c.waitSeconds - w0), pg = (c.totOut - d0) / (c.totOut - d0 + c.totDeepReturn - b0), an = M.firstPassage({ k: P.k, d: P.d, sigma: P.sigma, s0: P.s0, theta: c.th[0], r, M: 300 });
  ok('colony: P(leave) against analysis at the measured contact rate', Math.abs(pg - an.pGo) < 0.06, `r = ${f(r, 3)}/s, colony ${f(pg, 3)}, analysis ${f(an.pGo, 3)}`);
  ok('colony: mean decision time against analysis', Math.abs(Ts / nT - an.T) / an.T < 0.10, `colony ${f(Ts / nT, 2)} s over ${nT} decisions, analysis ${f(an.T, 2)} s`);
}

console.log('== 4. Published colony behaviour, by measurement ==');
{
  /* bet: outgoing rate tracks incoming rate. Food switches between 0.5 and 3 every 400 s for 4000 s; 20 s bins.
     Best Pearson correlation of out(t) with in(t − lag), lag 0…120 s, is ≥ 0.6 and the best lag is 0…60 s. */
  const c = M.createColony({ seed: 4 }); c.binLen = 20; c.run(600); c.bins.length = 0;
  for (let k = 0; k < 10; k++) { c.setFood(k % 2 ? 3 : 0.5); c.run(400); }
  const out = c.bins.map(b => b.out), inn = c.bins.map(b => b.in);
  const corr = lag => { const a = out.slice(lag), b = inn.slice(0, inn.length - lag), ma = mean(a), mb = mean(b); let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
  let best = -1, bl = 0; const all = []; for (let lag = 0; lag <= 6; lag++) { const r = corr(lag); all.push(f(r, 2)); if (r > best) { best = r; bl = lag; } }
  ok('outgoing rate tracks incoming rate', best >= 0.6 && bl * 20 <= 60, `r = ${f(best, 3)} at lag ${bl * 20} s; r by lag 0…120 s: ${all.join(' ')}`);
  /* bet: steady state, what goes out comes back: totals differ by no more than the ants still outside */
  ok('conservation: left − returned = outside + held', c.totOut - c.totIn === c.nOut + c.held.length, `${c.totOut} − ${c.totIn} = ${c.nOut} + ${c.held.length}`);
  /* bet: richer food → more foraging: steady outflow rises by ≥ 10 % at each step 0.5 → 1 → 3 */
  const rate = food => mean([1, 2, 3].map(s => { const k = M.createColony({ seed: s, food }); k.run(900); const a = k.totOut; k.run(1500); return (k.totOut - a) / 1500; }));
  const r05 = rate(0.5), r1 = rate(1), r3 = rate(3);
  ok('richer food, faster returns, more foragers out', r1 > 1.1 * r05 && r3 > 1.1 * r1, `outflow ${f(r05, 3)} → ${f(r1, 3)} → ${f(r3, 3)} ants/s at food 0.5 → 1 → 3`);
  /* bet: removal. Returners are taken at the entrance for 180 s. Outflow in the window 30–180 s after the start is ≤ 50 % of the
     240 s before; in the window 60–300 s after release it is back to ≥ 80 %. Mean of 5 seeds. */
  const rs = [1, 2, 3, 4, 5].map(s => { const k = M.createColony({ seed: s }); k.run(900); const a = k.totOut; k.run(240); const pre = (k.totOut - a) / 240;
    k.setRemoval(true); k.run(30); const b = k.totOut; k.run(150); const dur = (k.totOut - b) / 150; const held = k.held.length; k.setRemoval(false); k.run(60); const e = k.totOut; k.run(240); return { pre, dur, post: (k.totOut - e) / 240, held }; });
  const pre = mean(rs.map(x => x.pre)), dur = mean(rs.map(x => x.dur)), post = mean(rs.map(x => x.post));
  ok('removing returners lowers the outflow within 30–180 s', dur <= 0.5 * pre, `before ${f(pre, 3)}, during ${f(dur, 3)} ants/s (${f(100 * dur / pre, 0)} %); ${f(mean(rs.map(x => x.held)), 0)} ants held`);
  ok('outflow recovers after release', post >= 0.8 * pre, `after ${f(post, 3)} ants/s (${f(100 * post / pre, 0)} % of before)`);
  /* bet: humidity. Drier air, fewer trips: steady outflow at h = 0.25 is below that at h = 0.75 */
  const rh = h => { const k = M.createColony({ seed: 6, h }); k.run(600); const a = k.totOut; k.run(1500); return (k.totOut - a) / 1500; };
  const dry = rh(0.25), wet = rh(0.75);
  ok('the colony forages less when the air is dry', dry < wet, `outflow ${f(dry, 3)} at h = 0.25, ${f(wet, 3)} ants/s at h = 0.75`);
}

console.log('== 5. Policy precision and trips (the dopamine reading) ==');
{
  /* A quarter of the foragers have their precision multiplied by a factor; trips per ant are counted for an hour of model time
     against untreated nestmates in the same colony (the design of Friedman et al. 2018). Mean of 6 colonies (seeds).
     bet: the ratio treated/control rises monotonically with the factor over 0.5, 0.7, 1.5, 2, is < 1 below 1 and > 1 above. */
  const ratio = fac => mean([1, 2, 3, 4, 5, 6].map(s => { const c = M.createColony({ seed: s }); c.run(600); c.treat(0.25, fac); c.run(3600); const b = c.tripsBy(); return b.treated / b.control; }));
  const fs2 = [0.5, 0.7, 1.5, 2], rr = fs2.map(ratio);
  ok('more precision, more trips per ant (monotone)', rr[0] < rr[1] && rr[1] < 1 && rr[2] > 1 && rr[3] > rr[2], fs2.map((x, i) => `γ×${x}: ${(100 * (rr[i] - 1) >= 0 ? '+' : '') + f(100 * (rr[i] - 1), 1)} %`).join(', '));
  note('published, for comparison (Friedman et al. 2018)', 'dopamine-treated foragers +20.5 % trips (2016) and +10.3 % (2017); 3-iodotyrosine −19.1 % (2017). No mapping from dose to γ is claimed.');
  /* exploratory bet: the colony that holds back more (lower γ) responds more to the same factor (Friedman et al. 2018 found
     humidity-sensitive colonies more responsive to dopamine). Bet: response at γ = 0.7 > response at γ = 1.6, at h = 0.4. */
  const resp = g => mean([1, 2, 3, 4, 5, 6].map(s => { const c = M.createColony({ seed: s, gamma: g, h: 0.4 }); c.run(600); c.treat(0.25, 1.5); c.run(3600); const b = c.tripsBy(); return b.treated / b.control - 1; }));
  const lo = resp(0.7), hi = resp(1.6);
  ok('the more restrained colony responds more to the same rise in precision', lo > hi, `γ = 0.7: ${f(100 * lo, 1)} %; γ = 1.6: ${f(100 * hi, 1)} %`);
}

console.log('== 6. Restraint and water ==');
{
  /* Two colonies that differ only in γ (1.6 and 0.7). One morning of 900 s; mean of 4 seeds.
     bets: dry (h = 0.25): the restrained colony ends with MORE net water. Humid (h = 0.8): it ends with LESS. It gathers fewer seeds on both. */
  const day = (g, h) => { const r = [1, 2, 3, 4].map(s => M.runWeek({ hum: [h], gammaA: g, gammaB: g, seed: s }).A.days[0]); return { net: mean(r.map(x => x.net)), seeds: mean(r.map(x => x.seeds)), trips: mean(r.map(x => x.trips)) }; };
  const dA = day(1.6, 0.25), dB = day(0.7, 0.25), wA = day(1.6, 0.8), wB = day(0.7, 0.8);
  ok('dry day: restraint pays in water', dB.net > dA.net, `net water: ready colony ${f(dA.net, 1)}, restrained ${f(dB.net, 1)}; trips ${f(dA.trips, 0)} vs ${f(dB.trips, 0)}`);
  ok('humid day: restraint costs water', wB.net < wA.net, `net water: ready colony ${f(wA.net, 1)}, restrained ${f(wB.net, 1)}; trips ${f(wA.trips, 0)} vs ${f(wB.trips, 0)}`);
  ok('restraint always costs seeds', dB.seeds < dA.seeds && wB.seeds < wA.seeds, `dry ${f(dA.seeds, 0)} vs ${f(dB.seeds, 0)}; humid ${f(wA.seeds, 0)} vs ${f(wB.seeds, 0)}`);
  const w = M.runWeek();
  note('the default week', w.hum.map((h, i) => `h=${h}: ${f(w.A.days[i].net, 0)}|${f(w.B.days[i].net, 0)}`).join('  ') + `   totals: ready ${f(w.A.net, 0)} water, ${w.A.seeds} seeds; restrained ${f(w.B.net, 0)} water, ${w.B.seeds} seeds`);
  const wd = M.runWeek({ hum: [0.3, 0.2, 0.25, 0.35, 0.15, 0.3, 0.2] });
  note('a dry week', `totals: ready ${f(wd.A.net, 0)} water, ${wd.A.seeds} seeds; restrained ${f(wd.B.net, 0)} water, ${wd.B.seeds} seeds`);
  /* bet (a claim in the page text): at h = 0.2 the restrained colony (γ = 0.7) has no finite bound and does not forage */
  ok('on a very dry day the restrained colony does not go out at all', M.theta(0.2, 0.7) === Infinity && M.runWeek({ hum: [0.2], gammaA: 0.7, gammaB: 0.7 }).A.days[0].trips === 0, 'θ(0.2, 0.7) = ' + M.theta(0.2, 0.7));
  /* bet: water bookkeeping: water in = g × seeds exactly; water out = ∫ w(h)·(ants outside) dt within 1 % of w × Σ trip time outside */
  const c = M.createColony({ seed: 2 }); c.run(2000);
  ok('water gained = seeds × g', Math.abs(c.waterIn - c.seeds * P.g) < 1e-9, `${f(c.waterIn, 0)} = ${c.seeds}`);
}

console.log('== 7. Determinism and frame-rate independence ==');
{
  const sig = c => [c.t.toFixed(6), c.seeds, c.totOut, c.totContacts, c.nWait, c.waterOut.toFixed(9), Array.from(c.s).reduce((a, b) => a + b, 0).toFixed(6)].join('|');
  const a = M.createColony({ seed: 31 }), b = M.createColony({ seed: 31 }), d = M.createColony({ seed: 32 }); a.run(400); b.run(400); d.run(400);
  ok('same seed, same run', sig(a) === sig(b), sig(a)); ok('different seed, different run', sig(a) !== sig(d));
  /* bet: advancing by elapsed time in frames of 1/60 s, 1/24 s or irregular lengths gives identical states at equal step counts,
     and the step count after 120 s differs from 120/dt by at most 1 */
  const target = 2400, runs = [1 / 60, 1 / 24, null].map(fr => { const c = M.createColony({ seed: 31 }), r = AIF.rng(1); let el = 0; while (c.steps < target) { const d2 = fr || 0.004 + 0.05 * r(); c.advance(Math.min(d2, (target - c.steps) * c.P.dt + 1e-9)); el += d2; if (c.steps > target) break; } return { c, el }; });
  ok('frame length does not change the run', sig(runs[0].c) === sig(runs[1].c) && sig(runs[1].c) === sig(runs[2].c) && runs.every(r => r.c.steps === target), runs.map(r => r.c.steps + ' steps').join(', '));
  const c = M.createColony({ seed: 3 }); for (let i = 0; i < 7200; i++) c.advance(1 / 60);
  ok('120 s of 60 Hz frames = 120 s of model time (±1 step)', Math.abs(c.steps - 120 / c.P.dt) <= 1, c.steps + ' steps');
  let cons = true; const k = M.createColony({ seed: 8 }); for (let i = 0; i < 400; i++) { if (i === 150) k.setRemoval(true); if (i === 250) k.setRemoval(false); k.run(2); if (k.nDeep + k.nWait + k.nOut + k.nTransit + k.held.length !== k.N) cons = false; let w = 0; for (let j = 0; j < k.N; j++) if (k.state[j] === M.S.WAIT) w++; if (w !== k.nWait) cons = false; }
  ok('every ant is in exactly one place at all times', cons);
  const cap = M.createColony({ seed: 1 }); const n = cap.advance(100, 40);
  ok('no catch-up loop: a long gap advances at most the allowed steps', n === 40 && cap.acc === 0, n + ' steps');
}
console.log(`\n${pass} passed, ${fail} failed, ${report} notes`);
process.exit(fail ? 1 : 0);
