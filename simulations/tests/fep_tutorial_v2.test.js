/* Tests for simulations/fep_tutorial_v2.html.
   Part 1 evaluates the <script id="model"> block under Node and checks the mathematics.
   Part 2 loads the page in Chromium and checks the page against the model.
   Every bet (threshold) below was written before the test was first run. Run: node simulations/tests/fep_tutorial_v2.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '..', 'fep_tutorial_v2.html');
const html = fs.readFileSync(FILE, 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, console }; vm.createContext(sandbox); vm.runInContext(src, sandbox);
const M = sandbox.module.exports, AIF = M.AIF;
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { (ok ? pass++ : fail++); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); };
const close = (a, b, tol) => Math.abs(a - b) <= tol;

/* ── 1. The tables ── */
{
  const { A, B, C } = M.build(M.DEFAULTS);
  const colSums = Mx => Mx[0].map((_, j) => AIF.sum(AIF.col(Mx, j)));
  check('A: every column sums to 1 (bet: within 1e-12)', colSums(A).every(x => close(x, 1, 1e-12)));
  check('B(u): every column sums to 1 for all three actions (1e-12)', B.every(Bu => colSums(Bu).every(x => close(x, 1, 1e-12))));
  check('C sums to 1 and eating is the most preferred, glare the least', close(AIF.sum(C), 1, 1e-12) && C[3] === Math.max(...C) && C[4] === Math.min(...C));
  check('A is 5 × 18, B is 3 × 18 × 18', A.length === 5 && A[0].length === 18 && B.length === 3 && B[0].length === 18 && B[0][0].length === 18);
  const amb = M.ambiguityByState(A), murky = [0, 1, 2].map(k => M.stateIndex(M.MURKY, k));
  const maxOther = Math.max(...amb.filter((_, s) => !murky.includes(s)));
  check('Murky zone has the highest ambiguity: every Silt state exceeds every other state (bet: margin > 0.1 nats)', Math.min(...murky.map(s => amb[s])) > maxOther + 0.1, `silt min ${Math.min(...murky.map(s => amb[s])).toFixed(3)}, others max ${maxOther.toFixed(3)}`);
  check('Silt ambiguity is close to ln 3 (bet: within 0.02)', murky.every(s => close(amb[s], Math.log(3), 0.02)));
  check('Scent is informative near food: P(strong | distance 1) > 0.5 > P(strong | distance 3)', M.SCENT[1][2] > 0.5 && M.SCENT[3][2] < 0.5);
}

/* ── 2. Free energy identities, along a run ── */
{
  const sim = M.create({ seed: 5 }); let worstF = 0, worstG = 0, worstBound = Infinity, worstPost = 0;
  for (let t = 0; t < 60; t++) {
    for (const lam of [0, 0.2, 0.5, 0.8, 1]) { const fe = sim.freeEnergyOf(lam);
      if (Number.isFinite(fe.F)) { worstF = Math.max(worstF, Math.abs((fe.complexity - fe.accuracy) - (fe.divergence + fe.surprise))); worstBound = Math.min(worstBound, fe.F - fe.surprise); } }
    worstPost = Math.max(worstPost, Math.abs(sim.vfe.F - sim.bayes.surprise));
    for (const e of sim.evals) { worstG = Math.max(worstG, Math.abs((e.risk + e.ambiguity) - (-e.epistemic - e.pragmatic)));
      for (const st of e.steps) worstG = Math.max(worstG, Math.abs((st.risk + st.ambiguity) - (-st.epistemic - st.pragmatic))); }
    sim.act();
  }
  check('F: complexity − accuracy = divergence + surprise (bet: 1e-10)', worstF < 1e-10, worstF.toExponential(2));
  check('F ≥ −ln P(o) for displaced beliefs (bet: F − surprise ≥ −1e-12)', worstBound >= -1e-12, worstBound.toExponential(2));
  check('F = −ln P(o) at the exact posterior (bet: 1e-10)', worstPost < 1e-10, worstPost.toExponential(2));
  check('G: risk + ambiguity = −epistemic − pragmatic, per policy and per step (bet: 1e-10)', worstG < 1e-10, worstG.toExponential(2));
  const s2 = M.create({ seed: 5 }); const f0 = s2.freeEnergyOf(0).F, fs_ = [0.25, 0.5, 0.75, 1].map(l => s2.freeEnergyOf(l).F);
  check('Dragging Q towards the prior raises F monotonically (first moment, seed 5)', fs_.every((f, i) => f > (i ? fs_[i - 1] : f0)), [f0, ...fs_].map(x => x.toFixed(3)).join(' < '));
  check('sim.identityGap is what the page prints and is below 1e-12', s2.identityGap < 1e-12, s2.identityGap.toExponential(1));
}

