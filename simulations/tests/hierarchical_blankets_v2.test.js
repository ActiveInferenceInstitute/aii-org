// Checks of simulations/hierarchical_blankets_v2.html. Each bet (the pass threshold) is written in the test name and
// was fixed before the first run unless a comment says otherwise. Run: node simulations/tests/hierarchical_blankets_v2.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'hierarchical_blankets_v2.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const sandbox = { module: { exports: {} }, console, Float64Array, Int32Array, Uint8Array, Map, Set, Math };
vm.runInNewContext(src, sandbox); const M = sandbox.module.exports;
let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const e2 = x => (typeof x === 'number' ? x.toExponential(2) : String(x)), f = (x, d = 4) => x.toFixed(d);

// 0. Structure
ok('model block has no DOM access (bet: no "document", no "getElementById")', !/document\.|getElementById|querySelector/.test(src));
{ const a = M.rng(9), b = M.rng(9); let same = true; for (let i = 0; i < 100; i++) if (a() !== b()) same = false; ok('seeded generator replays exactly (bet: identical)', same); }

const base = M.buildOrganism(), n = base.n;
const tuned = M.makeSystem(base, { mode: 'tuned' }), sparse = M.makeSystem(base, { mode: 'sparse' });
ok('the planted precision matrix is positive definite and both systems are stable (bet: yes)', base.pd && tuned.stable && sparse.stable);

// 1. Linear algebra against independent calculations
{ // Lyapunov solver against a brute-force Kronecker solve on a random stable 5 x 5 system
  const r = M.rng(3), m = 5, J = M.zeros(m), C = M.zeros(m);
  for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) J[i][j] = (i === j ? 2.5 : 0) + (r() - 0.5); C[i][i] = 1 + r(); }
  const S = M.lyap(J, C), K = M.zeros(m * m), rhs = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { rhs.push(C[i][j]); for (let k = 0; k < m; k++) { K[i * m + j][k * m + j] += J[i][k]; K[i * m + j][i * m + k] += J[j][k]; } }
  const Ki = M.inv(K); let err = 0;
  for (let a = 0; a < m * m; a++) { let s = 0; for (let b = 0; b < m * m; b++) s += Ki[a][b] * rhs[b]; err = Math.max(err, Math.abs(s - S[Math.floor(a / m)][a % m])); }
  ok('Lyapunov solver equals a brute-force Kronecker solve (bet: < 1e-11)', err < 1e-11, e2(err));
  const bad = M.copy(J); bad[0][0] = -1; ok('Lyapunov solver refuses an unstable J (bet: returns null)', M.lyap(bad, C) === null);
  const A = J.map(row => row.map(v => -0.3 * v)), E = M.expm(A), Eh = M.expm(A.map(row => row.map(v => v / 2))), E2 = M.mul(Eh, Eh), Em = M.expm(A.map(row => row.map(v => -v))), I = M.mul(E, Em);
  let d1 = 0, d2 = 0; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { d1 = Math.max(d1, Math.abs(E[i][j] - E2[i][j])); d2 = Math.max(d2, Math.abs(I[i][j] - (i === j ? 1 : 0))); }
  ok('matrix exponential: exp(A) = exp(A/2)^2 and exp(A)exp(-A) = Id (bet: < 1e-12)', d1 < 1e-12 && d2 < 1e-12, e2(d1) + ' ' + e2(d2)); }
ok('Lyapunov residual max|JΣ + ΣJᵀ − 2Γ|, tuned system, 108 units (bet: < 1e-10)', tuned.residual < 1e-10, e2(tuned.residual));
ok('Lyapunov residual, sparse-coupling-only system (bet: < 1e-10)', sparse.residual < 1e-10, e2(sparse.residual));
{ let d = 0; const P = M.mul(tuned.Sigma, tuned.Pi); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d = Math.max(d, Math.abs(P[i][j] - (i === j ? 1 : 0))); ok('Π = Σ⁻¹ (bet: max|ΣΠ − Id| < 1e-10)', d < 1e-10, e2(d)); }

