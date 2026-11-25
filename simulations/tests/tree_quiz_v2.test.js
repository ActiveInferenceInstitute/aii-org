// Checks of simulations/tree_quiz_v2.html. Run: node simulations/tests/tree_quiz_v2.test.js   (about two minutes)
// 1. The model block must be the same text as in self_evidencing_tree_v2.html (that file's test checks the mathematics).
// 2. Every question's experiment is run here exactly as the page runs it (same set-up, same timed events, same step
//    loop, no jostle), and the option that the measurement selects must be the keyed option.
// (First run of this file stopped on two faults in the test itself: 2b matched the page's own sentence "There is no
// time limit", and 2d called measure() on a run too short for its timed events. Both checks were rewritten; no bet
// about the model was changed.)
// 3. Robustness (bet written before running): the keyed answer should not hang on the one seed shown. Each experiment
//    is repeated with seeds 2 and 3 where it has a seed; the bet is that the measured answer is the same in all of
//    them. Failures of this bet are reported and counted.
// The keys were written from exploratory runs of the model made before this file existed; the bins in each `decide`
// rule cover every possible measurement, so no outcome is left without an option.
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const quizHtml = read('tree_quiz_v2.html'), treeHtml = read('self_evidencing_tree_v2.html');
const block = (h, id) => h.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
let fail = 0; const ok = (name, cond, detail = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!cond) fail++; };

ok('1 the model block is identical, character for character, to the one in self_evidencing_tree_v2.html', block(quizHtml, 'model') === block(treeHtml, 'model'), block(quizHtml, 'model').length + ' characters');
const mm = { exports: {} }; new Function('module', 'window', 'globalThis', block(quizHtml, 'model'))(mm, undefined, {}); const M = mm.exports;
const qm = { exports: {} }; new Function('module', 'window', block(quizHtml, 'quiz'))(qm, { MODEL: M }); const QUIZ = qm.exports, Q = QUIZ.questions;

const text = quizHtml.replace(/<script id="model">[\s\S]*?<\/script>/, '');
ok('2a no banned terms, no narrator, no opinion words in the page or the quiz', !/CRR|coherence, rupture|Virtual Karl|bounded rationality|proves|confirms/i.test(text));
ok('2b no timers in the quiz: no countdown or time-remaining text', !/countdown|seconds left|time remaining|time is up/i.test(text));
ok('2c 9 to 12 questions in three levels, at least three per level', Q.length >= 9 && Q.length <= 12 && [1, 2, 3].every(l => Q.filter(q => q.level === l).length >= 3), Q.length + ' questions');
ok('2d every question has three options, a key and an equation', Q.every(q => q.options.length === 3 && q.key >= 0 && q.key < 3 && !!q.eq));
ok('2e topics cover precision, target form, action, shared models, complexity and accuracy', ['Precision', 'target form', 'action can', 'action cannot', 'Shared generative', 'Complexity'].every(t => Q.some(q => q.topic.indexOf(t) >= 0)));

for (const q of Q) { const m = QUIZ.runHeadless(q), got = q.decide(m);
  const nums = Object.keys(m).filter(k => typeof m[k] === 'number').map(k => k + '=' + (Math.abs(m[k]) >= 100 || Number.isInteger(m[k]) ? m[k].toFixed(0) : m[k].toPrecision(3))).join(' ');
  ok(`3 [level ${q.level}] ${q.id}: the experiment selects the keyed option ${'ABC'[q.key]}`, got === q.key, `measured → ${'ABC'[got]}  (${nums})`);
  const ex = q.explain(m); ok(`3e ${q.id}: the explanation quotes the measured numbers`, (ex.match(/\d+(\.\d+)?/g) || []).length >= 3 && !/NaN|undefined|null/.test(ex));
  const m2 = QUIZ.runHeadless(q); ok(`3r ${q.id}: the experiment is repeatable (same measurement twice)`, JSON.stringify(m) === JSON.stringify(m2)); }

// robustness across seeds: patch the seed inside setup by wrapping M.create / M.createFormed
for (const seed of [2, 3]) { const c0 = M.create, f0 = M.createFormed; M.create = o => c0(Object.assign({}, o, { seed })); M.createFormed = o => f0(Object.assign({}, o, { seed }));
  const diff = []; for (const q of Q) { const got = q.decide(QUIZ.runHeadless(q)); if (got !== q.key) diff.push(q.id + '→' + 'ABC'[got]); }
  M.create = c0; M.createFormed = f0;
  ok(`4 seed ${seed}: all twelve experiments select the same option as with the seed shown on the page`, diff.length === 0, diff.join(', ')); }

console.log(fail ? `\n${fail} FAILED` : '\nall bets passed'); process.exit(fail ? 1 : 0);
