// Checks of the model block of simulations/hide_and_seek.html.
// Each bet (the pass/fail threshold) is written in the test name. Run: node simulations/tests/hide_and_seek.test.js
// Note on bets: before this file was written the model was explored by hand to choose its settings (chances of
// moving, pausing and turning; how well a child sees in the pair of places it is watching and in the other pair).
// The exploratory rates over 300 games were about 0.46 and 0.83 (belief on Mum's true place, alone and whispering),
// 0.71 and 0.99 (already looking the right way) and 2.1 and 1.1 nats (surprise as she walks into view). The bets in
// sections 9 to 12 were set with those numbers in view; every exact identity (sections 1 to 8, 13) was bet blind.
// Change after the first run (1 failure): 10d FAILED because of a fault in the test, not the model. The test expected
// pPause/(pPause + pTurn) = 0.6 and the model gave 0.673: the hand calculation had left out that a sighting "where she
// was" can also be a sighting one place out after she has moved on. The expected value now includes that term and
// the bet is tightened from 0.03 to 1e-12. The test 12e also printed that in those steps the shared belief on her true
// place is under one half only about one time in five, so the page's sentence that the children "are then wrong
// together" was too strong; the page's words were changed (see 12f), not the bet.
// After the first 2,000-game run the page's rounded figures were set to the computed ones (72 for 0.7215 and 2.0 for
// 2.045, where the 300-game exploration had suggested 71 and 2.1); the tolerances were not changed.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'hide_and_seek.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', 'window', src)(mod, undefined);
const M = mod.exports, AIF = M.AIF; let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const rnd = M.rng(424242), U = (a, b) => a + (b - a) * rnd();
const f = (x, d = 4) => x.toFixed(d);
const page = id => { const m = html.match(new RegExp('id="' + id + '">([^<]+)<')); return m ? parseFloat(m[1].replace(/,/g, '')) : NaN; };
const P = M.params(), B = M.transition(P), NS = M.NS, NB = M.NB;
const randomBelief = () => AIF.normalise(Array.from({ length: NS }, () => rnd() < 0.3 ? 0 : -Math.log(1 - rnd())));