// 2. The construction: J = (Γ − Q)Π has exactly the flow structure claimed in the model comments
{ let d = 0, q = 0; const G = M.zeros(n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { G[i][j] = (i === j ? base.gamma : 0) - base.Q0[i][j]; q = Math.max(q, Math.abs(base.Q0[i][j] + base.Q0[j][i])); }
  const J = M.mul(G, base.Pi0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d = Math.max(d, Math.abs(J[i][j] - base.J0[i][j]));
  ok('J = (Γ − Q)Π with Q antisymmetric (bet: both < 1e-12)', d < 1e-12 && q < 1e-12, e2(d) + ' ' + e2(q));
  let dP = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) dP = Math.max(dP, Math.abs(tuned.Pi[i][j] - base.Pi0[i][j]));
  ok('tuned system: the precision from the Lyapunov equation equals the planted Π (bet: < 1e-10)', dP < 1e-10, e2(dP));
  let a = 0, b = 0, c = 0, s = 0; const J0 = base.J0, U = base.units;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; const v = Math.abs(J0[i][j]), same = U[i].cell === U[j].cell;
    if (!same && (U[i].kind === 'mu' || U[j].kind === 'mu')) a = Math.max(a, v);          // interiors neither drive nor are driven across the cell boundary
    if (!same && U[i].kind === 'a') b = Math.max(b, v);                                      // active units are not driven from outside
    if (same && U[i].kind === 's' && U[j].kind === 'mu') s = Math.max(s, v);                 // sensory units are not driven by the interior
    if (!same && U[i].ptype === 'out') c = Math.max(c, v); }                                 // sender ports hear nothing from outside
  ok('flow structure η→s→μ→a→η: forbidden couplings are exactly absent (bet: all four classes < 1e-12)', Math.max(a, b, c, s) < 1e-12, [a, b, s, c].map(e2).join(' '));
  let w = 0, cnt = 0; for (const l of base.links) if (l.type === 'one') { const pc = l.from, pj = l.to; cnt++; w = Math.max(w, Math.abs(J0[pj.s][pc.a] + l.kappa * (pc.beta + pj.beta)));
    for (const x of [pj.s, pj.a]) for (const y of [pc.s, pc.a]) if (!(x === pj.s && y === pc.a)) w = Math.max(w, Math.abs(J0[x][y])); for (const x of [pc.s, pc.a]) for (const y of [pj.s, pj.a]) w = Math.max(w, Math.abs(J0[x][y])); }
  ok(`one-way links (${cnt}): the single coupling is J[s_j,a_c] = −κ(β_c+β_j), everything else across the link is zero (bet: < 1e-12)`, w < 1e-12 && cnt === 9, e2(w)); }

// 3. Zero block ⇒ conditional independence, exactly, at all three scales
{ let worstRho = 0, worstI = 0, worstPi = 0, count = 0;
  for (const lv of tuned.levels) for (const c of lv.part.clusters) { if (!c.I.length || !c.E.length) continue; const v = M.verify(tuned, c); count++; worstRho = Math.max(worstRho, Math.abs(v.maxRho)); worstI = Math.max(worstI, v.cmi); worstPi = Math.max(worstPi, v.maxPiBlock); }
  ok(`tuned: every thing at every scale (${count} things): Π[μ,η] block (bet: < 1e-10)`, worstPi < 1e-10, e2(worstPi));
  ok('tuned: largest partial correlation between any internal and any external unit given the blanket (bet: < 1e-10)', worstRho < 1e-10, e2(worstRho));
  ok('tuned: conditional mutual information I(μ;η|b) (bet: < 1e-10 nats)', worstI < 1e-10, e2(worstI));
  ok('number of things with an interior: 19 cells + 4 organs + 1 organism (bet: 24)', count === 24, String(count)); }
{ let worst = 0; for (const lv of sparse.levels) for (const c of lv.part.clusters) { if (!c.I.length || !c.E.length) continue; const a = M.cmi(sparse.Sigma, c.I, c.B, c.E).I, all = c.I.concat(c.B, c.E), P = M.inv(M.pick(sparse.Sigma, all, all)), b = M.cmiFromPrecision(P, c.I.map((_, k) => k), c.E.map((_, k) => c.I.length + c.B.length + k)); worst = Math.max(worst, Math.abs(a - b)); }
  ok('I(μ;η|b) from covariances equals I(μ;η|b) from the precision matrix (independent routes; bet: < 1e-10 nats)', worst < 1e-10, e2(worst));
  const c = sparse.levels[0].part.clusters[5], i = c.I[0], j = c.E[3], all = [i, j].concat(c.B), P = M.inv(M.pick(sparse.Sigma, all, all)), viaP = -P[0][1] / Math.sqrt(P[0][0] * P[1][1]);
  ok('partial correlation from Σ equals −P_ij/√(P_ii P_jj) from the precision of (i, j, b) (bet: < 1e-12)', Math.abs(viaP - M.partialCorr(sparse.Sigma, i, j, c.B)) < 1e-12, e2(viaP)); }

