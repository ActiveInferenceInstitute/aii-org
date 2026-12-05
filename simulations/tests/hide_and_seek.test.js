// Checks of the model block of simulations/hide_and_seek.html.
// Each bet (the pass/fail threshold) is written in the test name. Run: node simulations/tests/hide_and_seek.test.js
//
// The model follows the worked example in section 3 of Friston et al. 2024 ("Federated inference and belief sharing"):
// nine places, a walker who is close or far off, Mum or Gran, standing still or walking either way; three children who
// each look left, straight ahead or right, see one place sharply and one either side coarsely, choose their gaze by
// expected information gain, broadcast their predicted beliefs about place, distance and who, and hear the other two
// but never themselves.
//
// Note on bets. The model was explored by hand before this file was written, to choose what the page should report.
// The rounded figures printed on the page (sections 8 to 10 below) were set from that exploration over the same 2,000
// seeded games, so those tests check that the page and the model agree; they were not bet blind. Every identity and
// every structural claim (sections 0 to 7, 11, 12) was bet before it was run.
// Changes after the first run are listed at the foot of this file.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'hide_and_seek.html'), 'utf8');
const src = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} }; new Function('module', 'window', src)(mod, undefined);
const M = mod.exports, AIF = M.AIF; let fail = 0;
const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };
const rnd = M.rng(424242);
const f = (x, d = 4) => x.toFixed(d);
const page = id => { const m = html.match(new RegExp('id="' + id + '">([^<]+)<')); return m ? parseFloat(m[1].replace(/,/g, '')) : NaN; };
const P = M.params(), B = M.transition(P), NS = M.NS, NP = M.NP;
const randomBelief = () => AIF.normalise(Array.from({ length: NS }, () => rnd() < 0.3 ? 0 : -Math.log(1 - rnd())));
const maxAbs = (a, b) => a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
const text = html.replace(/>–</g, '><').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<head>[\s\S]*?<\/head>/, '');
const words = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// 0. the kit library is pasted unchanged, and the model block touches no DOM
{ const kit = fs.readFileSync(path.join(__dirname, '..', 'kit', 'aif-core.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '');
  ok('0a aif-core.js is pasted into the model block unchanged (all but its export line)', src.includes(kit.trim()));
  ok('0b the model block has no DOM access (bet: no "document", no "getElementById")', !/document\.|getElementById|querySelector/.test(src));
  ok('0c page text: 9 × 2 × 2 × 3 = 108 states, eight joint outcomes, 1/36 for anything heard by a child that is not listening',
    M.NP === 9 && M.ND === 2 && M.NW === 2 && M.NM === 3 && NS === 108 && M.NO === 8 && Math.abs(M.DEAF - 1 / 36) < 1e-15 && /9 × 2 × 2 × 3 = 108/.test(words) && /1\/36/.test(words)); }

// 1. the generative model is what the page says it is
{ let e = 0; for (let s = 0; s < NS; s++) e = Math.max(e, Math.abs(AIF.sum(AIF.col(B, s)) - 1));
  ok('1a every column of B sums to 1 (bet: < 1e-12)', e < 1e-12, e.toExponential(2));
  let e1 = 0; for (let k = 0; k < 200; k++) { const q = randomBelief(); e1 = Math.max(e1, maxAbs(M.predict(q, P), AIF.matVec(B, q))); }
  ok('1b predict() is the full matrix product B q (bet: < 1e-13 on 200 random beliefs)', e1 < 1e-13, e1.toExponential(2));
  let bad = 0; for (let s = 0; s < NS; s++) { const p2 = M.wrap(M.place(s) + [0, 1, -1][M.path(s)]);
    for (let s2 = 0; s2 < NS; s2++) { const want = M.place(s2) === p2 && M.who(s2) === M.who(s) && M.path(s2) === M.path(s) ? (M.dist(s2) === M.dist(s) ? 5 / 6 : 1 / 6) : 0; if (Math.abs(B[s2][s] - want) > 1e-15) bad++; } }
  ok('1c the place moves by the path; path and who never change; the distance stays with 5/6 and switches with 1/6 (bet: all 108 × 108 entries)', bad === 0, 'bad ' + bad);
  ok('1d page text: "5 times in 6" and "1 time in 6" are the setting in the model', page('pStay') === Math.round((1 - P.pFlip) * 6) && page('pFlip') === Math.round(P.pFlip * 6), `${page('pStay')} ${page('pFlip')}`);
  let sums = 0, notBinary = 0, prodBad = 0, pathDep = 0; const forms = new Set();
  for (let j = 0; j < 3; j++) for (let u = 0; u < 3; u++) { const A = M.likelihood(j, u, P), Ag = [0, 1, 2, 3].map(g => M.modalityLikelihood(j, u, g, P));
    for (let s = 0; s < NS; s++) { if (Math.abs(AIF.sum(AIF.col(A, s)) - 1) > 1e-12) sums++; forms.add(M.modalities(j, u, s, false).join(''));
      for (let o = 0; o < M.NO; o++) { if (A[o][s] !== 0 && A[o][s] !== 1) notBinary++; const v = M.OUT[o]; if (A[o][s] !== Ag[0][v[0]][s] * Ag[1][v[1]][s] * Ag[2][v[2]][s] * Ag[3][v[3]][s]) prodBad++;
        if (A[o][s] !== A[o][M.idx(M.place(s), M.dist(s), M.who(s), 0)]) pathDep++; } } }
  ok('1e every column of every A sums to 1, and sight is exact: every entry is 0 or 1 (bet: 0 exceptions)', sums === 0 && notBinary === 0);
  ok('1f the joint likelihood over eight outcomes is the product of the four modality likelihoods (what, left, centre, right) (bet: exactly, everywhere)', prodBad === 0);
  ok('1g the four modalities take exactly the eight forms listed in OUT (bet: same set)', forms.size === 8 && M.OUT.every(v => forms.has(v.join(''))), [...forms].join(' '));
  ok('1h the likelihood is the same for all three paths: motion is never seen (bet: exactly)', pathDep === 0);
  // who it is can be told only when the walker is close and at the looked-at place
  let tellWhen = 0, tellElse = 0, nWhen = 0;
  for (let j = 0; j < 3; j++) for (let u = 0; u < 3; u++) for (let p = 0; p < NP; p++) for (let d = 0; d < 2; d++) for (let m = 0; m < 3; m++) {
    const differ = M.outcome(j, u, M.idx(p, d, M.MUM, m), P) !== M.outcome(j, u, M.idx(p, d, M.GRAN, m), P), should = p === M.lookedAt(j, u) && d === M.CLOSE;
    if (should) { nWhen++; if (differ) tellWhen++; } else if (differ) tellElse++; }
  ok('1i friend or foe: Mum and Gran give different outcomes if and only if the walker is close AND at the looked-at place (bet: all cases)', tellWhen === nWhen && tellElse === 0, `${tellWhen}/${nWhen} ${tellElse}`);
  // far off, who is unidentifiable whatever the child does: the posterior on who stays where it was
  { let e3 = 0; for (let k = 0; k < 200; k++) { const j = k % 3, u = (k / 3 | 0) % 3; let q = randomBelief(); q = AIF.normalise(q.map((x, s) => M.dist(s) === M.FAR ? x : 0));
      const s = AIF.sample(q, rnd), b = AIF.bayes(q, M.likelihood(j, u, P), M.outcome(j, u, s, P)).posterior; const before = M.marginals(q), after = M.marginals(b);
      // compare P(who | place, dist) through the joint: for a far walker the likelihood has no who-dependence, so the odds within each (place, path) cell are unchanged
      for (let t = 0; t < NS; t++) if (M.who(t) === 0) { const t1 = t + NP * M.ND; if (b[t] + b[t1] > 0) e3 = Math.max(e3, Math.abs(b[t] / (b[t] + b[t1]) - q[t] / (q[t] + q[t1]))); } }
    ok('1j while the walker is far off, no outcome changes the odds of Mum against Gran (bet: < 1e-12 on 200 random cases)', e3 < 1e-12, e3.toExponential(2)); }
  // place and distance are seen from any part of the view
  let vis = 0, nvis = 0, outside = 0; for (let j = 0; j < 3; j++) for (let u = 0; u < 3; u++) { const g = M.lookedAt(j, u), seen = new Map();
    for (let s = 0; s < NS; s++) { const off = Math.min(M.wrap(M.place(s) - g), M.wrap(g - M.place(s))), o = M.outcome(j, u, s, P);
      if (off > 1) { if (o !== M.NOTHING) outside++; continue; } nvis++; const key = o, val = M.place(s) + ',' + M.dist(s); if (!seen.has(key)) seen.set(key, val); if (seen.get(key) === val && o !== M.NOTHING) vis++; } }
  ok('1k within its view (the looked-at place and one either side) a child always sees the place and the distance; outside it sees nothing (bet: all cases)', vis === nvis && outside === 0, `${vis}/${nvis} ${outside}`);
  const ahead = [0, 1, 2].map(j => M.lookedAt(j, 1) + 1), cover = new Set(); for (let j = 0; j < 3; j++) for (const d of [-1, 0, 1]) cover.add(M.wrap(M.lookedAt(j, 1) + d));
  ok('1l page text: the children face places 2, 5 and 8, and looking straight ahead the three views cover all nine places once', ahead.join() === '2,5,8' && cover.size === 9 && /face places 2, 5 and 8/.test(words));
  ok('1m left, straight ahead and right look at the place before, at, and after the one faced (clockwise is to the right)', [0, 1, 2].every(j => M.lookedAt(j, 0) === M.wrap(M.CENTRE[j] - 1) && M.lookedAt(j, 1) === M.CENTRE[j] && M.lookedAt(j, 2) === M.wrap(M.CENTRE[j] + 1)));
  const Pc = M.params({ covered: [true, false, false] }); let all = true; for (let u = 0; u < 3; u++) for (let s = 0; s < NS; s++) if (M.outcome(0, u, s, Pc) !== M.NOTHING) all = false;
  ok('1n a child with covered eyes sees nothing in every state, whichever way it looks', all);
  ok('1o D is flat over the 108 states', M.D.every(x => Math.abs(x - 1 / 108) < 1e-15)); }

// 2. where to look: the expected information gain, four ways
//    (a) the model's look(), (b) the epistemic term of AIF.efe, (c) a direct sum Σ_o Σ_s q(s) P(o|s) ln[P(o|s) / Q(o)],
//    (d) the expected KL from prediction to posterior
{ let e1 = 0, e2 = 0, e3 = 0, e4 = 0, neg = 0, amb = 0, pickBad = 0;
  for (let k = 0; k < 600; k++) { const q = randomBelief(), j = k % 3, prev = (k / 3 | 0) % 3, coin = rnd(), lk = M.look(q, j, P, prev, coin);
    for (let u = 0; u < 3; u++) { const A = M.likelihood(j, u, P), ef = AIF.efe(q, A, M.FLAT), qo = AIF.matVec(A, q); let mi = 0;
      for (let o = 0; o < M.NO; o++) for (let s = 0; s < NS; s++) if (q[s] > 0 && A[o][s] > 0) mi += q[s] * A[o][s] * Math.log(A[o][s] / qo[o]);
      let post = 0; for (let o = 0; o < M.NO; o++) if (qo[o] > 0) post += qo[o] * AIF.kl(AIF.bayes(q, A, o).posterior, q);
      e1 = Math.max(e1, Math.abs(lk.gain[u] - ef.epistemic)); e2 = Math.max(e2, Math.abs(lk.gain[u] - mi)); e3 = Math.max(e3, Math.abs(lk.G[u] - ef.G)); e4 = Math.max(e4, Math.abs(lk.gain[u] - post));
      if (lk.gain[u] < -1e-12) neg++; amb = Math.max(amb, Math.abs(ef.ambiguity)); }
    const top = Math.max(...lk.gain); if (top - lk.gain[lk.u] > 1e-12) pickBad++; }
  ok('2a look() gives the epistemic term of AIF.efe (bet: < 1e-12)', e1 < 1e-12, e1.toExponential(2));
  ok('2b and equals the direct sum Σ q(s) P(o|s) ln[P(o|s)/Q(o)] (bet: < 1e-10)', e2 < 1e-10, e2.toExponential(2));
  ok('2c and equals the expected KL from prediction to posterior (bet: < 1e-10)', e4 < 1e-10, e4.toExponential(2));
  ok('2d G(u) = ln 8 − I(u) is the expected free energy of AIF.efe with a flat C over the eight outcomes (bet: < 1e-12)', e3 < 1e-12, e3.toExponential(2));
  ok('2e the gain is never negative, and the ambiguity term is zero because sight is exact (bet: 0 and exactly 0)', neg === 0 && amb === 0);
  ok('2f the gaze chosen always has the largest gain: looking is driven by expected information gain alone (bet: 600 of 600)', pickBad === 0);
  const flat = M.look(M.D, 1, P, 2, 0.1), flat2 = M.look(M.D, 1, P, 0, 0.9);
  ok('2g with a flat belief all three gazes tie, and the gaze held now is kept', flat.tie && flat.u === 2 && flat2.u === 0, flat.gain.map(x => f(x)).join(' '));
  // a tie that does not include the gaze held now is settled by the seeded number
  { const q = new Array(NS).fill(0); for (const p of [2, 6]) for (let d = 0; d < 2; d++) for (let w = 0; w < 2; w++) q[M.idx(p, d, w, 0)] = 1 / 8; const a = M.look(q, 1, P, 1, 0.2), b = M.look(q, 1, P, 1, 0.8);
    ok('2h a tie between left and right, with straight ahead worse, is settled by the seeded number', a.tie && a.u === 0 && b.u === 2 && a.gain[1] < a.gain[0], a.gain.map(x => f(x)).join(' ')); }
  // page text: "A child that knows where a close walker is looks straight at it, because only that can settle who it is."
  { let good = 0, n = 0; for (let j = 0; j < 3; j++) for (let u = 0; u < 3; u++) for (let prev = 0; prev < 3; prev++) { const q = new Array(NS).fill(0), p = M.lookedAt(j, u); q[M.idx(p, M.CLOSE, 0, 0)] = 0.5; q[M.idx(p, M.CLOSE, 1, 0)] = 0.5; n++; const lk = M.look(q, j, P, prev, 0.5); if (lk.u === u && !lk.tie) good++; }
    ok('2i page text: a child sure of the place of a close walker, and unsure who it is, looks straight at it (bet: 27 of 27 cases, no tie)', good === n, `${good}/${n}`); }
  // page text: "A child that expects the walker from one side turns that way before it arrives."
  { const at = p => { const q = new Array(NS).fill(0); for (let d = 0; d < 2; d++) for (let w = 0; w < 2; w++) q[M.idx(p, d, w, 0)] = 0.25; return q; };
    ok('2j page text: Gold (facing place 5) turns left for a walker expected at place 3 and right for one expected at place 7', M.look(at(2), 1, P, 1, 0.5).u === 0 && M.look(at(6), 1, P, 1, 0.5).u === 2); } }

// 3. a child on its own: the filter against brute force over every possible history
//    For a run of T steps, enumerate all 108 starting states and all 2^(T−1) ways the distance can switch, weight each
//    history by its prior probability, keep those that give exactly the outcomes child j saw with the gazes it used,
//    and sum by final state. Nothing from the model's predict() or bayes() is used.
function bruteAlone(g, j, T, children) {
  const post = new Array(NS).fill(0); let Z = 0;
  for (let s0 = 0; s0 < NS; s0++) for (let mask = 0; mask < (1 << (T - 1)); mask++) {
    let s = s0, w = 1 / NS, good = true;
    for (let t = 0; t < T && good; t++) {
      if (t > 0) { const flip = (mask >> (t - 1)) & 1; w *= flip ? 1 / 6 : 5 / 6; s = M.idx(M.wrap(M.place(s) + [0, 1, -1][M.path(s)]), flip ? 1 - M.dist(s) : M.dist(s), M.who(s), M.path(s)); }
      for (const c of children) if (M.outcome(c, g[t].gaze[c], s, P) !== g[t].o[c]) good = false; }
    if (good) { post[s] += w; Z += w; } }
  return { post: post.map(x => x / Z), evidence: Z };
}
{ let e = 0, eS = 0, n = 0; for (let k = 0; k < 12; k++) { const g = M.game(700 + k, P); for (const T of [1, 2, 4, 5]) for (let j = 0; j < 3; j++) {
      const b = bruteAlone(g.alone, j, T, [j]); e = Math.max(e, maxAbs(b.post, g.alone[T - 1].q[j])); let S = 0; for (let t = 0; t < T; t++) S += g.alone[t].surprise[j]; eS = Math.max(eS, Math.abs(S + Math.log(b.evidence))); n++; } }
  ok('3a alone: each child\'s belief is the exact posterior on its own outcomes, by a sum over every history (bet: < 1e-12, ' + n + ' cases of 1 to 5 steps)', e < 1e-12, e.toExponential(2));
  ok('3b alone: the surprises add up to −ln P(o_1 … o_T) from the same sum (bet: < 1e-10)', eS < 1e-10, eS.toExponential(2));
  const g = M.game(701, P), fl = [0, 1, 2].map(j => maxAbs(g.alone[0].pred[j], M.D));
  ok('3c the first prediction is D, and later ones are B applied to the last belief (bet: exactly, and < 1e-13)', Math.max(...fl) === 0 && maxAbs(g.alone[3].pred[1], AIF.matVec(B, g.alone[2].q[1])) < 1e-13); }

// 4. whispering: the broadcast update against an independent calculation
//    The same scheme written again from its definition, on four-dimensional arrays [p][d][w][m], with none of the
//    model's predict(), broadcast(), hear() or heardLikelihood(). Gazes and outcomes are taken from the run.
function independentWhisper(r, T) {
  const mk = fn => Array.from({ length: 9 }, (_, p) => Array.from({ length: 2 }, (_, d) => Array.from({ length: 2 }, (_, w) => Array.from({ length: 3 }, (_, m) => fn(p, d, w, m)))));
  const each = (q, fn) => { for (let p = 0; p < 9; p++) for (let d = 0; d < 2; d++) for (let w = 0; w < 2; w++) for (let m = 0; m < 3; m++) fn(p, d, w, m, q[p][d][w][m]); };
  const norm = q => { let z = 0; each(q, (p, d, w, m, x) => z += x); return mk((p, d, w, m) => q[p][d][w][m] / z); };
  let q = [0, 1, 2].map(() => mk(() => 1 / 108));
  for (let t = 0; t < T; t++) {
    const pred = q.map(x => { if (t === 0) return x; const n = mk(() => 0); each(x, (p, d, w, m, v) => { const p2 = (p + [0, 1, 8][m]) % 9; n[p2][d][w][m] += v * 5 / 6; n[p2][1 - d][w][m] += v / 6; }); return n; });
    const cast = pred.map(x => { const c = { place: new Array(9).fill(0), dist: [0, 0], who: [0, 0] }; each(x, (p, d, w, m, v) => { c.place[p] += v; c.dist[d] += v; c.who[w] += v; }); return c; });
    q = pred.map((x, j) => { const [a, b] = [0, 1, 2].filter(k => k !== j);
      return norm(mk((p, d, w, m) => M.outcome(j, r[t].gaze[j], M.idx(p, d, w, m), P) === r[t].o[j] ? x[p][d][w][m] * cast[a].place[p] * cast[b].place[p] * cast[a].dist[d] * cast[b].dist[d] * cast[a].who[w] * cast[b].who[w] : 0)); });
  }
  return q.map(x => { const v = new Array(NS); each(x, (p, d, w, m, val) => v[M.idx(p, d, w, m)] = val); return v; });
}
{ let e = 0, n = 0; for (let k = 0; k < 20; k++) { const g = M.game(900 + k, P); for (const T of [1, 2, 3, 5, 8]) { const ind = independentWhisper(g.whisper, T); for (let j = 0; j < 3; j++) { e = Math.max(e, maxAbs(ind[j], g.whisper[T - 1].q[j])); n++; } } }
  ok('4a whispering: each child\'s belief equals the scheme written again from its definition (bet: < 1e-12, ' + n + ' cases of 1 to 8 steps)', e < 1e-12, e.toExponential(2));
  const g = M.game(905, P), r = g.whisper; let eCast = 0, eHear = 0, eUpd = 0, self = 0, other = 0, rescale = 0;
  for (let t = 0; t < r.length; t++) for (let j = 0; j < 3; j++) { const mp = M.marginals(r[t].pred[j]);
    eCast = Math.max(eCast, maxAbs(r[t].casts[j].place, mp.place), maxAbs(r[t].casts[j].dist, mp.dist), maxAbs(r[t].casts[j].who, mp.who));
    const [a, b] = [0, 1, 2].filter(k => k !== j); for (const fct of ['place', 'dist', 'who']) { const pr = AIF.normalise(r[t].casts[a][fct].map((x, i) => x * r[t].casts[b][fct][i])); eHear = Math.max(eHear, maxAbs(pr, r[t].heard[j][fct])); rescale = Math.max(rescale, Math.abs(AIF.sum(r[t].heard[j][fct]) - 1)); }
    const L = M.heardLikelihood(r[t].heard[j]), want = AIF.normalise(r[t].pred[j].map((x, s) => x * M.likelihood(j, r[t].gaze[j], P)[r[t].o[j]][s] * L[s])); eUpd = Math.max(eUpd, maxAbs(want, r[t].q[j]));
    // nobody hears itself: replace child j's own broadcast by nonsense and what it hears must not change; replace another's and it must
    const junk = { place: AIF.normalise(Array.from({ length: 9 }, () => rnd() + 0.01)), dist: [0.3, 0.7], who: [0.9, 0.1] };
    const c1 = r[t].casts.slice(); c1[j] = junk; const h1 = M.hear(j, c1); self = Math.max(self, maxAbs(h1.place, r[t].heard[j].place), maxAbs(h1.dist, r[t].heard[j].dist), maxAbs(h1.who, r[t].heard[j].who));
    const c2 = r[t].casts.slice(); c2[a] = junk; const h2 = M.hear(j, c2); other = Math.max(other, maxAbs(h2.place, r[t].heard[j].place) + maxAbs(h2.who, r[t].heard[j].who)); }
  ok('4b what a child broadcasts is its prediction about place, distance and who: the marginals of q̄_t, which rest on steps up to t − 1 (bet: < 1e-13)', eCast < 1e-13, eCast.toExponential(2));
  ok('4c what a child hears is the other two broadcasts multiplied and rescaled to sum to one, factor by factor (bet: < 1e-13)', eHear < 1e-13 && rescale < 1e-12, eHear.toExponential(2));
  ok('4d the update is prediction × likelihood of what was seen × what was heard, once each (bet: < 1e-13)', eUpd < 1e-13, eUpd.toExponential(2));
  ok('4e nobody hears itself: changing a child\'s own broadcast leaves what it hears exactly unchanged (bet: 0)', self === 0);
  ok('4f and changing another child\'s broadcast does change it (bet: > 0.1)', other > 0.1, f(other));
  // hearing oneself as well counts one's own forecast twice: the belief is the rule's belief multiplied once more by the child's own broadcast
  { let eId = 0, more = 0, less = 0, n2 = 0, same = 0; for (let k = 0; k < 200; k++) { const gg = M.game(P.seed + k, P); for (let t = 1; t < 8; t++) for (let j = 0; j < 3; j++) { const rec = gg.whisper[t], all = M.heardLikelihood(M.hear(-1, rec.casts));
        const alt = AIF.normalise(rec.own[j].map((x, s) => x * all[s])), twice = AIF.normalise(rec.q[j].map((x, s) => x * rec.casts[j].place[M.place(s)] * rec.casts[j].dist[M.dist(s)] * rec.casts[j].who[M.who(s)])); eId = Math.max(eId, maxAbs(alt, twice));
        const a = Math.max(...M.marginals(alt).dist), b = Math.max(...M.marginals(rec.q[j]).dist); if (b < 1 - 1e-9 && b > 0.5 + 1e-9) { n2++; if (a > b + 1e-12) more++; else if (Math.abs(a - b) <= 1e-12) same++; else less++; } } }
    ok('4g page text: a child that also heard itself would count its own forecast twice: its belief would be the rule\'s belief times its own broadcast again (bet: < 1e-12)', eId < 1e-12, eId.toExponential(2));
    console.log('     of ' + n2 + ' child-steps where the distance is neither certain nor 50:50, hearing itself too would leave the child surer in ' + more + ', less sure in ' + less + ', unchanged in ' + same); }
  ok('4h at the first step every broadcast is flat, so the two runs agree there (bet: < 1e-15)', [0, 1, 2].every(j => maxAbs(g.whisper[0].q[j], g.alone[0].q[j]) < 1e-15 && g.whisper[0].casts[j].place.every(x => Math.abs(x - 1 / 9) < 1e-15))); }

// 5. free energy against surprise
{ let eF = 0, eA = 0, eW = 0, div = 0, n = 0; for (let k = 0; k < 60; k++) { const g = M.game(1200 + k, P);
    for (const mode of ['alone', 'whisper']) for (const rec of g[mode]) for (let j = 0; j < 3; j++) { const A = M.likelihood(j, rec.gaze[j], P)[rec.o[j]], L = mode === 'whisper' ? M.heardLikelihood(rec.heard[j]) : A.map(() => M.DEAF);
      const row = A.map((x, s) => x * L[s]), v = AIF.vfe(rec.q[j], rec.pred[j], [row], 0), direct = -Math.log(AIF.sum(rec.pred[j].map((x, s) => x * row[s])));
      eF = Math.max(eF, Math.abs(v.F - rec.F[j])); div = Math.max(div, Math.abs(v.divergence)); eW = Math.max(eW, Math.abs(direct - rec.F[j])); if (mode === 'alone') eA = Math.max(eA, Math.abs(rec.F[j] - rec.surprise[j] - Math.log(36))); n++; } }
  ok('5a F of each child\'s belief (AIF.vfe, complexity − accuracy) equals the surprise −ln Σ P(o|s) L(s) q̄(s) (bet: < 1e-9, ' + n + ' child-steps)', eF < 1e-9 && eW < 1e-9, `${eF.toExponential(2)} ${eW.toExponential(2)}`);
  ok('5b the divergence term is zero: each belief is the exact result of its update (bet: < 1e-9)', div < 1e-9, div.toExponential(2));
  ok('5c with whispering off, F is the surprise at what was seen plus ln 36 (bet: < 1e-12)', eA < 1e-12, eA.toExponential(2)); }

// 6. the same hidden sequence both ways, and a world that follows the model
{ let same = true, lawful = true, flips = 0, steps = 0; const start = new Array(NS).fill(0), N = 2000;
  for (let k = 0; k < N; k++) { const w = M.world(P.seed + k, P); start[w.states[0]]++;
    for (let t = 1; t < w.states.length; t++) { const a = w.states[t - 1], b = w.states[t]; steps++; if (M.dist(a) !== M.dist(b)) flips++;
      if (M.place(b) !== M.wrap(M.place(a) + [0, 1, -1][M.path(a)]) || M.who(a) !== M.who(b) || M.path(a) !== M.path(b)) lawful = false; }
    if (k < 100) { const g = M.game(P.seed + k, P); for (let t = 0; t < 8; t++) if (g.alone[t].s !== w.states[t] || g.whisper[t].s !== w.states[t]) same = false; if (g.world.eps.join() !== w.eps.join()) same = false; } }
  ok('6a the two runs of a game share one walk and one set of tie-breaking numbers (bet: identical in 100 games)', same);
  ok('6b in every game the walker moves by its path, and who it is and the path never change (bet: 2,000 games)', lawful);
  ok('6c the distance switches about 1 step in 6 (bet: within 0.01 of 1/6 over ' + steps + ' steps)', Math.abs(flips / steps - 1 / 6) < 0.01, f(flips / steps));
  const by = fn => { const c = {}; start.forEach((n, s) => c[fn(s)] = (c[fn(s)] || 0) + n / N); return Object.values(c); };
  ok('6d starting states are drawn evenly: each place within 0.03 of 1/9, Mum and Gran within 0.03 of 1/2, each path within 0.03 of 1/3', by(M.place).every(x => Math.abs(x - 1 / 9) < 0.03) && by(M.who).every(x => Math.abs(x - 0.5) < 0.03) && by(M.path).every(x => Math.abs(x - 1 / 3) < 0.03), by(M.path).map(x => f(x, 3)).join(' '));
  ok('6e a game lasts eight steps, as the page says', M.DEFAULTS.steps === 8 && /A game lasts eight steps/.test(words)); }

// 7. the exact references: one observer with all three pairs of eyes, with and without the one-step delay
{ let e = 0, n = 0; for (let k = 0; k < 8; k++) { const g = M.game(1500 + k, P), pl = M.pooled(g.world, g.whisper, P); for (const T of [1, 2, 4, 5]) { e = Math.max(e, maxAbs(bruteAlone(g.whisper, 0, T, [0, 1, 2]).post, pl[T - 1])); n++; } }
  ok('7a pooled() is the exact posterior on all three children\'s outcomes, by a sum over every history (bet: < 1e-12, ' + n + ' cases)', e < 1e-12, e.toExponential(2));
  const g = M.game(1503, P), pl = M.pooled(g.world, g.whisper, P), dl = M.delayed(g.world, g.whisper, P); let e2 = 0;
  for (let t = 1; t < 8; t++) for (let j = 0; j < 3; j++) { const want = AIF.normalise(AIF.matVec(B, pl[t - 1]).map((x, s) => x * M.likelihood(j, g.whisper[t].gaze[j], P)[g.whisper[t].o[j]][s])); e2 = Math.max(e2, maxAbs(want, dl[t][j])); }
  ok('7b delayed() is B applied to that posterior from the step before, corrected by the child\'s own outcome (bet: < 1e-13)', e2 < 1e-13, e2.toExponential(2)); }

// 8 to 10 use the same 2,000 seeded games as the page.
const N = page('nLong'); const S = { a: M.zero(), w: M.zero(), pool: 0, dl: 0, n: 0, tvP: 0, tvD: 0, tvW: 0, calN: 0, calOk: 0, silent: 0, zeroTruth: 0, oneSees: 0, six: 0, sixN: 0, from3: 0, allEndA: 0, all3A: 0, whoSpread: 0, whoKnown: 0, once: 0, onceN: 0, twice: 0, twiceN: 0, spk: 0, spk0: 0, fmt: 0, phr: 0 };
const perStep = { a: new Array(8).fill(0), w: new Array(8).fill(0) };
for (let k = 0; k < N; k++) { const g = M.game(P.seed + k, P), pl = M.pooled(g.world, g.whisper, P), dl = M.delayed(g.world, g.whisper, P);
  M.addRun(S.a, g.world, g.alone); M.addRun(S.w, g.world, g.whisper);
  if ([0, 1, 2].filter(j => g.alone[0].o[j] !== M.NOTHING).length === 1) S.oneSees++;
  for (let j = 0; j < 3; j++) if (g.alone[0].o[j] === M.NOTHING) { S.sixN++; const pm = M.marginals(g.alone[0].q[j]).place; if (pm.filter(x => Math.abs(x - 1 / 6) < 1e-12).length === 6 && pm.filter(x => x === 0).length === 3) S.six++; }
  let ok3 = true; for (let t = 0; t < 8; t++) { const s = g.world.states[t], mp = M.marginals(pl[t]);
    for (let c = 0; c < 3; c++) { const q = g.whisper[t].q[c], mq = M.marginals(q), mr = M.marginals(dl[t][c]); S.n++; S.pool += mp.place[M.place(s)]; S.dl += mr.place[M.place(s)];
      let d = 0; for (let i = 0; i < 9; i++) d += Math.abs(mq.place[i] - mr.place[i]); S.tvP += d / 2; S.tvD += Math.abs(mq.dist[0] - mr.dist[0]); S.tvW += Math.abs(mq.who[0] - mr.who[0]);
      const mx = Math.max(...mq.dist); if (mx >= 0.9 && mx < 0.9999) { S.calN++; if (mq.dist[M.dist(s)] >= 0.9) S.calOk++; }
      if (g.whisper[t].heard[c].silent) S.silent++; if (!(q[s] > 0) || !(g.alone[t].q[c][s] > 0)) S.zeroTruth++;
      if (t >= 2 && M.sureOf(g.whisper[t], c) < 0.999) ok3 = false; perStep.a[t] += M.sureOf(g.alone[t], c) / (3 * N); perStep.w[t] += M.sureOf(g.whisper[t], c) / (3 * N); }
    const sp = M.speakers(g.whisper, t); if (sp.length > 2) S.spk++; if (t === 0 && sp.length) S.spk0++;
    for (const x of sp) { S.phr++; if (!/^(Someone (at|near) place [1-9](, (close|far off))?|It is (Mum|Gran)(, (close|far off),)? (at|near) place [1-9])$/.test(x.say.text)) S.fmt++; }
    // one child knows who → by the next step all three do
    if (t < 7 && [0, 1, 2].some(c => M.whoOf(g.whisper[t], c) > 0.999)) { S.whoKnown++; if ([0, 1, 2].every(c => M.whoOf(g.whisper[t + 1], c) > 0.999)) S.whoSpread++; } }
  if (ok3) S.from3++; if ([0, 1, 2].every(c => M.sureOf(g.alone[7], c) >= 0.9)) S.allEndA++; if ([0, 1, 2].every(c => M.sureOf(g.alone[2], c) >= 0.9)) S.all3A++;
  // "a child that has seen the walker once says near place k, and a child that has seen it twice says at place k"
  for (let j = 0; j < 3; j++) if (g.whisper[0].o[j] !== M.NOTHING) { const p1 = M.phrase(g.whisper[1].casts[j]); S.onceN++; if (p1 && p1.near && p1.place === M.place(g.world.states[0])) S.once++;
    if (g.whisper[1].o[j] !== M.NOTHING) { const p2 = M.phrase(g.whisper[2].casts[j]); S.twiceN++; if (p2 && !p2.near && p2.place === M.place(g.world.states[2])) S.twice++; } } }
const RA = M.rates(S.a), RW = M.rates(S.w);

// 8. the count on the page, alone against whispering
{ ok('8a page text: alone, a child puts about ' + page('xSureA') + ' in 100 on the true place (bet: within 0.005 of the page)', Math.abs(RA.sure - page('xSureA') / 100) < 0.005, f(RA.sure));
  ok('8b page text: whispering, about ' + page('xSureW') + ' in 100 (bet: within 0.005)', Math.abs(RW.sure - page('xSureW') / 100) < 0.005, f(RW.sure));
  ok('8c page text: on who it is, alone about ' + page('xWhoA') + ' and whispering about ' + page('xWhoW') + ' in 100 (bet: within 0.005 each)', Math.abs(RA.who - page('xWhoA') / 100) < 0.005 && Math.abs(RW.who - page('xWhoW') / 100) < 0.005, `${f(RA.who)} ${f(RW.who)}`);
  ok('8d page text: from the third step of every game all three whispering children know the place (bet: over 0.999 on it, every child, steps 3 to 8, all ' + N + ' games)', S.from3 === N, `${S.from3}/${N}`);
  ok('8e page text: alone, all three know the place by the last step in about ' + page('xAllEndA') + ' games in 100 (bet: within 0.005)', Math.abs(S.allEndA / N - page('xAllEndA') / 100) < 0.005, f(S.allEndA / N));
  ok('8f Try this 1: at the first step exactly one child has the walker in view (bet: every game)', S.oneSees === N, `${S.oneSees}/${N}`);
  ok('8g Try this 1: each of the other two then knows only that the walker is in one of the six places it cannot see (bet: 1/6 on each of six places, every case)', S.six === S.sixN, `${S.six}/${S.sixN}`);
  ok('8h Try this 3: once one whispering child knows who it is, all three know by the next step (bet: every case)', S.whoSpread === S.whoKnown && S.whoKnown > 1000, `${S.whoSpread}/${S.whoKnown}`);
  ok('8i page text: average free energy per child per step, alone ' + page('xFA') + ' and whispering ' + page('xFW') + ' nats (bet: within 0.005 each)', Math.abs(RA.F - page('xFA')) < 0.005 && Math.abs(RW.F - page('xFW')) < 0.005 && page('nF') === N, `${f(RA.F)} ${f(RW.F)}`);
  ok('8j whispering never contradicts itself and never rules out the truth: no empty product of broadcasts, and the true state keeps some probability in every belief (bet: 0 and 0 in ' + S.n + ' child-steps)', S.silent === 0 && S.zeroTruth === 0, `${S.silent} ${S.zeroTruth}`);
  console.log('     by step, alone:      ' + perStep.a.map(x => f(x, 2)).join(' ')); console.log('     by step, whispering: ' + perStep.w.map(x => f(x, 2)).join(' '));
  console.log('     alone, all three know the place by step 3 in ' + S.all3A + ' of ' + N + ' games');
  // covered eyes (this page's addition)
  const Pc = M.params({ covered: [true, false, false] }), sc = M.score(Pc, N), ca = M.rates(sc.alone).perChild[0], cw = M.rates(sc.whisper).perChild[0]; let cov3 = 0, covN = 0;
  for (let k = 0; k < 300; k++) { const g = M.game(Pc.seed + k, Pc); for (let t = 2; t < 8; t++) { covN++; if (M.sureOf(g.whisper[t], 0) > 0.999) cov3++; } }
  ok('8k page text: a child with covered eyes is right 1 time in 9 on its own, whatever happens (bet: |mean − 1/9| < 1e-12)', Math.abs(ca - 1 / 9) < 1e-12, f(ca, 6));
  ok('8l page text: with whispering it puts about ' + page('xCover') + ' in 100 on the true place (bet: within 0.005)', Math.abs(cw - page('xCover') / 100) < 0.005, f(cw));
  console.log('     covered child, whispering, steps 3 to 8: over 0.999 on the true place in ' + cov3 + ' of ' + covN + ' child-steps'); }

// 9. how far whispering sits from exact Bayes
{ ok('9a page text: over ' + page('nRef') + ' games the observer with all three pairs of eyes always knows the place (bet: mean on the true place > 1 − 1e-9)', page('nRef') === N && S.pool / S.n > 1 - 1e-9, f(S.pool / S.n, 9));
  ok('9b page text: a whispering child puts ' + page('xRefW') + ' in 100 on it (bet: within 0.005)', Math.abs(RW.sure - page('xRefW') / 100) < 0.005, f(RW.sure));
  ok('9c page text: nearly all of that gap is the one-step delay: the exact observer with the same delay has the same average to within 0.005', Math.abs(S.dl / S.n - RW.sure) < 0.005, `${f(S.dl / S.n)} against ${f(RW.sure)}`);
  ok('9d page text: against that delayed observer the belief about place differs by ' + page('xGapPlace') + ' on average, total variation (bet: within 0.005)', Math.abs(S.tvP / S.n - page('xGapPlace')) < 0.005, f(S.tvP / S.n));
  ok('9e page text: the belief about who it is does not differ at all (bet: mean difference < 1e-12)', S.tvW / S.n < 1e-12, (S.tvW / S.n).toExponential(2));
  ok('9f page text: the belief about distance differs by ' + page('xGapDist') + ' on average (bet: within 0.005)', Math.abs(S.tvD / S.n - page('xGapDist')) < 0.005, f(S.tvD / S.n));
  ok('9g page text: too sure of the distance: when at least 90 in 100 sure without being certain, right ' + page('xCalib') + ' times in 100 (bet: within 0.005, and below 0.9)', Math.abs(S.calOk / S.calN - page('xCalib') / 100) < 0.005 && S.calOk / S.calN < 0.9, `${f(S.calOk / S.calN)} of ${S.calN}`); }

// 10. the replay of the paper's demonstration
{ const R = M.replay(P), w = R.world, lvl = page('rLevel') / 100;
  ok('10a the replay: place 1 to place 8, clockwise, eight steps, Mum, far off for four steps and close for four', w.states.length === 8 && w.states.every((s, t) => M.place(s) === t && M.path(s) === M.CW && M.who(s) === M.MUM && M.dist(s) === (t < 4 ? M.FAR : M.CLOSE)));
  ok('10b the same sequence of hidden states with and without whispering (bet: identical)', R.alone.every((x, t) => x.s === w.states[t] && R.whisper[t].s === w.states[t]));
  ok('10c the threshold for "knows the place" is 90 in 100, in the model and in both places on the page', M.DEFAULTS.sure === 0.9 && lvl === 0.9 && page('rLevel2') === 90);
  const fs1 = (r, c) => M.firstSure(r, c, lvl);
  ok('10d page text: Violet first knows the place at step ' + page('rVioletA') + ' without whispering and step ' + page('rVioletW') + ' with it', fs1(R.alone, 2) === page('rVioletA') && fs1(R.whisper, 2) === page('rVioletW') && page('rsA') === page('rVioletA') && page('rsW') === page('rVioletW'), `${fs1(R.alone, 2)} ${fs1(R.whisper, 2)}`);
  ok('10e page text: Gold at step ' + page('rGoldA') + ' and step ' + page('rGoldW'), fs1(R.alone, 1) === page('rGoldA') && fs1(R.whisper, 1) === page('rGoldW'), `${fs1(R.alone, 1)} ${fs1(R.whisper, 1)}`);
  ok('10f Blue has the walker in view at the first step and knows the place at once, both ways', fs1(R.alone, 0) === 1 && fs1(R.whisper, 0) === 1 && R.alone[0].o[0] !== M.NOTHING);
  ok('10g once a child knows the place in the replay it goes on knowing it (bet: no later step under the threshold)', [0, 1, 2].every(c => ['alone', 'whisper'].every(m => { const a = fs1(R[m], c); return R[m].every((x, t) => t + 1 < a || M.sureOf(x, c) >= lvl); })));
  let lower = 0, higher = 0, n = 0, sum = 0; for (let t = 0; t < 8; t++) for (let c = 0; c < 3; c++) { const d = R.whisper[t].F[c] - R.alone[t].F[c]; sum += d; if (t > 0) { n++; if (d < -1e-9) lower++; else if (d > 1e-9) higher++; } else if (Math.abs(d) > 1e-12) n = NaN; }
  ok('10h page text: of ' + page('rFn') + ' comparisons of free energy after the first step, ' + page('rFlower') + ' are lower with whispering and ' + page('rFhigher') + ' higher; at the first step there is no difference', n === page('rFn') && lower === page('rFlower') && higher === page('rFhigher'), `${n} ${lower} ${higher}`);
  ok('10i page text: averaged over three children and eight steps, whispering lowers F by ' + page('rFmean') + ' nats (bet: within 0.05)', Math.abs(-sum / 24 - page('rFmean')) < 0.05, f(-sum / 24));
  ok('10j Try this 4: Violet starts by looking straight ahead, at place 8, and place 1 is outside that view', R.alone[0].gaze[2] === 1 && R.alone[0].o[2] === M.NOTHING);
  ok('10k the replay is not one of the counted games: its seed is separate', w.replay === true && R.seed === 'replay');
  console.log('     F with whispering minus F without, by step (Blue Gold Violet):'); for (let t = 0; t < 8; t++) console.log('       step ' + (t + 1) + ': ' + [0, 1, 2].map(c => f(R.whisper[t].F[c] - R.alone[t].F[c], 2).padStart(6)).join(' '));
  console.log('     whispers in the replay:'); for (let t = 0; t < 8; t++) console.log('       step ' + (t + 1) + ': ' + (M.speakers(R.whisper, t).map(x => ['Blue', 'Gold', 'Violet'][x.j] + ' “' + x.say.text + '”').join('; ') || 'nobody')); }

// 11. the speech bubbles
{ ok('11a never more than two children speak at once, and nobody speaks at the first step (bet: 0 and 0 in ' + N + ' games)', S.spk === 0 && S.spk0 === 0);
  ok('11b every bubble has one of the two forms on the page: "Someone at/near place k[, close|far off]" or "It is Mum|Gran[, close|far off,] at/near place k" (bet: all ' + S.phr + ')', S.fmt === 0 && S.phr > 1000);
  ok('11c page text: a child that has seen the walker once says "near place k", with k where it saw it (bet: every case)', S.once === S.onceN && S.onceN === N, `${S.once}/${S.onceN}`);
  ok('11d page text: a child that has seen it twice says "at place k", and k is where the walker then is (bet: every case)', S.twice === S.twiceN && S.twiceN > 1000, `${S.twice}/${S.twiceN}`);
  const c = { place: [0, 0, 1, 0, 0, 0, 0, 0, 0], dist: [1, 0], who: [1, 0] }, d = { place: [0, 1, 0, 0, 0, 0, 0, 0, 0], dist: [0.1, 0.9], who: [0.5, 0.5] }, e = { place: new Array(9).fill(1 / 9), dist: [0.5, 0.5], who: [0.5, 0.5] };
  ok('11e the two examples: "It is Mum, close, at place 3" and "Someone at place 2, far off"; a flat belief says nothing', M.phrase(c).text === 'It is Mum, close, at place 3' && M.phrase(d).text === 'Someone at place 2, far off' && M.phrase(e) === null); }

// 12. the opening state, the steps, and the words
{ const clear = j => M.find(P, (g, i) => i >= 2 && i <= 5 && M.clearCase(g, i, j), 0, 60), c0 = clear(0);
  const g = c0 && M.game(P.seed + c0.k, P), rec = g && g.alone[c0.t];
  ok('12a the page opens on a clear case for Blue: the walker out of its reach, under 0.35 on the true place alone and over 0.9 with whispering', !!c0 && M.sureOf(rec, 0) < 0.35 && M.sureOf(g.whisper[c0.t], 0) > 0.9 && rec.o[0] === M.NOTHING, c0 ? `game ${c0.k}, step ${c0.t + 1}: ${f(M.sureOf(rec, 0), 2)} against ${f(M.sureOf(g.whisper[c0.t], 0), 2)}` : 'none');
  ok('12b Try this 1, in that game: Blue does not have the walker in view at the first step, and turns its head both left and right while searching alone', !!g && g.alone[0].o[0] === M.NOTHING && g.alone.some(x => x.gaze[0] === 0) && g.alone.some(x => x.gaze[0] === 2), g ? g.alone.map(x => x.gaze[0]).join('') : '');
  const wg = M.find(P, (g2, i) => i === 7 && M.dist(g2.world.states[0]) === M.FAR && [0, 1, 2].every(c => M.whoOf(g2.whisper[7], c) > 0.9 && M.whoOf(g2.whisper[2], c) < 0.9) && [0, 1, 2].filter(c => M.whoOf(g2.alone[7], c) > 0.9).length <= 1, 0, 200);
  ok('12c Try this 3: there is a game in which the walker starts far off, nobody knows who it is at step 3, every whispering child knows by the end, and at most one does alone', !!wg, wg ? 'game ' + wg.k : 'none');
  const Pc = M.params({ covered: [true, false, false] }), gc = M.game(Pc.seed + (c0 ? c0.k : 0), Pc);
  ok('12d Try this 5: with Blue\'s eyes covered and whispering on, Blue still knows the place from the third step of that game (bet: over 0.999, steps 3 to 8)', gc.whisper.every((x, t) => t < 2 || M.sureOf(x, 0) > 0.999) && gc.alone.every(x => Math.abs(M.sureOf(x, 0) - 1 / 9) < 1e-12));
  const prose = words.replace(/Hide and seek — Active Inference Institute/, '');
  ok('12e the words: no exclamation marks, and no dashes used as asides (bet: none of "!", "—", " – ")', !/!/.test(prose) && !/—/.test(prose) && !/ – /.test(prose));
  const qs = (prose.match(/[^.?]*\?/g) || []).filter(x => !/Predict:/.test(x) && !/who\?/.test(x) && !/watch\?$/.test(x));
  ok('12f the only question marks are in the "Predict:" prompts, the "who?" tag and a web address (bet: no others)', qs.length === 0, qs.slice(0, 2).join(' | '));
  ok('12g the paper is described as it is: the mapping is shared in section 3, learning and emergence are sections 4 and 5, gaze is by information gain alone, and whispering is "formally distinct from Bayesian belief updating"',
    /already share the mapping from beliefs to sounds/.test(words) && /sections 4 and 5/.test(words) && /driven by expected information gain alone/.test(words) && /formally distinct from Bayesian belief updating/.test(words) && /precludes double-counting/.test(words) && /or sisters hiding from their mother in the garden/.test(words)
    && !/must first learn a common language/.test(html) && !/has to be learned/.test(html) && !/no pragmatic part/.test(html));
  const paper = fs.existsSync('/tmp/claude-0/-home-user/7139805f-d010-54dd-8f06-ab18066e0d22/scratchpad/paper/ft.txt') ? fs.readFileSync('/tmp/claude-0/-home-user/7139805f-d010-54dd-8f06-ab18066e0d22/scratchpad/paper/ft.txt', 'utf8') : null;
  if (paper) ok('12h the three quotations on the page are in the paper\'s text, character for character', ['or sisters hiding from their mother in the garden', 'formally distinct from Bayesian belief updating', 'precludes double-counting'].every(q => paper.includes(q)));
  else console.log('SKIP 12h the saved text of the paper is not on this machine; the quotations were checked against it when this file was written'); }

// Changes after the first run (5 failures, reported as they came out):
//  4g FAILED as first written: the page said a child that also heard itself "would become surer for no reason", and
//     the test bet that it would be surer of the distance in at least 95% of cases. It was surer in 1404 of 1907, less
//     sure in 188 and unchanged in 315. The page's words were changed to what is true ("its own forecast … would be
//     counted twice, and the child's belief would be pulled further towards what it already expected"), and 4g now
//     checks that identity exactly and prints the counts.
//  4h FAILED through a fault in the test: it asked for exact equality of the two runs at the first step, and they
//     differ in the last bit (2.8e-17) because the whispering run multiplies by a flat heard likelihood and rescales.
//     The bet is now < 1e-15.
//  10i FAILED: the page said whispering lowers F in the replay by 2.0 nats on average; the model gives 1.92. The page
//     now says 1.9. The bet (within 0.05) is unchanged.
//  12e FAILED through a fault in the test: it counted the "–" placeholders in the read-outs, which the page replaces
//     with numbers as it loads. They are now removed before the check.
//  12f FAILED through a fault in the test: it counted the "?" in a web address in the list of sources.
console.log(fail === 0 ? '\nAll checks passed.' : '\n' + fail + ' check(s) FAILED.');
process.exit(fail ? 1 : 0);
