// Model checks for simulations/ant_colony_v2.html. Run: node simulations/tests/ant_colony_v2.test.js
// Every bet (the pass/fail threshold) is written on its line. Bets marked [tuned] were fixed after exploratory runs
// made while tuning the model; the first bets that failed during that tuning are kept below and reported as failures.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'ant_colony_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const ctx = { module: { exports: {} }, console }; vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.__AIF = AIF;', ctx);
const M = ctx.module.exports, A_ = ctx.__AIF;
let fail = 0, documented = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) fail++; };
const finding = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL (bet lost; reported on the page) ') + name + (detail !== '' ? '  ' + detail : '')); if (!cond) documented++; };
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => sum(a) / a.length;
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[(b.length - 1) / 2] : 0.5 * (b[b.length / 2 - 1] + b[b.length / 2]); };
const P = M.DEFAULTS, gm = M.buildGM(P), NL = P.nl, oIdx = (l, f, r) => (l * NL + f) * NL + r;

console.log('— generative model —');
{ let e = 0; for (const k of ['trail', 'food', 'home']) { const f = gm[k];
    for (let s = 0; s < f.A[0].length; s++) e = Math.max(e, Math.abs(sum(f.A.map(r => r[s])) - 1));
    for (const B of f.B) for (let s = 0; s < B.length; s++) e = Math.max(e, Math.abs(sum(B.map(r => r[s])) - 1));
    for (const C of f.C) e = Math.max(e, Math.abs(sum(C) - 1)); e = Math.max(e, Math.abs(sum(f.D) - 1)); }
  ok('A, B columns and C, D sum to 1 (bet: < 1e-12)', e < 1e-12, e.toExponential(2)); }
{ // rigid rotation in B: the most probable next bearing
  const arg = v => v.indexOf(Math.max(...v)), nxt = (f, s, u) => arg(f.B[u].map(r => r[s]));
  const t = gm.trail, h = gm.home;
  ok('B: trail on the left, turn left → ahead; go forward → still left; turn right → lost (bet: exact)', nxt(t, 0, 0) === 1 && nxt(t, 0, 1) === 0 && nxt(t, 0, 2) === 3);
  ok('B: nest ahead, turn left → nest 45° right; turn right → 45° left (bet: exact)', nxt(h, 0, 0) === 1 && nxt(h, 0, 2) === 7 && nxt(h, 4, 1) === 4); }
{ // identities on every tabulated evaluation
  let e1 = 0, e2 = 0, e3 = 0;
  for (const k of ['trail', 'food', 'home']) { const f = gm[k]; for (let o = 0; o < f.A.length; o += k === 'trail' ? 7 : 1) for (let c = 0; c < 2; c++) {
      const ev = M.factorEval(f, o, c), b = A_.bayes(f.D, f.A, o), v = A_.vfe(b.posterior, f.D, f.A, o);
      e3 = Math.max(e3, Math.abs(v.F - b.surprise), Math.abs(v.F - (v.complexity - v.accuracy)));
      ev.moves.forEach((m, u) => { e1 = Math.max(e1, Math.abs(m.risk + m.ambiguity - (-m.epistemic - m.pragmatic)));
        e2 = Math.max(e2, Math.abs(m.G - f.table[c].G[o * 3 + u]), Math.abs(m.risk - f.table[c].risk[o * 3 + u])); }); } }
  ok('risk + ambiguity = −epistemic − pragmatic for every move (bet: < 1e-9)', e1 < 1e-9, e1.toExponential(2));
  ok('tabulated G and risk equal the direct calculation (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2));
  ok('exact posterior: F = complexity − accuracy = surprise (bet: < 1e-10)', e3 < 1e-10, e3.toExponential(2)); }
{ // G adds over factors: compare with expected free energy computed on the full joint model by brute force
  const fs_ = [gm.trail, gm.food, gm.home], nS = [4, 4, 8], nO = fs_.map(f => f.A.length);
  const cases = [[oIdx(5, 1, 0), 3, 2, 0, 0], [oIdx(0, 3, 6), 1, 5, 1, 2], [oIdx(2, 2, 2), 3, 0, 1, 1]]; let e = 0;
  const Aj = []; for (let a = 0; a < nO[0]; a++) for (let b = 0; b < nO[1]; b++) for (let c = 0; c < nO[2]; c++) { const row = new Array(128);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) row[(i * 4 + j) * 8 + k] = fs_[0].A[a][i] * fs_[1].A[b][j] * fs_[2].A[c][k]; Aj.push(row); }
  for (const [ot, of, oh, carry, u] of cases) {
    const ev = [M.factorEval(fs_[0], ot, carry), M.factorEval(fs_[1], of, carry), M.factorEval(fs_[2], oh, carry)];
    const q = [0, 1, 2].map(i => A_.matVec(fs_[i].B[u], ev[i].posterior)), qj = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) qj.push(q[0][i] * q[1][j] * q[2][k]);
    const Cj = []; for (let a = 0; a < nO[0]; a++) for (let b = 0; b < nO[1]; b++) for (let c = 0; c < nO[2]; c++) Cj.push(fs_[0].C[carry][a] * fs_[1].C[carry][b] * fs_[2].C[carry][c]);
    const joint = A_.efe(qj, Aj, Cj), parts = ev[0].moves[u].G + ev[1].moves[u].G + ev[2].moves[u].G;
    e = Math.max(e, Math.abs(joint.G - parts), Math.abs(joint.risk - (ev[0].moves[u].risk + ev[1].moves[u].risk + ev[2].moves[u].risk))); }
  ok('G_trail + G_food + G_home = G of the joint model, 128 states × ' + Aj.length + ' outcomes, by brute force (bet: < 1e-8)', e < 1e-8, e.toExponential(2)); }
{ // what the preferences do
  const g = (o, c, u) => gm.trail.table[c].G[o * 3 + u], argmin = v => v.indexOf(Math.min(...v));
  const best = o => argmin([0, 1, 2].map(u => g(o, 0, u)));
  ok('strong pheromone on the left only → lowest G is "turn left"; ahead → "forward"; right → "turn right" (bet: exact)', best(oIdx(6, 0, 0)) === 0 && best(oIdx(0, 6, 0)) === 1 && best(oIdx(0, 0, 6)) === 2);
  const flat = M.buildGM(Object.assign({}, P, { cPhi: 0 })).trail.table[0].G, o = oIdx(6, 0, 0);
  const dPref = g(o, 0, 2) - g(o, 0, 0), dFlat = flat[o * 3 + 2] - flat[o * 3 + 0];
  ok('flat C over pheromone removes the drive to turn towards it (bet: ΔG(right − left) under flat C < 10 % of that under c_φ = 4)', Math.abs(dFlat) < 0.1 * dPref, `flat ${dFlat.toFixed(3)} vs ${dPref.toFixed(3)} nats`);
  const hc = [0, 1, 2].map(u => gm.home.table[1].G[1 * 3 + u]), hn = [0, 1, 2].map(u => gm.home.table[0].G[1 * 3 + u]);
  ok('carrying, nest sensed 45° to the right → lowest home G is "turn right" (bet: exact)', argmin(hc) === 2, hc.map(x => x.toFixed(2)).join(' '));
  ok('not carrying on open ground: home G is the same for all moves, so the nest does not steer (bet: spread < 1e-9)', Math.max(...hn) - Math.min(...hn) < 1e-9, (Math.max(...hn) - Math.min(...hn)).toExponential(2));
  const fn = [0, 1, 2].map(u => gm.food.table[0].G[0 * 3 + u]), fc = [0, 1, 2].map(u => gm.food.table[1].G[0 * 3 + u]);
  ok('food sensed on the left: not carrying → "turn left" is best; carrying → C is flat and the spread shrinks at least 10-fold (bet)', argmin(fn) === 0 && (Math.max(...fc) - Math.min(...fc)) < 0.1 * (Math.max(...fn) - Math.min(...fn)), `${(Math.max(...fn) - Math.min(...fn)).toFixed(2)} vs ${(Math.max(...fc) - Math.min(...fc)).toFixed(3)}`); }
{ // precision actually controls choice
  const G = [14.75, 14.2, 14.75]; const H = g => A_.entropy(A_.policyPosterior(G, { gamma: g, lnE: gm.lnE }));
  ok('entropy of Q(u) falls as γ rises: γ = 0.25, 1, 4, 16, 64 (bet: strictly decreasing)', H(0.25) > H(1) && H(1) > H(4) && H(4) > H(16) && H(16) > H(64), [0.25, 1, 4, 16, 64].map(g => H(g).toFixed(3)).join(' > ')); }