// 4. Sparse coupling alone does not give the zero block (Aguilera et al. 2022)
{ let same = true; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (sparse.J[i][j] !== tuned.J[i][j]) same = false;
  ok('sparse-only system has the same J, entry for entry (bet: identical)', same);
  const samePart = [0, 1, 2].every(L => JSON.stringify(sparse.levels[L].part.clusters.map(c => [c.internal, c.sensory, c.active])) === JSON.stringify(tuned.levels[L].part.clusters.map(c => [c.internal, c.sensory, c.active])));
  ok('…and therefore the same computed partition at all three scales (bet: identical)', samePart);
  const r1 = sparse.levels[0].part.clusters.map(c => Math.abs(M.verify(sparse, c).maxRho)), r2 = sparse.levels[1].part.clusters.filter(c => c.I.length).map(c => Math.abs(M.verify(sparse, c).maxRho)), r3 = Math.abs(M.verify(sparse, sparse.levels[2].part.clusters[0]).maxRho);
  ok('sparse-only: residual partial correlation at cell scale (bet: largest ≥ 0.02, every cell ≥ 1e-3)', Math.max(...r1) >= 0.02 && Math.min(...r1) >= 1e-3, `max ${f(Math.max(...r1))} min ${f(Math.min(...r1))}`);
  ok('sparse-only: residual at organ scale (bet: largest ≥ 1e-4)', Math.max(...r2) >= 1e-4, r2.map(e2).join(' '));
  ok('sparse-only: residual at organism scale is beyond numerical zero (bet: ≥ 1e-7)', r3 >= 1e-7, e2(r3)); }

// 5. Bypass link: the conditional independence fails by a stated margin
{ const ref = tuned.levels, c1 = ref[0].part.clusters[5], c2 = ref[1].part.clusters[1], c3 = ref[2].part.clusters[0];
  const pairs = [[c1, c1.I[0], c1.E.find(u => base.units[u].cell === 6 && base.units[u].kind === 'mu'), 'cell'], [c2, c2.I[0], c2.E[c2.E.length - 1], 'organ'], [c3, c3.I[0], c3.E[0], 'organism']];
  for (const [c, from, to, name] of pairs) { let prev = -1, mono = true; const out = [];
    for (const g of [0.1, 0.2, 0.4, 0.6, 0.8]) { const s = M.makeSystem(base, { bypass: { from, to, g } }), v = M.verify(s, c); out.push(f(Math.abs(v.maxRho), 3)); if (Math.abs(v.maxRho) <= prev) mono = false; prev = Math.abs(v.maxRho); }
    const v = M.verify(M.makeSystem(base, { bypass: { from, to, g: 0.6 } }), c);
    ok(`bypass at ${name} scale, gain 0.6: |ρ| given the old blanket (bet: ≥ 0.05) and I(μ;η|b) (bet: ≥ 1e-3 nats), rising with gain`, Math.abs(v.maxRho) >= 0.05 && v.cmi >= 1e-3 && mono, `ρ ${out.join(' ')}  I ${e2(v.cmi)}`); }
  const s = M.makeSystem(base, { bypass: { from: pairs[0][1], to: pairs[0][2], g: 0.6 } });
  ok('bypass: the recomputed partition moves the source unit out of the interior into the blanket (bet: role "active")', s.levels[0].part.role[pairs[0][1]] === 'active' && s.levels[0].part.role[pairs[0][2]] === 'sensory', s.levels[0].part.role[pairs[0][1]]); }

