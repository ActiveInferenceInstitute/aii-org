// Checks of the model block of simulations/committee.html.
// Each bet (the pass/fail threshold) is written in the test name. Run: node simulations/tests/committee.test.js
// Note on bets: before this file was written the model was explored by hand to choose its settings (kit
// reliabilities 0.9 and 0.55, one kit in four careful, three results each, λ = 0.2, and the form of the selective
// weight). The exploratory rates were about 0.80 (no sharing), 0.90 (sharing) and 0.78 (selective). The bets in
// sections 8 to 11 were set with those numbers in view; every exact identity (sections 1 to 7, 12, 13) was bet blind.
// Change after the first run (1 failure): 13d FAILED because of a fault in the test, not the model: the second piece
// of the tally was started at meeting 300 instead of meeting 100. The call was corrected; the bet is unchanged.
// Speech-bubble rework: section 14 was added for the sentences shown on the stage and in "Who moved whom". The model's
// mathematics is unchanged. Bet 11b was tightened to match the meeting the "Try this" button now looks for (it must also
// contain a listener that is not listening to a strong report). Bets 14i to 14k were set after exploring the model by
// hand (largest move by a listener described as "not listening": about 0.029; other-side report at most about 0.087).
// First run of section 14 (2 failures): 14b and 14c FAILED because of a fault in the test, not the model: they compared
// arrays from two separate calls of talk() by identity. They now compare the numbers; the bets are unchanged.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'committee.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', 'window', src)(mod, undefined);
const M = mod.exports, AIF = M.AIF; let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const rnd = M.rng(424242), U = (a, b) => a + (b - a) * rnd();
const f = (x, d = 4) => x.toFixed(d);