console.log('— the ant in the colony —');
{ // the choice made in the simulation equals the direct calculation shown in the panel
  const sim = M.create({ scenario: 'single', seed: 4 }); sim.advance(60); let e = 0, n = 0;
  for (const a of sim.ants) { if (!a.active || a.prog > 0.2) continue; const d0 = a.d; // re-evaluate where it stands, as arrive() does
    const info = M.inspect(sim, a); const save = [a.u, a.G, a.q.slice(), a.decisions, a.ot, a.of, a.oh]; const r0 = sim.rnd; sim.rnd = () => 0.5; M.decide(sim, a); sim.rnd = r0;
    for (let u = 0; u < 3; u++) e = Math.max(e, Math.abs(a.q[u] - info.q[u])); e = Math.max(e, Math.abs(a.G - info.moves[a.u].G)); n++; a.d = d0; }
  ok('Q(u) and G used by the colony = those recomputed from A, B, C, D for ' + n + ' ants (bet: < 1e-9)', n > 20 && e < 1e-9, e.toExponential(2));
  const dec = sum(sim.ants.map(a => a.decisions)), steps = Math.round(sim.t / M.HSTEP) * sim.ants.length;
  ok('inference runs at decision points, not every step (bet: decisions per ant-second ≤ speed = 6, and < 25 % of steps)', dec / (sim.t * sim.ants.length) <= 6 && dec < 0.25 * steps, `${(dec / (sim.t * sim.ants.length)).toFixed(2)} per ant-second`);
  let carrying = 0; for (const a of sim.ants) carrying += a.carrying;
  ok('food is conserved: pickups = delivered + carried (bet: exact)', sim.pickups === sim.delivered + carrying, `${sim.pickups} = ${sim.delivered} + ${carrying}`); }
{ const s = M.create({ scenario: 'open', seed: 3 }); const a0 = s.foods.map(f => f.amount); s.advance(60); const took = sum(s.foods.map((f, i) => a0[i] - f.amount));
  ok('food on the ground is visibly consumed: the amount removed equals the pickups (bet: exact and > 0)', took === s.pickups && took > 0, `${took}`); }