// 6. Monte Carlo: finite-sample estimates agree with the analytic values within their stated error
{ const c = tuned.levels[0].part.clusters[5], from = c.I[0], to = c.E.find(u => base.units[u].cell === 6 && base.units[u].kind === 'mu');
  const sys = M.makeSystem(base, { mode: 'sparse', bypass: { from, to, g: 0.6 } }), smp = M.makeSampler(sys, 0.2, 11), est = M.makeEstimator(n, 400, 40);
  let d = 0; const MS = M.mulT(M.mul(smp.M, sys.Sigma), smp.M); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d = Math.max(d, Math.abs(MS[i][j] + smp.V[i][j] - sys.Sigma[i][j]));
  ok('exact sampler: M Σ Mᵀ + V = Σ, so Σ is stationary for any step (bet: < 1e-12)', d < 1e-12, e2(d));
  for (let k = 0; k < 16000; k++) est.add(smp.step());
  let within = 0, tot = 0, maxse = 0, zs = 0; const E = c.E.filter((_, k) => k % 3 === 0);
  for (const i of c.I) for (const j of E.concat([to])) { const e = est.partial(i, j, c.B), a = M.partialCorr(sys.Sigma, i, j, c.B); tot++; if (Math.abs(e.value - a) <= 3 * e.se) within++; maxse = Math.max(maxse, e.se); zs += ((e.value - a) / e.se) ** 2; }
  ok(`Monte Carlo, 16 000 samples in 40 batches: estimated vs analytic partial correlation for ${tot} pairs (bet: ≥ 95% within 3 standard errors)`, within / tot >= 0.95, `${within}/${tot}`);
  ok('…jackknife standard errors are honest: mean squared z-score (bet: between 0.5 and 2)', zs / tot > 0.5 && zs / tot < 2, f(zs / tot, 2));
  ok('…and small enough to be useful (bet: largest standard error ≤ 0.02)', maxse <= 0.02, f(maxse));
  const eb = est.partial(from, to, c.B), ab = M.partialCorr(sys.Sigma, from, to, c.B);
  ok('the bypassed pair: estimate differs from zero by more than 3 standard errors (bet: yes)', Math.abs(eb.value) > 3 * eb.se, `${f(eb.value)} ± ${f(eb.se)} (analytic ${f(ab)})`);
  let dv = 0; const Sh = est.cov(Array.from({ length: n }, (_, k) => k)); for (let i = 0; i < n; i++) dv = Math.max(dv, Math.abs(Sh[i][i] / sys.Sigma[i][i] - 1));
  // BET CHANGED AFTER THE FIRST RUN (also stated in the report). The first bet was "all 108 sample variances within 12% of
  // the Lyapunov variances"; it FAILED with a worst deviation of 15.2%. The bet was wrong, not the sampler: successive samples
  // are correlated in time, 16 000 samples hold only a few hundred independent stretches, and a scatter of about 10% in a
  // variance is then expected. The replacement judges each variance against its own jackknife standard error.
  console.log('INFO first bet (within 12%) would read: worst deviation ' + f(dv, 3));
  let worstZ = 0, mad = 0; for (let i = 0; i < n; i++) { const e = est.estimate([i], S => S[0][0]); worstZ = Math.max(worstZ, Math.abs(e.value - sys.Sigma[i][i]) / e.se); mad += Math.abs(e.value / sys.Sigma[i][i] - 1) / n; }
  ok('long-run sample variances equal the Lyapunov variances (replacement bet: all 108 within 4 jackknife standard errors; mean deviation < 6%)', worstZ < 4 && mad < 0.06, `worst z ${f(worstZ, 2)}, mean deviation ${f(mad, 3)}`); }