/* ── 3. Filtering equals brute-force enumeration of the joint ── */
{
  const sim = M.create({ seed: 9, params: { foodMove: 0.2, mode: 'sample' } });
  for (let t = 0; t < 3; t++) sim.act();
  const obs = sim.obsLog, acts = sim.actLog, T = obs.length, n = M.nS, post = new Array(n).fill(0);
  const rec = (t, s, p) => { p *= sim.A[obs[t]][s]; if (p === 0) return; if (t === T - 1) { post[s] += p; return; } for (let s2 = 0; s2 < n; s2++) { const tr = sim.B[acts[t]][s2][s]; if (tr > 0) rec(t + 1, s2, p * tr); } };
  for (let s = 0; s < n; s++) if (sim.D[s] > 0) rec(0, s, sim.D[s]);
  const z = AIF.sum(post), bf = post.map(x => x / z), err = Math.max(...bf.map((x, i) => Math.abs(x - sim.post[i])));
  check('Belief after 4 outcomes and 3 actions equals brute-force sum over all state sequences (bet: 1e-12)', err < 1e-12, err.toExponential(2));
  const flt = AIF.filter(sim.D, sim.A, sim.B, obs, acts), err2 = Math.max(...flt[T - 1].posterior.map((x, i) => Math.abs(x - sim.post[i])));
  check('…and equals AIF.filter (bet: 1e-12)', err2 < 1e-12, err2.toExponential(2));
}