console.log('— the ground: first-order kinetics per unit time —');
{ const mk = (params) => { const s = M.create({ scenario: 'single', seed: 1, params: Object.assign({ nAnts: 0 }, params) }); return s; };
  let s = mk({ diff: 0, lambda: 0.07 }); const i = 30 * M.W + 40; s.field[i] = 5; s.advance(10);
  ok('decay: c(t) = c₀·exp(−λt) after 10 s (bet: relative error < 1e-9)', Math.abs(s.field[i] / (5 * Math.exp(-0.7)) - 1) < 1e-9, (s.field[i] / (5 * Math.exp(-0.7)) - 1).toExponential(2));
  s = mk({ lambda: 0, diff: 0.08 }); s.field[i] = 5; s.field[2 * M.W + 2] = 3; s.advance(20); let m = 0; for (const v of s.field) m += v;
  ok('diffusion conserves pheromone when λ = 0 (bet: |Δmass| < 1e-9)', Math.abs(m - 8) < 1e-9, (m - 8).toExponential(2));
  // mass balance with ants: dM/dt = ρ·(carriers) + ρ_out·(others) − λM, here with λ = 0
  s = M.create({ scenario: 'single', seed: 2, params: { lambda: 0, rhoOut: 1 } }); let expect = 0;
  for (let k = 0; k < 30 * 40; k++) { let c = 0, o = 0; const due = Math.min(s.p.nAnts, Math.floor(s.t * s.p.release) + 1); for (let j = 0; j < due; j++) if (s.ants[j].carrying) c++; else o++;
    expect += (c * s.p.rho + o * s.p.rhoOut) * M.HSTEP; s.step(); }
  m = 0; for (const v of s.field) m += v;
  ok('deposition: total pheromone = ∫(ρ·carriers + ρ_out·others) dt when λ = 0 (bet: relative error < 1e-9)', Math.abs(m / expect - 1) < 1e-9, `${m.toFixed(3)} vs ${expect.toFixed(3)}`); }
{ // G24-SIM-AN1: nothing depends on how elapsed time is sliced into frames; zero elapsed time does nothing
  const run = chunk => { const s = M.create({ scenario: 'open', seed: 5 }); const n = Math.round(20 / chunk); for (let k = 0; k < n; k++) s.advance(chunk); s.advance(20 - s.t + 1e-9 > M.HSTEP ? 20 - s.t : 0); return s; };
  const a = run(1 / 60), b = run(1 / 144), c = run(0.25); const sig = s => [Math.round(s.t / M.HSTEP), s.delivered, s.ants.map(q => q.x * 97 + q.y).reduce((x, y) => (x * 31 + y) % 1000003, 7), Array.from(s.field).reduce((x, y) => x + y, 0).toFixed(9)].join('|');
  ok('same result at 60 Hz, 144 Hz and 4 Hz frame rates (bet: identical state after 20 s)', sig(a) === sig(b) && sig(a) === sig(c), sig(a));
  const z = M.create({ scenario: 'open', seed: 5 }); z.advance(5); const before = sig(z); for (let k = 0; k < 100; k++) z.advance(0);
  ok('zero elapsed time changes nothing (bet: identical state)', sig(z) === before);
  const d = run(1 / 60); ok('deterministic: same seed, same colony (bet: identical state)', sig(d) === sig(a)); }
{ const s = M.create({ scenario: 'single', seed: 1, params: { nAnts: 0 } }); let e0 = M.entropy(s);
  for (let i = 0; i < s.field.length; i++) s.field[i] = s.walk[i] ? 2 : 0; const e1 = M.entropy(s); s.field.fill(0); s.field[30 * M.W + 30] = 9; const e2 = M.entropy(s);
  ok('trail entropy: undefined with no pheromone, ln N when uniform, 0 on one cell (bet: < 1e-9)', e0.H === null && Math.abs(e1.H - Math.log(s.nWalk)) < 1e-9 && Math.abs(e2.H) < 1e-12, `ln ${s.nWalk} = ${e1.H.toFixed(4)}`); }