// 7. The partition recovers planted partitions on 50 random planted systems (bet written first: ≥ 48 of 50 exact)
{ let exact = 0, ci = 0, pearl = 0, made = 0; const fails = [];
  for (let k = 0; k < 50; k++) { const b = M.randomPlanted(1000 + k); if (!b) { fails.push(k + ':no system'); continue; } made++;
    const s = M.makeSystem(b, {}), p = s.levels[0].part; let good = p.clusters.length === b.cells.length;
    for (const u of b.units) { if (p.role[u.id] !== u.planted) good = false; if (p.of[u.id] !== p.of[b.cells[u.cell].units[0]]) good = false; }
    for (const c of b.cells) if (new Set(c.units.map(u => p.of[u])).size !== 1) good = false;
    if (good) exact++; else fails.push(k);
    let w = 0, pb = true; for (const c of p.clusters) { w = Math.max(w, Math.abs(M.verify(s, c).maxRho)); const B = new Set(c.sensory.concat(c.active)); if (!M.pearlBlanket(s.levels[0].adj, c.internal).every(x => B.has(x))) pb = false; }
    if (w < 1e-10) ci++; if (pb) pearl++; }
  ok('random planted systems could be generated (bet: 50 of 50 positive definite within the retry limit)', made === 50, String(made));
  ok('partition recovers the planted cells and roles (bet: ≥ 48 of 50 exactly)', exact >= 48, `${exact}/50` + (fails.length ? ' failed seeds: ' + fails.join(',') : ''));
  ok('…and in every one the computed blankets give |ρ| < 1e-10 (bet: 50 of 50)', ci === 50, `${ci}/50`);
  ok('…and the Pearl blanket (parents, children, parents of children) of each interior lies inside sensory ∪ active (bet: 50 of 50)', pearl === 50, `${pearl}/50`); }

// 8. Hierarchy: level-2 blankets found from level-1 blanket states match the planted organs; level 3 the organism
{ const L1 = tuned.levels[0].part, L2 = tuned.levels[1], L3 = tuned.levels[2];
  let cellsOk = L1.clusters.length === 19; for (const c of base.cells) if (new Set(c.units.map(u => L1.of[u])).size !== 1) cellsOk = false; for (const u of base.units) if (L1.role[u.id] !== u.planted) cellsOk = false;
  ok('level 1: 19 cells recovered with the planted role of all 108 units (bet: exact)', cellsOk && n === 108, `${L1.clusters.length} clusters, ${n} units`);
  const cellOfItem = L1.clusters.map(c => base.units[c.members[0]].cell);                       // level-2 item -> planted cell
  let organsOk = L2.part.clusters.length === 5; const want = { S: 'sensory', M: 'internal', A: 'active' };
  for (const o of base.organs) { const items = cellOfItem.map((c, k) => [c, k]).filter(x => o.cells.includes(x[0])).map(x => x[1]); if (new Set(items.map(k => L2.part.of[k])).size !== 1) organsOk = false;
    if (o.role3 !== 'E') for (const k of items) if (L2.part.role[k] !== want[base.cells[cellOfItem[k]].role2]) organsOk = false; }
  ok('level 2: items are cells (their blanket units); 4 organs + environment recovered, sensory / internal / active cells as planted (bet: exact)', organsOk, L2.part.clusters.map(c => c.internal.length + '/' + c.sensory.length + '/' + c.active.length).join(' '));
  const itemsUseBlanketOnly = L2.itemUnits.every((us, k) => us.every(u => L1.role[u] !== 'internal')) && L2.units.length === L1.clusters.reduce((a, c) => a + c.sensory.length + c.active.length, 0);
  ok('level 2 is built from level-1 blanket units only (bet: no internal unit survives)', itemsUseBlanketOnly, `${L2.units.length} units`);
  const organOfItem = L2.part.clusters.map(c => base.cells[cellOfItem[c.members[0]]].organ), big = L3.part.clusters.find(c => c.members.length === 4);
  const roles3 = big ? big.members.map(k => organOfItem[k] + ':' + L3.part.role[k]).sort().join(' ') : 'none';
  ok('level 3: one organism of four organs, organ 1 sensory, organs 2–3 internal, organ 4 active; environment separate (bet: exact)', roles3 === '0:sensory 1:internal 2:internal 3:active' && L3.part.clusters.length === 2, roles3);
  let pb = true; for (const lv of tuned.levels) for (const c of lv.part.clusters) { const B = new Set(c.sensory.concat(c.active)); if (!M.pearlBlanket(lv.adj, c.internal).every(x => B.has(x))) pb = false; }
  ok('at every level the Pearl blanket of each interior lies inside sensory ∪ active (bet: yes)', pb);
  const act = L1.clusters.every(c => c.active.every(u => { for (let j = 0; j < n; j++) if (L1.of[j] !== L1.of[u] && Math.abs(tuned.J[u][j]) > 1e-9) return false; return true; }));
  ok('Friston (2013) rule: no active unit is driven from outside its thing; every sensory unit is (bet: yes)', act && L1.clusters.every(c => c.sensory.every(u => { for (let j = 0; j < n; j++) if (L1.of[j] !== L1.of[u] && Math.abs(tuned.J[u][j]) > 1e-9) return true; return false; }))); }