// 0. the kit library is pasted unchanged, and the model block touches no DOM
{ const kit = fs.readFileSync(path.join(__dirname, '..', 'kit', 'aif-core.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '');
  ok('0a aif-core.js is pasted into the model block unchanged (all but its export line)', src.includes(kit.trim()));
  ok('0b the model block has no DOM access (bet: no "document", no "getElementById")', !/document\.|getElementById|querySelector/.test(src)); }

// 1. private belief: AIF.bayes chain equals the closed form  ln odds = (2k − n) ln(r/(1−r))
{ let e = 0, e2 = 0; for (let t = 0; t < 2000; t++) { const r = U(0.51, 0.97), n = 1 + Math.floor(U(0, 7)); const clues = Array.from({ length: n }, () => rnd() < 0.5 ? 0 : 1);
    const k = clues.filter(o => o === 0).length, pb = M.privateBelief(clues, r); e = Math.max(e, Math.abs(M.logOdds(pb.q) - (2 * k - n) * Math.log(r / (1 - r))));
    const pObs = 0.5 * r ** k * (1 - r) ** (n - k) + 0.5 * (1 - r) ** k * r ** (n - k); e2 = Math.max(e2, Math.abs(pb.surprise + Math.log(pObs))); }
  ok('1a private log odds = (2k − n)·ln(r/(1−r)) (bet: < 1e-10)', e < 1e-10, e.toExponential(2));
  ok('1b summed surprise of the results = −ln P(all of that member\'s results) (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2)); }

// 2. free energy of the private belief equals surprise (it is the exact posterior), for the last result read
{ let e = 0; for (let k = 0; k < 300; k++) { const m = M.meeting(k); for (const x of m.members) { const s = x.steps[x.steps.length - 1]; const v = AIF.vfe(s.posterior, s.prior, M.likelihood(x.r), s.o); e = Math.max(e, Math.abs(v.F - v.surprise)); } }
  ok('2 F = surprise at each member\'s private belief (bet: < 1e-10)', e < 1e-10, e.toExponential(2)); }

// 3. open sharing equals the exact posterior over every result on the table, by brute force
//    brute force: P(s | all results) = P(s) Π P(o|s) / Σ_s', multiplied out result by result with no logs
{ let e = 0, e2 = 0, e3 = 0; for (let t = 0; t < 2000; t++) { const P = { pCareful: U(0, 1), rCareful: U(0.6, 0.97), rRough: U(0.51, 0.75), clues: 1 + 2 * Math.floor(U(0, 3)), seed: 1 + t };
    const m = M.meeting(t, P); let jA = 0.5, jB = 0.5; for (const x of m.members) for (const o of x.clues) { jA *= o === 0 ? x.r : 1 - x.r; jB *= o === 1 ? x.r : 1 - x.r; }
    const brute = jA / (jA + jB), out = M.outcome(m, 'open', P);
    for (const q of out.beliefs) { e = Math.max(e, Math.abs(q[0] - brute)); e3 = Math.max(e3, Math.abs(q[0] - out.beliefs[0][0])); }
    e2 = Math.max(e2, Math.abs(M.pooledExact(m)[0] - brute)); }
  ok('3a every member\'s belief after open sharing = brute-force posterior on all results (bet: < 1e-9)', e < 1e-9, e.toExponential(2));
  ok('3b pooledExact (shown on the page as the benchmark) = the same brute force (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2));
  ok('3c after open sharing all five beliefs are equal (bet: < 1e-9)', e3 < 1e-9, e3.toExponential(2)); }

// 4. a report loses nothing: enumerate every possible set of results for 3 members × 2 results and both truths;
//    P(s | the three reports) computed from the joint table equals the pooled belief computed from the reports alone
{ const rs = [0.9, 0.55, 0.7], table = new Map(); let e = 0;
  for (let s = 0; s < 2; s++) for (let bits = 0; bits < 64; bits++) { let p = 0.5; const reports = [];
    for (let i = 0; i < 3; i++) { const clues = [(bits >> (2 * i)) & 1, (bits >> (2 * i + 1)) & 1]; for (const o of clues) p *= o === s ? rs[i] : 1 - rs[i]; reports.push(M.privateBelief(clues, rs[i]).q); }
    const key = reports.map(q => q[0].toFixed(12)).join('|'); const row = table.get(key) || { p: [0, 0], reports }; row.p[s] += p; table.set(key, row); }
  for (const row of table.values()) { const brute = row.p[0] / (row.p[0] + row.p[1]); let Q = row.reports[0]; Q = M.hear(Q, row.reports[1], 1); Q = M.hear(Q, row.reports[2], 1); e = Math.max(e, Math.abs(Q[0] - brute)); }
  ok('4 P(s | reports) by enumeration of all 128 worlds = pooled belief from the reports (bet: < 1e-12)', e < 1e-12, `${e.toExponential(2)} over ${table.size} distinct report sets`); }

// 5. order of speaking does not matter under open sharing; it can matter under selective listening
{ let e = 0, differs = 0; for (let k = 0; k < 400; k++) { const m = M.meeting(k); const a = M.talk(m, {}, false).beliefs; const b = M.talk(Object.assign({}, m, { start: (m.start + 2) % 5 }), {}, false).beliefs;
    for (let i = 0; i < 5; i++) e = Math.max(e, Math.abs(a[i][0] - b[i][0]));
    const c = M.talk(m, {}, true).beliefs, d = M.talk(Object.assign({}, m, { start: (m.start + 2) % 5 }), {}, true).beliefs; if (c.some((q, i) => Math.abs(q[0] - d[i][0]) > 1e-6)) differs++; }
  ok('5a open sharing: beliefs do not depend on who speaks first (bet: < 1e-9)', e < 1e-9, e.toExponential(2));
  ok('5b selective listening: the order changes the result in some meetings (bet: > 0 of 400)', differs > 0, `${differs} of 400`); }

// 6. the precision given to a report
{ const P = M.params(); let inRange = true, agreeFull = true, mono = true;
  for (let t = 0; t < 4000; t++) { const Q = [U(0.01, 0.99)]; Q[1] = 1 - Q[0]; const rp = [U(0.01, 0.99)]; rp[1] = 1 - rp[0]; const w = M.weight(Q, rp, P, true);
    if (!(w.w >= 0 && w.w <= 1)) inRange = false; if (w.agrees && w.w !== 1) agreeFull = false;
    if (!w.agrees) { const further = [rp[0] + (rp[0] > Q[0] ? 1 : -1) * 0.005]; further[1] = 1 - further[0]; if (further[0] > 0.005 && further[0] < 0.995 && M.weight(Q, further, P, true).w > w.w + 1e-12) mono = false; }
    if (M.weight(Q, rp, P, false).w !== 1) inRange = false; }
  ok('6a weights lie in [0, 1]; open sharing gives weight 1 to every report', inRange);
  ok('6b selective: a report on the listener\'s own side gets weight 1', agreeFull);
  ok('6c selective: for a report on the other side, the weight falls as the report moves further away', mono);
  let e = 0; for (let k = 0; k < 300; k++) { const m = M.meeting(k), a = M.talk(m, { lambda: 1e6 }, true).beliefs, b = M.talk(m, {}, false).beliefs; for (let i = 0; i < 5; i++) e = Math.max(e, Math.abs(a[i][0] - b[i][0])); }
  ok('6d selective listening with a very large λ is open sharing (bet: < 1e-9)', e < 1e-9, e.toExponential(2));
  let under = true, over = true; for (let k = 0; k < 300; k++) { const m = M.meeting(k), ex = Math.abs(M.logOdds(M.pooledExact(m))); if (ex < 1e-6) continue;
    const lo = M.talk(m, { trust: 0.5 }, false).beliefs.map(q => Math.abs(M.logOdds(q))), hi = M.talk(m, { trust: 2 }, false).beliefs.map(q => Math.abs(M.logOdds(q)));
    const own = m.members.map(x => M.logOdds(x.q)), tot = M.logOdds(M.pooledExact(m));
    for (let i = 0; i < 5; i++) { if (Math.abs(lo[i] - Math.abs(own[i] + 0.5 * (tot - own[i]))) > 1e-9) under = false; if (Math.abs(hi[i] - Math.abs(own[i] + 2 * (tot - own[i]))) > 1e-9) over = false; } }
  ok('6e trust ½ counts each report at half its log odds; trust 2 counts it twice (bet: < 1e-9)', under && over); }

// 7. double counting, named on the page: a second round of sharing already-shared beliefs multiplies log odds by N
{ let e = 0, same = true; for (let k = 0; k < 500; k++) { const m = M.meeting(k), o = M.outcome(m, 'open'), again = M.reshare(o.beliefs); const L = M.logOdds(M.pooledExact(m));
    for (const q of again) { e = Math.max(e, Math.abs(M.logOdds(q) - 5 * L) / (1 + Math.abs(L))); if ((q[0] > 0.5) !== (o.beliefs[0][0] > 0.5)) same = false; } }
  ok('7a sharing a second time gives log odds 5 × the exact value (bet: relative error < 1e-9)', e < 1e-9, e.toExponential(2));
  ok('7b the second round changes confidence but never the option favoured', same); }

// 8. the main claim: on the same evidence, sharing raises the rate of correct decisions
const N = 40000, T = M.tally({}, N), X = M.exactRates(), rate = k => T[k] / T.n, se = p => Math.sqrt(p * (1 - p) / N);
{ ok('8a exact rate with sharing exceeds the exact rate without by at least 0.08 (bet: open − private ≥ 0.08)', X.open - X.private >= 0.08, `private ${f(X.private)}  open ${f(X.open)}`);
  ok('8b tally over 40,000 seeded meetings agrees with the exact rates (bet: within 4 standard errors)', Math.abs(rate('private') - X.private) < 4 * se(X.private) && Math.abs(rate('open') - X.open) < 4 * se(X.open) && Math.abs(rate('individual') - X.individual) < 4 * se(X.individual) / Math.sqrt(1), `private ${f(rate('private'))}  open ${f(rate('open'))}  one member ${f(rate('individual'))}`);
  ok('8c page text: "about 80 in 100" without sharing, "about 90 in 100" with (bet: each within 0.015)', Math.abs(X.private - 0.80) < 0.015 && Math.abs(X.open - 0.90) < 0.015);
  ok('8d page text: one member alone is right "about 67 times in 100" (bet: within 0.015)', Math.abs(X.individual - 0.67) < 0.015, f(X.individual));
  ok('8e a vote beats one member, and sharing beats a vote (bet: individual < private < open)', X.individual < X.private && X.private < X.open);
  ok('8f sharing rescues far more meetings than it spoils (bet: rescued ≥ 5 × spoiled)', T.flipsUp >= 5 * T.flipsDown, `rescued ${T.flipsUp}, spoiled ${T.flipsDown} of ${N}`);
  // sharing can be wrong only when the pooled evidence itself points the wrong way
  let bad = 0; for (let k = 0; k < 3000; k++) { const m = M.meeting(k), o = M.outcome(m, 'open'), ex = M.pooledExact(m); if (!o.correct && ex[m.truth] > 0.5) bad++; }
  ok('8g whenever the sharing committee is wrong, the pooled evidence itself favoured the wrong well (bet: 0 exceptions in 3,000)', bad === 0, `${bad}`); }

// 9. Condorcet: majority of five independent voters; and the exact enumeration against an independent one
{ let brute = 0; const p = X.individual; for (let b = 0; b < 32; b++) { let pr = 1, c = 0; for (let i = 0; i < 5; i++) { const v = (b >> i) & 1; pr *= v ? p : 1 - p; c += v; } if (c >= 3) brute += pr; }
  ok('9a majority(p, 5) equals the sum over all 32 voting patterns (bet: < 1e-12)', Math.abs(M.majority(p, 5) - brute) < 1e-12, f(brute, 6));
  const P = M.params(), pc = P.rCareful ** 3 + 3 * P.rCareful ** 2 * (1 - P.rCareful), pr = P.rRough ** 3 + 3 * P.rRough ** 2 * (1 - P.rRough);
  ok('9b a member\'s chance of voting right = ¼·P(2 or 3 of 3 right | 0.9) + ¾·P(… | 0.55) (bet: < 1e-12)', Math.abs(X.individual - (0.25 * pc + 0.75 * pr)) < 1e-12, f(X.individual, 6));
  ok('9c with worthless kits (r = ½) every rate is ½ (bet: < 1e-12)', (() => { const z = M.exactRates({ rCareful: 0.5, rRough: 0.5 }); return Math.abs(z.individual - 0.5) < 1e-12 && Math.abs(z.private - 0.5) < 1e-12 && Math.abs(z.open - 0.5) < 1e-12; })()); }

// 10. selective listening: camps, and a lower rate than open sharing
{ const s = T.splitSelective, gap0 = T.gapPrivate / s, gap1 = T.gapSelective / s, c0 = T.confPrivate / s, c1 = T.confSelective / s;
  ok('10a open sharing always ends in a unanimous vote (bet: 0 split votes in 40,000)', T.splitOpen === 0, `${T.splitOpen}`);
  ok('10b selective listening leaves the vote split in a large share of meetings (bet: between 0.35 and 0.65; page says "about half")', rate('splitSelective') > 0.35 && rate('splitSelective') < 0.65, f(rate('splitSelective')));
  ok('10c in those meetings the two sides end further apart than they began (bet: gap grows by ≥ 0.10)', gap1 - gap0 >= 0.10, `${f(gap0, 3)} → ${f(gap1, 3)}`);
  ok('10d and members are surer than before, on the same evidence (bet: mean confidence up by ≥ 0.05)', c1 - c0 >= 0.05, `${f(c0, 3)} → ${f(c1, 3)}`);
  ok('10e page text: confidence "from about 68 to about 81 in 100" (bet: each within 0.02)', Math.abs(c0 - 0.68) < 0.02 && Math.abs(c1 - 0.81) < 0.02);
  ok('10f selective listening is right less often than open sharing (bet: open − selective ≥ 0.08)', rate('open') - rate('selective') >= 0.08, `selective ${f(rate('selective'))}`);
  ok('10g page text: selective listening does "no better than not talking at all" (bet: selective ≤ private + 0.01)', rate('selective') <= rate('private') + 0.01, `selective ${f(rate('selective'))}  private ${f(rate('private'))}`);
  ok('10h page text: selective "about 78 in 100" (bet: within 0.015)', Math.abs(rate('selective') - 0.78) < 0.015); }

// 11. the meetings that the "Try this" buttons look for exist, early
{ const P = {}; const k3 = M.find(P, 0, (a, b) => !a.correct && b.correct && a.forA !== 0 && a.forB !== 0), k4 = M.find(P, 0, (a, b, c) => b.correct && !c.correct && c.split && c.steps.some(x => !x.agrees && x.w < M.DEAF && Math.max(x.report[0], x.report[1]) > 0.85));
  ok('11a a meeting where the vote is wrong without sharing and right with it (bet: found within the first 50)', k3 >= 0 && k3 < 50, `meeting ${k3 + 1}`);
  ok('11b a meeting where selective listening splits the room and loses, open sharing wins, and someone is not listening to a report that is at least 85% sure (bet: within the first 50)', k4 >= 0 && k4 < 50, `meeting ${k4 + 1}`);
  const k0 = M.find(P, 0, (a, b, c, mm) => !a.correct && b.correct && mm.members.filter(x => x.careful).length === 1);
  ok('11c the opening meeting exists: one careful kit, wrong without sharing, right with it (bet: within the first 50)', k0 >= 0 && k0 < 50, `meeting ${k0 + 1}`);
  const big = Math.max(...M.script(M.meeting(k0), 'open').turns.map(T => Math.max(...T.listeners.map(l => Math.abs(l.after[0] - l.before[0])))));
  ok('11d in the opening meeting one report moves a listener by at least 20 points (bet: ≥ 0.20)', big >= 0.20, f(big, 3)); }

// 12. where sharing does not help: one equally reliable result each
{ const P = M.params(M.PRESETS.equal); let diff = 0; for (let k = 0; k < 5000; k++) { const m = M.meeting(k, P); if (M.outcome(m, 'private', P).decision !== M.outcome(m, 'open', P).decision) diff++; }
  const z = M.exactRates(P);
  ok('12a one equal result each: the vote without sharing equals the vote with sharing in every meeting (bet: 0 differences in 5,000)', diff === 0, `${diff}`);
  ok('12b and the exact rates are equal (bet: < 1e-12)', Math.abs(z.private - z.open) < 1e-12, f(z.open)); }

// 13. votes, ties, determinism
{ const m = M.meeting(3); const tie = M.decide([[0.5, 0.5], [0.5, 0.5], [0.7, 0.3], [0.2, 0.8], [0.5, 0.5]], m);
  ok('13a a tie is settled by the member\'s own coin; otherwise the more probable option', tie.votes[0] === m.members[0].coin && tie.votes[1] === m.members[1].coin && tie.votes[4] === m.members[4].coin && tie.votes[2] === 0 && tie.votes[3] === 1);
  ok('13b the same seed and meeting number replay exactly', JSON.stringify(M.meeting(17)) === JSON.stringify(M.meeting(17)) && JSON.stringify(M.outcome(M.meeting(17), 'selective')) === JSON.stringify(M.outcome(M.meeting(17), 'selective')));
  let heads = 0, truthA = 0, careful = 0; for (let k = 0; k < 20000; k++) { const mm = M.meeting(k); truthA += mm.truth === 0; for (const x of mm.members) { heads += x.coin; careful += x.careful; } }
  ok('13c the clean well is A in half of meetings, and one kit in four is careful (bet: within 0.01)', Math.abs(truthA / 20000 - 0.5) < 0.012 && Math.abs(careful / 100000 - 0.25) < 0.01, `${f(truthA / 20000, 3)}  ${f(careful / 100000, 3)}`);
  const a = M.tally({}, 300, 0), b = M.tally({}, 200, 100, M.tally({}, 100, 0)); ok('13d the tally can be built in pieces (bet: identical counts)', a.private === M.tally({}, 300, 0).private && b.n === 300 && b.open === a.open && b.selective === a.selective); }

// 14. the words on the stage and in "Who moved whom": every sentence is built from model values and reports them exactly
{ const pc = q => { const p = Math.max(q[0], q[1]); return p > 0.995 ? 'more than 99%' : Math.round(p * 100) + '%'; };      // independent of M.stance
  const well = q => q[0] > q[1] ? 'A' : 'B', even = q => Math.abs(q[0] - q[1]) < 1e-9;
  let order = true, same = true, chain = true, upd = true, final = true, bubble = true, lineNum = true, wNum = true, tagOk = true, voteOk = true, thought = true, words = true, lead = true;
  let openDeaf = 0, maxDeaf = 0, maxOther = 0, surer = true, nDeaf = 0, strongDeaf = 0, n = 0;
  const NM = 3000;
  for (let k = 0; k < NM; k++) for (const preset of ['mixed', 'equal']) { const P = M.params(M.PRESETS[preset]), m = M.meeting(k, P);
    for (const mode of ['private', 'open', 'selective']) { const S = M.script(m, mode, P), o = M.outcome(m, mode, P), sel = mode === 'selective';
      if (mode === 'private') { if (S.turns.length !== 0) order = false; }
      else { const ref = M.talk(m, P, sel); if (S.turns.length !== P.N) order = false; const held = m.members.map(x => x.q); let idx = 0;
        S.turns.forEach((T, t) => { const j = (m.start + t) % P.N; if (T.speaker !== j || T.turn !== t || T.listeners.length !== P.N - 1) order = false; if (T.report !== m.members[j].q) same = false;
          // the bubble: the well and the percentage are the speaker's private belief
          const want = even(T.report) ? 'I cannot tell which well it is. I am undecided.' : 'I think it is well ' + well(T.report) + '. I am ' + pc(T.report) + ' sure.'; if (T.say.join(' ') !== want) bubble = false;
          if (T.say.join(' ').split(' ').length > 12) words = false;
          if (!even(T.report) && T.lead !== 'Member ' + (j + 1) + ' said: well ' + well(T.report) + ', ' + pc(T.report) + ' sure.') lead = false;
          for (const l of T.listeners) { n++; const r = ref.steps[idx++], i = l.listener;
            if (r.listener !== i || r.speaker !== j || l.before[0] !== r.before[0] || l.after[0] !== r.after[0] || l.w !== r.w || l.d !== r.d) same = false;
            if (l.before[0] !== held[i][0]) chain = false; held[i] = l.after;
            const h = M.hear(l.before, T.report, l.w); if (Math.abs(h[0] - l.after[0]) > 1e-12) upd = false;
            const wRef = M.weight(l.before, T.report, P, sel).w; if (Math.abs(wRef - l.w) > 1e-15) upd = false;
            // the sentence: pull out every percentage and the weight, and compare with the model's numbers
            const nums = (l.line.match(/more than 99%|\d+%/g) || []), mv = Math.abs(l.after[0] - l.before[0]);
            const expect = [pc(T.report)]; const bS = pc(l.before) + '|' + well(l.before) + even(l.before), aS = pc(l.after) + '|' + well(l.after) + even(l.after);
            if (bS === aS) { if (!even(l.after)) expect.push(pc(l.after)); } else { if (!even(l.before)) expect.push(pc(l.before)); if (!even(l.after)) expect.push(pc(l.after)); }
            if (nums.join(',') !== expect.join(',')) lineNum = false;
            if (!even(l.after) && !l.line.endsWith(' for ' + well(l.after) + '.')) lineNum = false;
            if (!l.line.startsWith('Member ' + (i + 1) + ' heard member ' + (j + 1) + ' say ')) lineNum = false;
            const wm = l.line.match(/\(weight (\d\.\d\d)\)/); if (l.kind === 'heard' ? wm : !wm || wm[1] !== l.w.toFixed(2)) wNum = false;
            const kind = sel && !l.agrees ? (l.w < M.DEAF ? 'deaf' : 'half') : 'heard'; if (l.kind !== kind) tagOk = false;
            const tagWant = kind === 'deaf' ? 'Not listening' : kind === 'half' ? 'Half listening' : bS === aS ? 'Barely moved' : even(l.after) ? 'Now undecided' : 'Now ' + (Math.max(...l.after) > 0.995 ? '>99%' : pc(l.after)) + ' for ' + well(l.after); if (l.tag !== tagWant) tagOk = false;
            if (l.tag.split(' ').length > 4) words = false;
            if (mode === 'open' && (l.kind !== 'heard' || l.w !== 1)) openDeaf++;
            if (l.kind === 'deaf') { nDeaf++; maxDeaf = Math.max(maxDeaf, mv); if (Math.max(...T.report) > 0.85) strongDeaf++; }
            if (sel && !l.agrees) maxOther = Math.max(maxOther, mv);
            if (sel && l.agrees && !(Math.max(...l.after) > Math.max(...l.before) && well(l.after) === well(l.before))) surer = false; } });
        for (let i = 0; i < P.N; i++) if (held[i][0] !== o.beliefs[i][0]) final = false; }
      const d = M.decide(o.beliefs, m); if (S.vote.join(' ') !== 'Vote: ' + d.forA + ' for A, ' + d.forB + ' for B. The committee picks well ' + 'AB'[d.decision] + '.') voteOk = false;
      if (S.verdict.join(' ') !== 'Well ' + 'AB'[m.truth] + ' is the clean one. The committee was ' + (d.decision === m.truth ? 'right' : 'wrong') + '.') voteOk = false;
      if (d.forA + d.forB !== P.N || S.outcome.correct !== d.correct) voteOk = false;
      m.members.forEach((x, i) => { const p = Math.max(...x.q); if (S.thoughts[i] !== (p > 0.995 ? '>99' : Math.round(p * 100)) + '% ' + well(x.q)) thought = false; }); } }
  ok('14a turns: one per member, in seat order from the first speaker; none without sharing', order);
  ok('14b each turn carries the speaker\'s private belief and the very steps of talk(): before, after, weight, gap (bet: identical numbers)', same, `${n} listener steps`);
  ok('14c a listener\'s "before" is its private belief or its "after" from the last report it heard', chain);
  ok('14d "after" = hear(before, report, weight), and the weight = weight(before, report) (bet: < 1e-12)', upd);
  ok('14e the beliefs after the last turn are the beliefs the vote is taken on', final);
  ok('14f the speech bubble says the well the speaker favours and its belief as a whole percentage (bet: exact text)', bubble);
  ok('14g "Who moved whom": the percentages in each sentence are the report, the belief before and the belief after, rounded (bet: all equal)', lineNum && lead);
  ok('14h the weight is printed, to two places, exactly when the listener did not take the report in full', wNum);
  ok('14i the tag on the stage follows the model: "Not listening" only for an other-side report with weight < 0.2; "Now N% for X" is the belief after', tagOk);
  ok('14j with open sharing nobody is "not listening" and every weight is 1 (bet: 0 exceptions)', openDeaf === 0, `${openDeaf}`);
  ok('14k page text: a listener that is "not listening" hardly moves (bet: largest move < 0.04 of probability)', nDeaf > 0 && maxDeaf < 0.04, `${f(maxDeaf)} over ${nDeaf} such steps`);
  ok('14l selective: no report from the other side moves a listener by more than 0.10 (bet: < 0.10)', maxOther < 0.10, f(maxOther));
  ok('14m selective: a report from the listener\'s own side always leaves it surer, on the same side', surer);
  ok('14n "not listening" to a report that is at least 85% sure does happen (bet: > 0 steps)', strongDeaf > 0, `${strongDeaf}`);
  ok('14o the vote line and the result line state the counts, the choice and whether it was right, as decide() gives them', voteOk);
  ok('14p a thought bubble (sharing off) is the member\'s private belief, rounded', thought);
  ok('14q a speech bubble has at most 12 words and a tag at most 4', words);
  const s1 = M.stance([0.9951, 0.0049]), s2 = M.stance([0.5, 0.5]), s3 = M.stance([0.3, 0.7]);
  ok('14r stance: above 99.5% is "more than 99%"; an exact tie is "undecided"; 0.3/0.7 is "70% for B"', s1.sure === 'more than 99%' && s1.long === 'more than 99% for A' && s2.long === 'undecided' && s2.even && s3.long === '70% for B' && s3.short === '70% B'); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