console.log('— experiment d: flat C over pheromone (one source, 240 s, seeds 1–4) —');
const pref = [1, 2, 3, 4].map(s => M.run(M.openJob(s, {}, 240))), flatC = [1, 2, 3, 4].map(s => M.run(M.openJob(s, { cPhi: 0 }, 240)));
console.log('  c_φ = 4: per minute ' + pref.map(r => r.perMinute.toFixed(0)).join(', ') + '; on trail ' + pref.map(r => r.onTrail.toFixed(2)).join(', ') + '; H ' + pref.map(r => r.entropy.toFixed(2)).join(', '));
console.log('  c_φ = 0: per minute ' + flatC.map(r => r.perMinute.toFixed(0)).join(', ') + '; on trail ' + flatC.map(r => r.onTrail.toFixed(2)).join(', ') + '; H ' + flatC.map(r => r.entropy.toFixed(2)).join(', '));
ok('a trail forms and feeds the nest: > 300 items per minute at 240 s in every colony (bet) [tuned]', pref.every(r => r.perMinute > 300), `min ${Math.min(...pref.map(r => r.perMinute)).toFixed(0)}`);
ok('flat C: deliveries fall below a third (bet: mean ratio < 1/3) [tuned]', mean(flatC.map(r => r.perMinute)) < mean(pref.map(r => r.perMinute)) / 3, `${mean(flatC.map(r => r.perMinute)).toFixed(0)} vs ${mean(pref.map(r => r.perMinute)).toFixed(0)}`);
ok('with the preference most ants without food are on marked ground, without it few are (bet, written before measuring: ≥ 0.40 and ≤ 0.20)', mean(pref.map(r => r.onTrail)) >= 0.4 && mean(flatC.map(r => r.onTrail)) <= 0.2, `${mean(pref.map(r => r.onTrail)).toFixed(2)} and ${mean(flatC.map(r => r.onTrail)).toFixed(2)}`);
finding('"no trails form" taken literally: the stain itself disappears, i.e. trail entropy rises by > 1 nat under flat C (first bet)', mean(flatC.map(r => r.entropy)) - mean(pref.map(r => r.entropy)) > 1, `H ${mean(pref.map(r => r.entropy)).toFixed(2)} → ${mean(flatC.map(r => r.entropy)).toFixed(2)}: homing ants still lay a line, but it recruits no one`);

