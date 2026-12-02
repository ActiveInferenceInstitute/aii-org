const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function loadPage(page = 'tree_with_quiz.html') {
  const html = readFileSync(path.join(__dirname, '..', page), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const element = {
    getContext: () => ({ setTransform() {} }),
    addEventListener() {},
    clientWidth: 1366,
    clientHeight: 900,
  };
  const math = Object.create(Math);
  math.random = () => 0.5;
  const context = vm.createContext({
    document: { getElementById: () => element, addEventListener() {} },
    window: element,
    devicePixelRatio: 1,
    Math: math,
    requestAnimationFrame() {},
    setTimeout() {},
  });
  vm.runInContext(script, context, { filename: page });
  return expression => vm.runInContext(expression, context);
}

test('the stored growth proxy is independent of prediction error and the branch threshold', () => {
  const run = loadPage();
  run('const tip = segments[0]; tip.growth = 1; tip.C = 0.25; userPrecision = 2.5; update(0)');
  const originalMismatch = run('tip.predictionError');
  assert.equal(run('tip.growthProxy'), 0.625);
  run('userPrior = 0; update(0)');
  assert.notEqual(run('tip.predictionError'), originalMismatch);
  assert.equal(run('tip.growthProxy'), 0.625);

  run('tip.C = C_STAR - 0.01; update(0)');
  assert.ok(run('tip.growthProxy > C_STAR'));
  assert.equal(run('tip.ruptured'), false);
  run('tip.C = C_STAR + 0.01; update(0)');
  assert.equal(run('tip.ruptured'), true);
});

test('the original tree stores the precision-weighted growth proxy through a growth step', () => {
  const run = loadPage('self_evidencing_tree.html');
  run('const tip = segments[0]; tip.growth = 1; tip.C = 0.25; userPrecision = 2.5; update(0.05)');
  const accumulator = run('tip.C');
  const originalMismatch = run('tip.predictionError');
  assert.ok(accumulator > 0.25);
  assert.equal(run('tip.growthProxy'), accumulator * 2.5);
  run('userPrior = 0; update(0)');
  assert.notEqual(run('tip.predictionError'), originalMismatch);
  assert.equal(run('tip.growthProxy'), accumulator * 2.5);

  run('tip.C = C_STAR - 0.01; update(0)');
  assert.ok(run('tip.growthProxy > C_STAR'));
  assert.equal(run('tip.ruptured'), false);
  run('tip.C = C_STAR + 0.01; update(0)');
  assert.equal(run('tip.ruptured'), true);
});

test('the Medium policy question rewards lower preference cost minus information gain', () => {
  const question = loadPage()('quizData.medium.find(({ q }) => q.includes("Policies A and B"))');
  const [, cost, gainA, gainB] = question.q.match(/preference cost (\d+).*gains are (\d+) and (\d+)/);
  const costA = Number(cost) - Number(gainA);
  const costB = Number(cost) - Number(gainB);
  assert.ok(costB < costA);
  assert.equal(question.opts[question.ans], `B, because its G is −${Math.abs(costB)} and A’s G is ${costA}`);
  assert.match(question.explain, /2 − 1 = 1 and B gives 2 − 3 = −1/);
});

test('the Difficult answer and feedback use complexity minus accuracy', () => {
  const question = loadPage()('quizData.hard.find(({ q }) => q.startsWith("A bounded agent"))');
  const [, complexity, accuracy] = question.q.match(/complexity by (\d+) and improves accuracy by (\d+)/);
  const change = Number(complexity) - Number(accuracy);
  assert.ok(change < 0);
  assert.equal(question.opts[question.ans], `F decreases by ${Math.abs(change)}, so minimising F favours the new approximation`);
  assert.match(question.explain, /2 − 3 = −1/);
});