/* ── 4. Behaviour the page claims ── */
const pathOf = (sim, n) => { const p = [M.locOf(sim.sTrue)]; for (let i = 0; i < n; i++) { sim.act(); p.push(M.locOf(sim.sTrue)); } return p; };
{
  /* flat preferences: G is ordered by epistemic value alone */
  let ok = true, okAct = true;
  for (const seed of [1, 2, 3, 4, 5]) for (const h of [1, 2, 3]) { const sim = M.create({ seed, params: { horizon: h, eatPref: 0, aversion: 0 } });
    for (let t = 0; t < 12; t++) { const epi = sim.evals.map(e => e.epistemic), best = sim.best; if (epi[best] < Math.max(...epi) - 1e-9) ok = false;
      const quEpi = [0, 1, 2].map(u => Math.max(...epi.filter((_, i) => sim.policies[i][0] === u)));
      const prag = sim.evals.map(e => e.pragmatic); if (Math.max(...prag) - Math.min(...prag) > 1e-9) ok = false;
      if (sim.policies[best][0] !== M.argmaxFirst(quEpi) && Math.abs(quEpi[sim.policies[best][0]] - Math.max(...quEpi)) > 1e-9) okAct = false; sim.act(); } }
  check('Flat preferences: pragmatic value is equal across policies and the best policy has the highest epistemic value (5 seeds × H 1–3 × 12 steps)', ok);
  check('Flat preferences: the first move of the best policy is the most informative available', okAct);
  const s = M.create({ seed: 21, params: { eatPref: 0, aversion: 0 } }), p = pathOf(s, 4);
  check('Flat preferences (challenge set-up, seed 21): the fish crosses the Shallows to the patches within 2 moves', p[1] === 1 && p[2] === 2, p.join(','));
}
{
  const known = k => M.create({ seed: 3, loc: 0, food: k, foodPrior: [0, 1, 2].map(i => +(i === k)), params: { foodMove: 0 } });
  const p0 = pathOf(known(0), 3), p1 = pathOf(known(1), 4), p2 = pathOf(known(2), 3);
  check('Known food at Patch 1: straight there, across the Shallows (0,1,2,2)', p0.join() === '0,1,2,2', p0.join(','));
  check('Known food at Patch 3: straight there, through the Silt (0,5,4,4)', p2.join() === '0,5,4,4', p2.join(','));
  check('Known food at Patch 2 (equal distance both ways): goes round the Shallows through the Silt (0,5,4,3,3)', p1.join() === '0,5,4,3,3', p1.join(','));
  const s = known(1); s.set('horizon', 1); const ph = pathOf(s, 6);
  check('Same, with horizon 1: the fish never leaves the Reeds', ph.every(l => l === 0), ph.join(','));
}
{
  let eats1 = 0, eats3 = 0, viaSilt = true;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 21]) { const a = M.create({ seed, params: { horizon: 1 } }); pathOf(a, 60); eats1 += a.eats; const b = M.create({ seed }); const p = pathOf(b, 60); eats3 += b.eats; if (p[1] !== 5 || p[2] !== 4) viaSilt = false; }
  check('Horizon 1, default preferences: no meals in 60 steps, for 9 seeds (bet: total = 0)', eats1 === 0, `total ${eats1}`);
  check('Horizon 3 (default): at least 25 meals per 60 steps on average over 9 seeds', eats3 / 9 >= 25, `mean ${(eats3 / 9).toFixed(1)}`);
  check('Default: the fish sets off through the Silt, round the Shallows, for all 9 seeds', viaSilt);
  let e0 = 0, e2 = 0; for (const seed of [1, 2, 3, 4, 5, 21]) { const a = M.create({ seed, params: { gamma: 0, mode: 'sample' } }); pathOf(a, 80); e0 += a.eats; const b = M.create({ seed, params: { mode: 'sample' } }); pathOf(b, 80); e2 += b.eats; }
  check('γ = 0 with sampled actions: fewer than half the meals of γ = 2 (6 seeds, 80 steps)', e0 < 0.5 * e2, `${e0} vs ${e2}`);
}
{
  const sim = M.create({ seed: 4, params: { scent: 0 } }); let worst = 0;
  for (let t = 0; t < 40; t++) { if (sim.o <= 2 && M.locOf(sim.sTrue) !== M.EXPOSED && !M.PATCH_ZONE.includes(M.locOf(sim.sTrue))) worst = Math.max(worst, ...sim.post.map((x, i) => Math.abs(x - sim.prior[i]))); sim.act(); }
  check('Scent information 0: away from the patches a scent outcome leaves the belief equal to the prior (bet: 1e-12)', worst < 1e-12, worst.toExponential(2));
}
{
  /* precision: entropy of Q(π) falls monotonically as γ rises */
  let mono = true, flat = true;
  for (const seed of [1, 2, 3]) { const sim = M.create({ seed }); for (let t = 0; t < 5; t++) { let prev = Infinity;
    for (let gm = 0; gm <= 8; gm += 0.25) { const H = AIF.entropy(AIF.policyPosterior(sim.G, { gamma: gm })); if (H > prev + 1e-12) mono = false; prev = H; if (gm === 0 && !close(H, Math.log(sim.policies.length), 1e-12)) flat = false; } sim.act(); } }
  check('Entropy of Q(π) is non-increasing in γ from 0 to 8 (3 seeds × 5 moments)', mono);
  check('At γ = 0, Q(π) is uniform: entropy = ln(number of policies) (1e-12)', flat);
  const sim = M.create({ seed: 2 });
  check('Q(u) sums to 1 and Q(π) = σ(−γG)', close(AIF.sum(sim.qu), 1, 1e-12) && sim.qpi.every((q, i) => close(q, AIF.softmax(sim.G.map(x => -sim.params.gamma * x))[i], 1e-15)));
  check('Number of policies is 3^H for H = 1..4', [1, 2, 3, 4].every(h => M.policies(h).length === 3 ** h));
  const a = M.create({ seed: 12 }), b = M.create({ seed: 12 }); const pa = pathOf(a, 30), pb = pathOf(b, 30);
  check('Deterministic: the same seed replays the same run', pa.join() === pb.join() && a.eats === b.eats && a.obsLog.join() === b.obsLog.join());
  const c = M.create({ seed: 12 }); pathOf(c, 5); const before = [c.t, c.sTrue, c.eats, c.prior.join()].join('|'); c.set('gamma', 5); c.set('horizon', 2); c.set('eatPref', 1);
  check('Changing settings does not reset the world (time, true state, meals and prior unchanged)', before === [c.t, c.sTrue, c.eats, c.prior.join()].join('|'));
}
check('No forbidden terms or external requests in the page', !/CRR|coheren|rupture|regenerat|Virtual Karl|googleapis|<script src|@import/i.test(html));