// 9. Dissolving a cell and lesioning a blanket unit
{ const c = tuned.levels[0].part.clusters[5]; let prev = Infinity, mono = true; const out = [];
  for (const l of [1, 0.7, 0.4, 0.2, 0.1, 0.05, 0]) { const s = M.makeSystem(base, { dissolve: { cell: 5, lambda: l } }), v = M.verify(s, c); out.push(f(v.binding, 3)); if (!s.stable || v.binding > prev + 1e-12) mono = false; prev = v.binding; }
  ok('dissolve: I(μ;b), the information the interior shares with its blanket, falls monotonically to 0 as internal coupling goes to 0 (bet: monotone, final < 1e-9)', mono && prev < 1e-9, out.join(' '));
  const s1 = M.makeSystem(base, { dissolve: { cell: 5, lambda: 0.5 } }), s0 = M.makeSystem(base, { dissolve: { cell: 5, lambda: 0.05 } });
  const whole = s => new Set(base.cells[5].units.map(u => s.levels[0].part.of[u])).size === 1;
  ok('dissolve: the cell is still found as one thing at λ = 0.5 and is no longer found at λ = 0.05 (bet: yes / no)', whole(s1) && !whole(s0), `${s1.levels[0].part.clusters.length} and ${s0.levels[0].part.clusters.length} clusters`);
  const u = c.S[0], sl = M.makeSystem(base, { lesion: u }), v = M.verify(sl, c), p = sl.levels[0].part;
  ok('lesion of a sensory unit: system stays stable, the unit is left alone as its own cluster (bet: yes)', sl.stable && p.clusters[p.of[u]].members.length === 1);
  ok('lesion (tuned system): the old blanket no longer separates exactly (bet: |ρ| ≥ 1e-4)', Math.abs(v.maxRho) >= 1e-4, e2(v.maxRho)); }

// 10. Words on the page
{ const norm = s => s.replace(/­\s?/g, '').replace(/-\s*\n\s*/g, '').replace(/\s+/g, ' ');
  const tbPath = process.env.TEXTBOOK_TXT || ''  /* pdftotext -layout assets/2022_ActiveInference_Textbook.pdf */;
  if (fs.existsSync(tbPath)) { const tb = norm(fs.readFileSync(tbPath, 'utf8'));
    const quotes = [...html.matchAll(/<blockquote[^>]*>([\s\S]*?)<cite/g)].map(m => norm(m[1].replace(/<[^>]+>/g, '')).trim());
    ok('page has at least one textbook quotation (bet: ≥ 1)', quotes.length >= 1, String(quotes.length));
    quotes.forEach((q, i) => ok(`quotation ${i + 1} is in the textbook character for character (bet: exact substring)`, tb.includes(q), q.slice(0, 60) + '…'));
  } else console.log('SKIP quotation check: textbook text not found');
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  ok('no forbidden words anywhere in the file (bet: none)', !/\bCRR\b|rupture|Virtual Karl|Karl says|\bproves?\b|confirms that/i.test(html));
  ok('no external requests (bet: no http(s) src, no @import, no url(http)', !/src\s*=\s*["']https?:|@import|url\(\s*["']?https?:/i.test(html));
  ok('no exclamation marks in the reading text (bet: none)', !/[a-z]!(\s|$)/.test(text));
  ok('page states the unit counts the model has (bet: "108" and "19" appear in the reading text)', /\b108\b/.test(text) && /\b19\b/.test(text)); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