// 0. the kit library is pasted unchanged, and the model block touches no DOM
{ const kit = fs.readFileSync(path.join(__dirname, '..', 'kit', 'aif-core.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '');
  ok('0a aif-core.js is pasted into the model block unchanged (all but its export line)', src.includes(kit.trim()));
  ok('0b the model block has no DOM access (bet: no "document", no "getElementById")', !/document\.|getElementById|querySelector/.test(src)); }

// 1. the generative model is what the page says it is
{ let e = 0; for (let s = 0; s < NS; s++) e = Math.max(e, Math.abs(AIF.sum(AIF.col(B, s)) - 1));
  ok('1a every column of B sums to 1 (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  let e2 = 0, dep = 0, out = 0; for (let j = 0; j < 3; j++) for (let u = 0; u < 2; u++) { const A = M.likelihood(j, u, P);
    for (let s = 0; s < NS; s++) { e2 = Math.max(e2, Math.abs(AIF.sum(AIF.col(A, s)) - 1)); if (M.owner(M.pos(s)) !== j && A[M.NOTHING][s] !== 1) out++; }
    for (let p = 0; p < NB; p++) for (let o = 0; o < M.NO; o++) dep = Math.max(dep, Math.abs(A[o][p] - A[o][p + NB])); }
  ok('1b every column of every A sums to 1 (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2));
  ok('1c the likelihood is the same for both directions: direction is never seen (bet: exactly 0)', dep === 0);
  ok('1d outside its own four places a child sees nothing, with certainty (bet: 0 exceptions)', out === 0);
  let moves = 0, stays = 0, turns = 0; for (let s = 0; s < NS; s++) { const p = M.pos(s), d = M.dir(s), nx = (p + (d === 0 ? 1 : NB - 1)) % NB + NB * d;
    if (B[nx][s] === P.pMove) moves++; if (B[s][s] === P.pPause) stays++; if (B[p + NB * (1 - d)][s] === P.pTurn) turns++; }
  ok('1e from every state: one place on in her direction, or stay, or stay and turn (bet: all 24 states)', moves === 24 && stays === 24 && turns === 24);
  ok('1f page text: the chances of moving, pausing and turning are the settings in the model', page('pMove') === P.pMove && page('pPause') === P.pPause && page('pTurn') === P.pTurn, `${P.pMove} ${P.pPause} ${P.pTurn}`);
  ok('1g page text: seen "9 times in 10" where it is looking and "3 times in 10" in the other pair', page('pSeeNear') === P.seeNear * 10 && page('pSeeFar') === Math.round(P.seeFar * 10), `${P.seeNear} ${P.seeFar}`);
  const A = M.likelihood(1, 0, P), sNear = 4, sFar = 7;
  ok('1h she is missed with 1 − see, and a sighting is one place out with the slip probability (bet: < 1e-12)',
    Math.abs(A[M.NOTHING][sNear] - (1 - P.seeNear)) < 1e-12 && Math.abs(A[0][sNear] - P.seeNear * (1 - P.slipNear)) < 1e-12 && Math.abs(A[1][sNear] - P.seeNear * P.slipNear) < 1e-12 &&
    Math.abs(A[M.NOTHING][sFar] - (1 - P.seeFar)) < 1e-12 && Math.abs(A[3][sFar] - P.seeFar * (1 - P.slipFar)) < 1e-12 && Math.abs(A[2][sFar] - P.seeFar * P.slipFar) < 1e-12);
  const Ac = M.likelihood(0, 0, M.params({ covered: [true, false, false] })); let all = true; for (let s = 0; s < NS; s++) if (Ac[M.NOTHING][s] !== 1) all = false;
  ok('1i a child with covered eyes sees nothing in every state', all); }

// 2. where to look: the expected information gain, three ways
//    (a) the model's look(), (b) the epistemic term of AIF.efe, (c) a direct sum: Σ_o Σ_s q(s) P(o|s) ln[P(o|s) / Q(o)]
{ let e1 = 0, e2 = 0, e3 = 0, e4 = 0, neg = 0, n = 0; for (let k = 0; k < 600; k++) { const q = randomBelief(), j = k % 3, lk = M.look(q, j, P, 0);
    for (let u = 0; u < 2; u++) { const A = M.likelihood(j, u, P), ef = AIF.efe(q, A, M.FLAT); let mi = 0; const qo = AIF.matVec(A, q);
      for (let o = 0; o < M.NO; o++) for (let s = 0; s < NS; s++) if (q[s] > 0 && A[o][s] > 0) mi += q[s] * A[o][s] * Math.log(A[o][s] / qo[o]);
      let post = 0; for (let o = 0; o < M.NO; o++) if (qo[o] > 0) post += qo[o] * AIF.kl(AIF.bayes(q, A, o).posterior, q);
      e1 = Math.max(e1, Math.abs(lk.gain[u] - ef.epistemic)); e2 = Math.max(e2, Math.abs(lk.gain[u] - mi)); e3 = Math.max(e3, Math.abs(lk.G[u] - ef.G)); e4 = Math.max(e4, Math.abs(lk.gain[u] - post)); if (lk.gain[u] < -1e-12) neg++; }
    if ((lk.gain[1] > lk.gain[0]) === (lk.u === 1)) n++; }
  ok('2a I(u) from look() = the epistemic term of AIF.efe (bet: < 1e-12)', e1 < 1e-12, e1.toExponential(2));
  ok('2b I(u) = Σ q(s) P(o|s) ln[P(o|s)/Q(o)], summed term by term (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2));
  ok('2c I(u) = the expected KL from prediction to corrected belief, over the sightings expected (bet: < 1e-12)', e4 < 1e-12, e4.toExponential(2));
  ok('2d with a flat C, G(u) = ln 5 − I(u) equals G from AIF.efe (bet: < 1e-12)', e3 < 1e-12, e3.toExponential(2));
  ok('2e I(u) is never negative, and the gaze chosen has the larger I, so the smaller G (bet: 600 of 600)', neg === 0 && n === 600, `${n}`);
  const g = M.game(P.seed, P); let bad = 0; for (const r of [g.alone, g.whisper]) for (const x of r) for (let j = 0; j < 3; j++) { const lk = M.look(x.pred[j], j, P, 0); if (!lk.tie && lk.u !== x.gaze[j]) bad++; if (Math.abs(lk.gain[0] - x.gain[j][0]) > 1e-12) bad++; }
  ok('2f in a game, every gaze on record is the one look() chooses from the prediction on record (bet: 0 exceptions)', bad === 0);
  const tie = M.look(M.D, 0, P, 1); ok('2g an exact tie keeps the previous gaze (flat belief: the two gazes are equal)', tie.tie && tie.u === 1 && M.look(M.D, 0, P, 0).u === 0);
  const c = M.look(randomBelief(), 0, M.params({ covered: [true, false, false] }), 0); ok('2h a child with covered eyes gains nothing from either gaze: I = 0, G = ln 5 (bet: < 1e-12)', Math.abs(c.gain[0]) < 1e-12 && Math.abs(c.gain[1]) < 1e-12 && Math.abs(c.G[0] - Math.log(5)) < 1e-12); }

// 3 and 4. brute force over every walk. For T steps, sum P(walk) × P(everything seen | walk) over all walks with
//    non-zero probability (24 × 3^(T−1) of them), with no filtering and no messages, and read off P(s_t | seen so far).
function brute(g, rec, T, kids) {
  const post = Array.from({ length: T }, () => new Array(NS).fill(0)), A = (t, j) => M.likelihood(j, rec[t].gaze[j], g.P);
  const go = (t, s, w) => { for (const j of kids) w *= A(t, j)[rec[t].o[j]][s]; if (w === 0) return; post[t][s] += w; if (t + 1 === T) return;
    for (let s2 = 0; s2 < NS; s2++) if (B[s2][s] > 0) go(t + 1, s2, w * B[s2][s]); };
  for (let s = 0; s < NS; s++) go(0, s, M.D[s]);
  return post.map(AIF.normalise);
}
{ const T = 8; let eA = 0, eW = 0, eSame = 0, eLag = 0, n = 0;
  for (let k = 0; k < 12; k++) { const g = M.game(900 + k, P);
    for (let j = 0; j < 3; j++) { const b = brute(g, g.alone, T, [j]); for (let t = 0; t < T; t++) for (let s = 0; s < NS; s++) eA = Math.max(eA, Math.abs(b[t][s] - g.alone[t].q[j][s])); }
    const bw = brute(g, g.whisper, T, [0, 1, 2]);
    for (let t = 0; t < T; t++) for (let j = 0; j < 3; j++) for (let s = 0; s < NS; s++) { eW = Math.max(eW, Math.abs(bw[t][s] - g.whisper[t].q[j][s])); n++; } }
  for (let k = 0; k < 40; k++) { const g = M.game(3000 + k, P); for (const x of g.whisper) for (let j = 1; j < 3; j++) for (let s = 0; s < NS; s++) eSame = Math.max(eSame, Math.abs(x.q[j][s] - x.q[0][s])); }
  ok('3 alone: each child\'s belief = P(state | its own sightings) by brute force over every walk, 8 steps, 12 games (bet: < 1e-10)', eA < 1e-10, eA.toExponential(2));
  ok('4a whispering: every child\'s belief = P(state | all sightings of all three) by brute force over every walk (bet: < 1e-10)', eW < 1e-10, `${eW.toExponential(2)} over ${n} numbers`);
  ok('4b whispering: the three children hold the same belief at every step (bet: < 1e-12 over 40 games)', eSame < 1e-12, eSame.toExponential(2)); }

// 5. a whisper is the likelihood of the speaker's own sighting, and the pooled belief is the prediction times the three
{ let e = 0, e2 = 0, zero = 0; for (let k = 0; k < 40; k++) { const g = M.game(5000 + k, P); for (const x of g.whisper) { const j0 = 0;
      for (let j = 0; j < 3; j++) { const A = M.likelihood(j, x.gaze[j], P); let c = null;
        for (let s = 0; s < NS; s++) if (x.pred[j][s] > 0) { const lik = A[x.o[j]][s]; if (lik > 0) { if (c === null) c = x.msgs[j][s] / lik; e = Math.max(e, Math.abs(x.msgs[j][s] / lik - c) / c); } else if (x.msgs[j][s] !== 0) zero++; } }
      const direct = AIF.normalise(x.pred[j0].map((p, s) => p * [0, 1, 2].reduce((a, j) => a * M.likelihood(j, x.gaze[j], P)[x.o[j]][s], 1)));
      for (let s = 0; s < NS; s++) e2 = Math.max(e2, Math.abs(direct[s] - x.q[j0][s])); } }
  ok('5a m_j(s) = q′_j(s)/q̄(s) is proportional to P(o_j | s, u_j) wherever the prediction is not zero (bet: relative error < 1e-9)', e < 1e-9 && zero === 0, e.toExponential(2));
  ok('5b the pooled belief = prediction × the three likelihoods, normalised (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2)); }

// 6. the mistake that whispering avoids: multiplying whole beliefs counts the prediction three times
{ let e = 0, sharper = 0, differ = 0, n = 0; for (let k = 0; k < 40; k++) { const g = M.game(6000 + k, P); for (const x of g.whisper) { const tc = M.tripleCount(x);
      const want = AIF.normalise(x.pred[0].map((p, s) => p * p * p * x.msgs.reduce((a, m) => a * m[s], 1)));
      for (let s = 0; s < NS; s++) e = Math.max(e, Math.abs(tc[s] - want[s]));
      const H1 = AIF.entropy(x.q[0]), H3 = AIF.entropy(tc); n++; if (H3 <= H1 + 1e-12) sharper++; if (Math.abs(H3 - H1) > 1e-6) differ++; } }
  ok('6a tripleCount = q̄³ Π m, normalised (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  ok('6b page text: the children "would become surer than the evidence allows" (bet: entropy lower in ≥ 90% of the steps where it changes at all)', sharper / n >= 0.9 && differ > 0, `lower or equal in ${sharper} of ${n}, changed in ${differ}`); }

// 7. free energy and surprise
{ let e = 0, e2 = 0, below = 0, n = 0; for (let k = 0; k < 25; k++) { const g = M.game(7000 + k, P); for (const r of [g.alone, g.whisper]) for (const x of r) for (let j = 0; j < 3; j++) { const A = M.likelihood(j, x.gaze[j], P);
        const v = AIF.vfe(x.own[j], x.pred[j], A, x.o[j]); e = Math.max(e, Math.abs(v.F - x.surprise[j]));
        const direct = -Math.log(AIF.sum(x.pred[j].map((p, s) => p * A[x.o[j]][s]))); e2 = Math.max(e2, Math.abs(direct - x.surprise[j]));
        const q = AIF.normalise(x.own[j].map(p => p > 0 ? p * U(0.2, 1) : 0)), w = AIF.vfe(q, x.pred[j], A, x.o[j]); n++; if (w.F < x.surprise[j] - 1e-12) below++; } }
  ok('7a F at a child\'s corrected belief = its surprise (bet: < 1e-10)', e < 1e-10, e.toExponential(2));
  ok('7b the surprise on record = −ln Σ_s P(o | s, u) q̄(s), computed directly (bet: < 1e-12)', e2 < 1e-12, e2.toExponential(2));
  ok('7c F of any other belief is never below the surprise (bet: 0 exceptions)', below === 0, `${n} beliefs tried`); }

// 8. the same game both ways, and replay
{ const a = M.game(77, P), b = M.game(77, P); let same = JSON.stringify(a.alone) === JSON.stringify(b.alone) && JSON.stringify(a.whisper) === JSON.stringify(b.whisper), walk = true, eyes = 0;
  for (let k = 0; k < 40; k++) { const g = M.game(8000 + k, P); for (let t = 0; t < P.steps; t++) { if (g.alone[t].s !== g.whisper[t].s || g.alone[t].s !== g.world.states[t]) walk = false;
      for (let j = 0; j < 3; j++) if (g.alone[t].gaze[j] === g.whisper[t].gaze[j] && g.alone[t].o[j] !== g.whisper[t].o[j]) eyes++; } }
  ok('8a the same seed replays exactly', same);
  ok('8b alone and whispering are played on the same walk, step for step', walk);
  ok('8c when a child looks the same way in both, it sees the same thing in both (bet: 0 exceptions in 40 games)', eyes === 0);
  let n = 0, mv = 0, st = 0, tu = 0; for (let k = 0; k < 400; k++) { const w = M.world(9000 + k, P); for (let t = 1; t < P.steps; t++) { const s0 = w.states[t - 1], s1 = w.states[t]; n++; if (M.pos(s0) !== M.pos(s1)) mv++; else if (M.dir(s0) === M.dir(s1)) st++; else tu++; } }
  ok('8d Mum\'s walk follows B: she moves, pauses and turns at the stated rates (bet: each within 0.01)', Math.abs(mv / n - P.pMove) < 0.01 && Math.abs(st / n - P.pPause) < 0.01 && Math.abs(tu / n - P.pTurn) < 0.01, `${f(mv / n, 3)} ${f(st / n, 3)} ${f(tu / n, 3)}`); }

// 9. the two scores on the page, over many seeded games, each played both ways
const NL = page('nLong'); const S = M.score(P, NL, 200000), RA = M.rates(S.alone), RW = M.rates(S.whisper);
{ ok('9a page text: the long run is over 2,000 games', NL === 2000, `${NL}`);
  ok('9b page text: alone, a child puts "about 46 in 100" on Mum\'s true place (bet: within 0.015 of the page)', Math.abs(RA.sure - page('xSureA') / 100) < 0.015, f(RA.sure));
  ok('9c page text: whispering, "about 83 in 100" (bet: within 0.015 of the page)', Math.abs(RW.sure - page('xSureW') / 100) < 0.015, f(RW.sure));
  ok('9d page text: alone, already looking the right way "about 72 times in 100" (bet: within 0.02 of the page)', Math.abs(RA.ready - page('xReadyA') / 100) < 0.02, `${f(RA.ready)} of ${S.alone.entries} entries`);
  ok('9e page text: whispering, "about 99 times in 100" (bet: within 0.01 of the page)', Math.abs(RW.ready - page('xReadyW') / 100) < 0.01, f(RW.ready));
  ok('9f page text: surprise as she walks into view falls "from about 2.0 nats to about 1.1" (bet: each within 0.08 of the page)', Math.abs(RA.shock - page('xShockA')) < 0.08 && Math.abs(RW.shock - page('xShockW')) < 0.08, `${f(RA.shock, 3)} → ${f(RW.shock, 3)}`);
  ok('9g whispering is better on every count (bet: sure +0.25, ready +0.15, surprise −0.5 nats at least)', RW.sure - RA.sure > 0.25 && RW.ready - RA.ready > 0.15 && RA.shock - RW.shock > 0.5);
  let wins = 0, G = 300; for (let k = 0; k < G; k++) { const g = M.game(300000 + k, P), a = M.rates(M.addRun(M.zero(), g.world, g.alone)), w = M.rates(M.addRun(M.zero(), g.world, g.whisper)); if (w.sure > a.sure) wins++; }
  ok('9h game by game, the whispering children are surer than the same children alone (bet: in ≥ 99% of 300 games)', wins / G >= 0.99, `${wins} of ${G}`);
  ok('9i the three children score alike when alone: no seat is favoured (bet: spread < 0.02)', Math.max(...RA.perChild) - Math.min(...RA.perChild) < 0.02, RA.perChild.map(x => f(x, 3)).join(' '));
  const a = M.score(P, 6, 50), b = M.score(P, 4, 54, M.score(P, 2, 52, M.score(P, 0, 50)));
  ok('9j the score can be built in pieces (bet: identical sums)', a.games === 6 && Math.abs(a.alone.sure - M.score(P, 6, 50).alone.sure) === 0 && Math.abs(M.score(P, 2, 50, null).alone.sure + M.score(P, 4, 52, null).alone.sure - a.alone.sure) < 1e-9 && b.games === 6); }

// 10. direction is inferred, never seen (the paper's point about inferred motion)
{ let cw = 0, n = 0, cwA = 0; for (let k = 0; k < 300; k++) { const g = M.game(400000 + k, P); for (let t = 3; t < P.steps; t++) { const d = M.dir(g.world.states[t]), c = M.clockwise(g.whisper[t].q[0]), ca = M.clockwise(g.alone[t].q[0]); cw += d === 0 ? c : 1 - c; cwA += d === 0 ? ca : 1 - ca; n++; } }
  ok('10a with whispering the children put most of their belief on the true direction, though no sighting carries it (bet: mean > 0.8)', cw / n > 0.8, f(cw / n, 3));
  ok('10b a child alone knows the direction less well (bet: lower by ≥ 0.1)', cw / n - cwA / n >= 0.1, f(cwA / n, 3));
  const q0 = AIF.normalise(M.D.map((x, s) => M.pos(s) === 1 ? 1 : 0)), q1 = AIF.matVec(B, q0), A = M.likelihood(0, 0, P), seen = AIF.bayes(q1, A, 2).posterior;
  ok('10c page text: seen at one place and then at the next one clockwise, she "is probably going clockwise" (bet: belief > 0.9 from an even start)', Math.abs(M.clockwise(q0) - 0.5) < 1e-12 && M.clockwise(seen) > 0.9, f(M.clockwise(seen), 3));
  const stay = AIF.bayes(AIF.matVec(B, AIF.normalise(M.D.map((x, s) => s === 1 ? 1 : 0))), A, 1).posterior;
  const cwWant = (P.pPause * A[1][1] + P.pMove * A[1][2]) / ((P.pPause + P.pTurn) * A[1][1] + P.pMove * A[1][2]);
  ok('10d a pause leaves room for a turn: seen again where she was, belief in the old direction falls to the value worked out by hand from B and A (bet: < 1e-12, and below 0.75)', Math.abs(M.clockwise(stay) - cwWant) < 1e-12 && cwWant < 0.75, f(M.clockwise(stay), 3)); }

// 11. cover one child's eyes
{ const PC = M.params({ covered: [true, false, false] }), N = 1000, Sc = M.score(PC, N, 500000), a = M.rates(Sc.alone), w = M.rates(Sc.whisper);
  let e = 0; for (let k = 0; k < 20; k++) { const g = M.game(600 + k, PC); for (const x of g.alone) e = Math.max(e, Math.abs(M.sureOf(x, 0) - 1 / 12)); }
  ok('11a page text: with covered eyes and no whispering a child is right "1 time in 12", at every step (bet: < 1e-12)', e < 1e-12 && Math.abs(a.perChild[0] - 1 / 12) < 1e-9, e.toExponential(2));
  ok('11b page text: with whispering it puts "about 70 in 100" on her true place (bet: within 0.02 of the page, 1,000 games)', Math.abs(w.perChild[0] - page('xCover') / 100) < 0.02, f(w.perChild[0]));
  ok('11c the other two, alone, are unaffected by the cover (bet: within 0.02 of the uncovered rate)', Math.abs(a.perChild[1] - RA.sure) < 0.02 && Math.abs(a.perChild[2] - RA.sure) < 0.02, `${f(a.perChild[1], 3)} ${f(a.perChild[2], 3)}`);
  let inOwn = 0, n = 0; for (let k = 0; k < 300; k++) { const g = M.game(700000 + k, PC); for (let t = 1; t < PC.steps; t++) if (M.owner(M.pos(g.world.states[t])) === 0) { inOwn += M.sureOf(g.whisper[t], 0); n++; } }
  ok('11d try-this step 3: while Mum is in the covered child\'s own places, where nobody sees her, whispering still beats a blind guess (bet: mean > 3 × 1/12)', inOwn / n > 0.25, f(inOwn / n, 3)); }

// 12. what the page opens on, and what the steps show
{ const hour = p => (p + 3) % 12 + 1, test = (g, i) => M.clearCase(g, i, 0) && hour(M.pos(g.world.states[i])) >= 9, fnd = M.find(P, test, 0, 60);
  ok('12a the page opens on the first game: a moment when Mum is on the far side, behind Blue (bet: found in game 0)', fnd && fnd.k === 0, JSON.stringify(fnd));
  const g = M.game(P.seed, P), a = M.sureOf(g.alone[fnd.t], 0), w = M.sureOf(g.whisper[fnd.t], 0);
  ok('12b at that moment Blue alone has lost her and Blue whispering has not (bet: < 0.15 and > 0.85)', a < 0.15 && w > 0.85 && M.owner(M.pos(g.world.states[fnd.t])) !== 0, `${f(a, 3)} against ${f(w, 3)}`);
  const spread = AIF.entropy(M.bearings(g.alone[fnd.t].q[0])), tight = AIF.entropy(M.bearings(g.whisper[fnd.t].q[0]));
  ok('12c and its ring is spread alone and tight with whispering (bet: entropy over places > 1.5 nats against < 0.5)', spread > 1.5 && tight < 0.5, `${f(spread, 2)} against ${f(tight, 2)}`);
  let found = 0; for (let k = 0; k < 60; k++) if (M.find(P, test, k, 1)) found++;
  ok('12d such moments are common enough for the step buttons to find one (bet: in ≥ 10 of the first 60 games)', found >= 10, `${found}`);
  let missBoth = 0, n = 0, wrong = 0; for (let k = 0; k < 300; k++) { const gg = M.game(800000 + k, P); for (let t = 0; t < P.steps; t++) { const p = M.pos(gg.world.states[t]), j = M.owner(p), x = gg.whisper[t]; if (x.gaze[j] !== M.halfOf(p)) { n++; if (x.o[j] === M.NOTHING) missBoth++; if (M.sureOf(x, 0) < 0.5) wrong++; } } }
  ok('12e page text: when she is in the pair a child is not watching, she "is often missed by everyone" (bet: missed in 60% to 80% of such steps)', missBoth / n > 0.6 && missBoth / n < 0.8, `${f(missBoth / n, 3)} of ${n} steps; shared belief under one half in ${f(wrong / n, 3)}`);
  ok('12f page text: they then "share the same doubt, and sometimes the same mistake" (bet: shared belief on her true place under one half in 10% to 40% of those steps)', wrong / n > 0.1 && wrong / n < 0.4 && /share the same doubt, and sometimes the same mistake/.test(html), f(wrong / n, 3)); }

// 13. small things the view relies on
{ const q = randomBelief(), b = M.bearings(q); ok('13a bearings() sums out direction and clockwise() sums out place (bet: < 1e-12)', Math.abs(AIF.sum(b) - 1) < 1e-12 && Math.abs(M.clockwise(q) - AIF.sum(q.slice(0, NB))) < 1e-12);
  ok('13b each child owns four places and each pair two', [0, 1, 2].every(j => [0, 1, 2, 3].every(i => M.owner(4 * j + i) === j && M.halfOf(4 * j + i) === (i >> 1))));
  const g = M.game(P.seed, P), acc = M.addRun(M.zero(), g.world, g.alone, 10); ok('13c addRun counts three children for every step it is given', acc.n === 30 && g.alone.length === P.steps && P.steps === 60); }

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