/* ── 5. The page ── */
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP page tests: playwright not available'); return done(); }
  const browser = await chromium.launch(); const errors = [];
  const open = async (opts) => { const ctx = await browser.newContext(opts); const p = await ctx.newPage(); p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) errors.push('external request: ' + r.url()); }); await p.goto('file://' + FILE); await p.waitForTimeout(400); return p; };
  const num = s => parseFloat(s.replace('−', '-'));
  let p = await open({ viewport: { width: 1280, height: 800 } });
  check('Opening state: the loop is already running at step 1', await p.evaluate(() => VIEW.ui.running && VIEW.ui.step === 1));
  await p.waitForTimeout(2200);
  check('…and time advances by elapsed time (t ≥ 1 after about 2.6 s at 0.6 steps per second)', await p.evaluate(() => VIEW.sim.t >= 1));
  /* walk the steps with the buttons; world must not reset */
  const t0 = await p.evaluate(() => { VIEW.setRunning(false); return VIEW.sim.t; });
  for (let s = 2; s <= 8; s++) {
    await p.click('#next'); await p.waitForTimeout(60);
    const r = await p.evaluate(() => { const s = VIEW.sim, d = VIEW.drawn, MM = window.MODEL, here = MM.locOf(s.sTrue), f3 = VIEW.f3, f2 = VIEW.f2; const e = s.evals[s.best];
      return { step: VIEW.ui.step, running: VIEW.ui.running, t: s.t, title: document.getElementById('steptitle').textContent, live: document.getElementById('figlive').textContent, d: JSON.parse(JSON.stringify(d)),
        model: { post: [0, 1, 2].map(k => f3(s.post[MM.stateIndex(here, k)])), prior: [0, 1, 2].map(k => f3(s.prior[MM.stateIndex(here, k)])), lik: [0, 1, 2].map(k => f3(s.A[s.o][MM.stateIndex(here, k)])), F: f3(s.vfe.F), surprise: f3(s.bayes.surprise),
          qo: [0, 1, 2].map(u => s.predict(u).qo.map(f2)), risk: [0, 1, 2].map(u => f3(s.predict(u).risk)), stepG: e.steps.map(x => f3(x.G)), G: f3(e.G), eRisk: f3(e.risk), amb: f3(e.ambiguity), epi: f3(e.epistemic), prag: f3(e.pragmatic), qu: s.qu.map(f3), gap: s.identityGap.toExponential(1) } }; });
    const m = r.model, d = r.d; let ok = r.step === s && r.t === t0 && !r.running;
    if (s === 2) ok = ok && d.post.join() === m.post.join() && d.prior.join() === m.prior.join() && d.lik.join() === m.lik.join() && r.live.includes(m.surprise);
    if (s === 3) ok = ok && d.F === m.F && d.surprise === m.surprise && r.live.includes(m.F);
    if (s === 4) ok = ok && JSON.stringify(d.qo) === JSON.stringify(m.qo);
    if (s === 5) ok = ok && d.risk.join() === m.risk.join() && m.risk.every(x => r.live.includes(x));
    if (s === 6) ok = ok && d.stepG.join() === m.stepG.join() && r.live.includes(m.G);
    if (s === 7) ok = ok && d.G === m.G && d.risk === m.eRisk && d.ambiguity === m.amb && r.live.includes(m.gap) && r.live.includes(m.epi) && r.live.includes(m.prag);
    if (s === 8) ok = ok && d.qu.join() === m.qu.join() && m.qu.every(x => r.live.includes(x));
    check(`Step ${s} (“${r.title}”): reached by Next, world not reset, numbers on the figure and live line equal the model's`, ok);
  }
  /* read-out panel against the model */
  const ro = await p.evaluate(() => ({ F: document.getElementById('rF').textContent, S: document.getElementById('rS').textContent, G: document.getElementById('rG').textContent, Q: document.getElementById('rQ').textContent, T: document.getElementById('rT').textContent, E: document.getElementById('rE').textContent,
    m: { F: VIEW.sim.vfe.F, S: VIEW.sim.bayes.surprise, G: VIEW.sim.G[VIEW.sim.best], Q: MODEL.foodMarginal(VIEW.sim.post), T: VIEW.sim.t, E: VIEW.sim.eats } }));
  check('Read-out: F, surprise, lowest G, Q(food), t and meals equal the model (bet: 0.0005)', close(num(ro.F), ro.m.F, 5e-4) && close(num(ro.S), ro.m.S, 5e-4) && close(num(ro.G), ro.m.G, 5e-4) && ro.Q.trim().split(/\s+/).every((x, i) => close(num(x), ro.m.Q[i], 5e-4)) && +ro.T === ro.m.T && parseInt(ro.E) === ro.m.E);
  /* step 3 slider */
  await p.click('.mk >> nth=2'); await p.fill('#lam', '0.6'); await p.dispatchEvent('#lam', 'input');
  const s3 = await p.evaluate(() => ({ d: VIEW.drawn.F, m: VIEW.f3(VIEW.sim.freeEnergyOf(0.6).F), above: VIEW.sim.freeEnergyOf(0.6).F >= VIEW.sim.bayes.surprise, out: document.getElementById('lamOut').textContent }));
  check('Step 3 slider: λ = 0.6 shows the model\'s F for that Q, at or above surprise', s3.d === s3.m && s3.above && s3.out === '0.60', `${s3.d}`);
  /* step 5 sliders write through to the model and back */
  await p.click('.mk >> nth=4'); await p.fill('#eatPref', '1.5'); await p.dispatchEvent('#eatPref', 'input'); await p.fill('#aversion', '3'); await p.dispatchEvent('#aversion', 'input');
  check('Step 5 sliders set the model\'s preferences', await p.evaluate(() => VIEW.sim.params.eatPref === 1.5 && VIEW.sim.params.aversion === 3 && Math.abs(VIEW.sim.lnC[3] - 1.5) < 1e-12 && VIEW.sim.lnC[4] === -3));
  /* step 6: horizon, policy picker */
  await p.click('.mk >> nth=5'); for (const h of [1, 2, 4]) { await p.fill('#horizon', String(h)); await p.dispatchEvent('#horizon', 'input'); }
  await p.click('#polNext'); await p.click('#polNext'); await p.click('#polPrev');
  check('Step 6: horizon 4 gives 81 policies; the picker moves through them in order of G', await p.evaluate(() => { const s = VIEW.sim, ord = s.G.map((_, i) => i).sort((a, b) => s.G[a] - s.G[b] || a - b); return s.policies.length === 81 && VIEW.ui.sel === ord[1] && document.getElementById('horizonOut').textContent.includes('81'); }));
  await p.click('#polBest');
  /* step 7 toggle */
  await p.click('.mk >> nth=6'); await p.click('#gseg .btn >> nth=1');
  check('Step 7: switching to epistemic + pragmatic leaves G unchanged', await p.evaluate(() => VIEW.ui.gView === 'ep' && VIEW.drawn.G === VIEW.f3(VIEW.sim.G[VIEW.sim.best])));
  await p.click('#gseg .btn >> nth=0');
  /* step 8: gamma, act buttons */
  await p.click('.mk >> nth=7'); await p.fill('#gamma', '0'); await p.dispatchEvent('#gamma', 'input');
  check('Step 8: γ = 0 makes Q(π) uniform on screen and in the model', await p.evaluate(() => { const s = VIEW.sim; return s.qpi.every(q => Math.abs(q - 1 / s.policies.length) < 1e-12) && document.getElementById('figlive').textContent.includes(VIEW.f3(Math.log(s.policies.length))); }));
  await p.fill('#gamma', '2'); await p.dispatchEvent('#gamma', 'input');
  const before = await p.evaluate(() => ({ t: VIEW.sim.t, u: MODEL.argmaxFirst(VIEW.sim.qu) }));
  await p.click('#actMax'); await p.click('#actSample');
  check('Step 8: “most probable” takes argmax Q(u); two presses advance time by two', await p.evaluate(b => VIEW.sim.t === b.t + 2 && VIEW.sim.actLog[b.t] === b.u, before));
  await p.click('#mseg .btn >> nth=1'); check('Run mode switch sets the model', await p.evaluate(() => VIEW.sim.params.mode === 'sample')); await p.click('#mseg .btn >> nth=0');
  /* back and forth, free play, and sliders reflecting model values */
  const tb = await p.evaluate(() => VIEW.sim.t);
  await p.click('#next'); const inFree = await p.evaluate(() => VIEW.ui.step === 9);
  const sl = await p.evaluate(() => ['eatPref', 'aversion', 'horizon', 'gamma', 'scent', 'foodMove'].every(k => parseFloat(document.getElementById(k).value) === VIEW.sim.params[k] && !document.getElementById(k).closest('[data-steps]').hidden));
  check('Free play: reached from step 8, all sliders visible and showing the model\'s values', inFree && sl);
  await p.fill('#scent', '0.5'); await p.dispatchEvent('#scent', 'input'); await p.fill('#foodMove', '0.2'); await p.dispatchEvent('#foodMove', 'input'); await p.fill('#speed', '3'); await p.dispatchEvent('#speed', 'input');
  check('Free play sliders set scent, food movement and speed', await p.evaluate(() => VIEW.sim.params.scent === 0.5 && VIEW.sim.params.foodMove === 0.2 && VIEW.ui.speed === 3 && Math.abs(VIEW.sim.B[0][6][0] - 0.1) < 1e-12));
  await p.click('#back'); await p.click('.mk >> nth=4');
  check('Free play → step 8 → step 5: two-way, no reset, slider still shows the model\'s value', await p.evaluate(tb => VIEW.ui.step === 5 && VIEW.sim.t === tb && parseFloat(document.getElementById('eatPref').value) === VIEW.sim.params.eatPref && VIEW.sim.params.eatPref === 1.5, tb));
  await p.click('#free'); await p.click('#free'); check('Free play button toggles back to the step it came from', await p.evaluate(() => VIEW.ui.step === 5));
  await p.click('#once'); check('“One step” advances one time step', await p.evaluate(tb => VIEW.sim.t === tb + 1, tb));
  await p.click('#run'); await p.waitForTimeout(900); const tr = await p.evaluate(() => VIEW.sim.t); await p.click('#run');
  check('Run / pause works (speed 3 per second: at least 2 steps in 0.9 s, bet ≥ 1)', tr >= tb + 2, `t ${tb + 1} → ${tr}`);
  await p.click('#newpond'); check('“New pond” restarts at t = 0 and keeps the settings', await p.evaluate(() => VIEW.sim.t === 0 && VIEW.sim.params.eatPref === 1.5));
  await p.click('.mk >> nth=0'); for (const u of [1, 2, 0]) await p.click(`#bseg .btn >> nth=${u}`);
  check('Step 1: B selector works', await p.evaluate(() => VIEW.ui.bShown === 0));
  await p.evaluate(() => document.getElementById('fig').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(900);   /* let the smooth scroll from the previous click settle (test mechanics only) */
  const box = await p.locator('#fig').boundingBox(); await p.mouse.move(box.x + 120, box.y + 60);
  check('Step 1: pointing at a cell of A reads out its exact value', /^A: P\(.+\) = \d\.\d{3}$/.test(await p.textContent('#figlive')), await p.textContent('#figlive'));
  /* Try-this buttons */
  const want = { h1: s => s.params.horizon === 1, flat: s => s.params.eatPref === 0 && s.params.aversion === 0, scent: s => s.params.scent === 0, gamma: s => s.params.gamma === 0 && s.params.mode === 'sample' };
  for (const k of ['h1', 'flat', 'scent', 'gamma']) { await p.click(`[data-try="${k}"]`); await p.waitForTimeout(150);
    const r = await p.evaluate(k => { const s = VIEW.sim, D = MODEL.DEFAULTS; const chg = { h1: ['horizon'], flat: ['eatPref', 'aversion'], scent: ['scent'], gamma: ['gamma', 'mode'] }[k]; return { step: VIEW.ui.step, run: VIEW.ui.running, others: Object.keys(D).filter(x => !chg.includes(x)).every(x => s.params[x] === D[x]), params: s.params, sliders: ['eatPref', 'aversion', 'horizon', 'gamma', 'scent', 'foodMove'].every(x => parseFloat(document.getElementById(x).value) === s.params[x]) }; }, k);
    check(`Try this “${k}”: sets its settings, restores the rest to defaults, opens free play running, sliders agree`, want[k]({ params: r.params }) && r.others && r.step === 9 && r.run && r.sliders); }
  await p.click('[data-try="walk"]'); check('Try this “walk”: returns to step 1', await p.evaluate(() => VIEW.ui.step === 1));
  check('Full tables are written out: A, three B, C and D', await p.evaluate(() => document.querySelectorAll('#tables table').length === 6 && document.querySelectorAll('#tables table')[0].rows.length === 6));
  check('Canvases have role="img" and a described state (decorative video covers are aria-hidden inside labelled buttons)', await p.evaluate(() => [...document.querySelectorAll('canvas:not([aria-hidden="true"])')].every(c => c.getAttribute('role') === 'img' && c.getAttribute('aria-label').length > 40)));
  await p.context().close();
  /* phone */
  p = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  let noScroll = true, small = [];
  for (let s = 1; s <= 9; s++) { await p.evaluate(s => { VIEW.setRunning(false); VIEW.goStep(s); }, s); await p.waitForTimeout(40); if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) noScroll = false;
    small = small.concat(await p.evaluate(() => [...document.querySelectorAll('button,input[type=range],summary')].filter(e => e.offsetParent !== null).map(e => [e.id || e.textContent.trim().slice(0, 12), e.getBoundingClientRect()]).filter(([n, r]) => r.height < 44 && !(r.height >= 32 && n && document.getElementById(n) && document.getElementById(n).type === 'range')).map(([n]) => n))); }
  check('390 px wide: no horizontal scroll at any step', noScroll);
  check('390 px wide: every visible button is at least 44 px high', small.length === 0, [...new Set(small)].join(','));
  check('390 px wide: step navigation is fixed in view', await p.evaluate(() => { const r = document.getElementById('stepnav').getBoundingClientRect(); return getComputedStyle(document.getElementById('stepnav')).position === 'fixed' && r.bottom <= window.innerHeight + 1 && r.top > 0; }));
  await p.context().close();
  /* reduced motion */
  p = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); await p.waitForTimeout(1500);
  check('Reduced motion: starts paused at t = 0 with a Run button', await p.evaluate(() => !VIEW.ui.running && VIEW.sim.t === 0 && document.getElementById('run').textContent === 'Run the loop'));
  await p.click('#once'); check('Reduced motion: stepping still works', await p.evaluate(() => VIEW.sim.t === 1));
  await p.context().close();
  p = await open({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }); await p.context().close();
  check('Zero page errors, console errors and external requests across all page tests', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); done();
})();
function done() { console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0; }