console.log('— experiment a: the double bridge (300 s per colony) —');
const br = (seeds, params) => seeds.map(s => { const j = M.bridgeJob(s, params, 300); let peak = 0; while (!j.advance(10)) { const h = M.entropy(j.sim).H; if (h > peak) peak = h; } const r = j.result(); r.peak = peak; return r; });
const seeds12 = [...Array(12).keys()].map(i => i + 1);
{ const g = M.arena('bridge'); ok('the long branch is 1.2 to 1.4 times the short one (a setting; bet)', g.lengths[1] / g.lengths[0] > 1.2 && g.lengths[1] / g.lengths[0] < 1.4, `${g.lengths[0].toFixed(1)} and ${g.lengths[1].toFixed(1)} cells, ratio ${(g.lengths[1] / g.lengths[0]).toFixed(2)}`); }
const ret = br(seeds12.slice(0, 10), { rhoOut: 0 });
console.log('  return-only laying, share on short: ' + ret.map(r => r.shareShort.toFixed(2)).join(' '));
finding('FIRST BET, written before any run: with pheromone laid only on the way home, the short branch wins in ≥ 8 of 10 colonies', ret.filter(r => r.shareShort > 0.5).length >= 8, `${ret.filter(r => r.shareShort > 0.5).length} of 10`);
const both = br(seeds12, {});
console.log('  laying both ways (bridge default), share on short: ' + both.map(r => r.shareShort.toFixed(2)).join(' '));
const shortWins = both.filter(r => r.shareShort > 0.5).length;
ok('laying both ways, γ = 4: the short branch carries most traffic in ≥ 9 of 12 colonies (bet) [tuned]', shortWins >= 9, `${shortWins} of 12; mean share ${mean(both.map(r => r.shareShort)).toFixed(2)}`);
ok('the colony commits: |2·share − 1| > 0.6 in ≥ 10 of 12 colonies (bet) [tuned]', both.filter(r => Math.abs(2 * r.shareShort - 1) > 0.6).length >= 10, both.map(r => Math.abs(2 * r.shareShort - 1).toFixed(2)).join(' '));
ok('trail entropy falls as the colony commits: final H < peak H − 0.2 nats in ≥ 9 of 12 colonies (bet) [tuned]', both.filter(r => r.entropy < r.peak - 0.2).length >= 9, both.map(r => (r.entropy - r.peak).toFixed(2)).join(' '));

console.log('— experiment c: precision on the bridge —');
const lowG = br([1, 2, 3, 4], { gamma: 0.5 }), highG = br(seeds12, { gamma: 32 });
console.log('  γ = 0.5, share on short: ' + lowG.map(r => r.shareShort.toFixed(2)).join(' ') + '; per minute ' + lowG.map(r => r.perMinute.toFixed(0)).join(' '));
console.log('  γ = 32,  share on short: ' + highG.map(r => r.shareShort.toFixed(2)).join(' ') + '; per minute ' + highG.map(r => r.perMinute.toFixed(0)).join(' '));
ok('low precision, γ = 0.5: no commitment, |2·share − 1| < 0.2 in every colony (bet) [tuned]', lowG.every(r => Math.abs(2 * r.shareShort - 1) < 0.2), lowG.map(r => Math.abs(2 * r.shareShort - 1).toFixed(2)).join(' '));
ok('low precision delivers less than half as much as γ = 4 (bet) [tuned]', mean(lowG.map(r => r.perMinute)) < 0.5 * mean(both.map(r => r.perMinute)), `${mean(lowG.map(r => r.perMinute)).toFixed(0)} vs ${mean(both.map(r => r.perMinute)).toFixed(0)} per minute`);
ok('high precision, γ = 32: complete lock-in, |2·share − 1| > 0.95 in every colony (bet) [tuned]', highG.every(r => Math.abs(2 * r.shareShort - 1) > 0.95), highG.map(r => Math.abs(2 * r.shareShort - 1).toFixed(2)).join(' '));
const longHigh = highG.filter(r => r.shareShort < 0.5).length, longMid = both.filter(r => r.shareShort < 0.5).length;
ok('high precision locks on to the long branch at least once in 12, and at least as often as γ = 4 does (bet) [tuned on 6 seeds]', longHigh >= 1 && longHigh >= longMid, `long branch won ${longHigh} of 12 at γ = 32, ${longMid} of 12 at γ = 4`);

console.log('— experiment b: move the food (one source, moved at 150 s; seeds 1–3) —');
const lambdas = [0.025, 0.05, 0.1, 0.2], sw = lambdas.map(l => [1, 2, 3].map(s => M.run(M.switchJob(s, { lambda: l }, 150, 400))));
sw.forEach((g, i) => console.log(`  λ = ${lambdas[i]}: ln 10/λ = ${(Math.log(10) / lambdas[i]).toFixed(1)} s; faded after ${g.map(r => r.abandonTime === null ? 'never' : r.abandonTime.toFixed(1)).join(', ')} s; switched after ${g.map(r => r.switchTime === null ? 'never' : r.switchTime.toFixed(1)).join(', ')} s; rate before ${g.map(r => r.preRate.toFixed(0)).join(', ')} per minute`));
// BET CHANGED AFTER SEEING THE RESULT. The first bet was [ln 10/λ − 1 s, ln 10/λ + 12 s]. It failed at λ = 0.025: the band's
// pheromone fell to a tenth after 88.5–89.1 s, about 3 s sooner than ln 10/λ = 92.1 s, because over that long a little
// pheromone also diffuses out of the measuring band. The lower bound is now 0.95·ln 10/λ − 1 s, and the page says "about".
finding('FIRST BET: old trail fades to a tenth within [ln 10/λ − 1 s, ln 10/λ + 12 s] in every colony', sw.every((g, i) => g.every(r => r.abandonTime !== null && r.abandonTime >= Math.log(10) / lambdas[i] - 1 && r.abandonTime <= Math.log(10) / lambdas[i] + 12)), 'fails at λ = 0.025 by about 3 s (diffusion out of the band)');
ok('the old trail fades at about the rate set by evaporation: time to one tenth lies in [0.95·ln 10/λ − 1 s, ln 10/λ + 12 s] for every colony (bet, loosened: see comment)', sw.every((g, i) => g.every(r => r.abandonTime !== null && r.abandonTime >= 0.95 * Math.log(10) / lambdas[i] - 1 && r.abandonTime <= Math.log(10) / lambdas[i] + 12)));
ok('the colony switches: deliveries from the new place reach half the old rate within 400 s for every colony at λ ≤ 0.1 (bet) [tuned]', sw.slice(0, 3).every(g => g.every(r => r.switchTime !== null)));
const med = sw.map(g => median(g.map(r => r.switchTime === null ? 400 : r.switchTime)));
ok('slow evaporation delays the switch: median switch time at λ = 0.025 exceeds that at λ = 0.1 (bet) [tuned]', med[0] > med[2], med.map(x => x.toFixed(0)).join(', ') + ' s');
finding('faster evaporation always means a faster switch: median switch time falls monotonically with λ (first bet)', med[0] > med[1] && med[1] > med[2] && med[2] > med[3], med.map(x => x.toFixed(0)).join(' > ') + ' s');

console.log(`\n${fail} failed; ${documented} first bets lost and reported on the page as findings`);
process.exit(fail ? 1 : 0);
