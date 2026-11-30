const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'Apple-Frog.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const calculations = source.split('// ========== START ==========')[0];

function loadModel() {
  const context = vm.createContext({ document: { getElementById: () => null } });
  vm.runInContext(calculations, context, { filename: 'Apple-Frog.html' });
  return (prior, stimulus) => {
    Object.assign(context, { prior, stimulus });
    return JSON.parse(vm.runInContext(`
      state.prior = prior;
      state.stimulus = stimulus;
      computePosterior();
      computePredictionError();
      computeHeuristic();
      JSON.stringify([state.posterior, state.predictionError, state.heuristic]);
    `, context));
  };
}

test('both zero-evidence settings have undefined derived metrics', () => {
  const metrics = loadModel();
  assert.deepEqual(metrics(0, 1), [null, null, null]);
  assert.deepEqual(metrics(1, 0), [null, null, null]);
});

test('supported endpoints retain exact posterior probabilities', () => {
  const metrics = loadModel();
  assert.deepEqual(metrics(0, 0), [0, 0, 0]);
  assert.deepEqual(metrics(1, 1), [1, 0, 0]);
});

test('a defined setting recovers after zero evidence', () => {
  const metrics = loadModel();
  assert.deepEqual(metrics(0, 1), [null, null, null]);
  assert.deepEqual(metrics(0.5, 0.5), [0.5, 0, 0]);
  const [posterior, error, score] = metrics(0.01, 1);
  assert.equal(posterior, 1);
  assert.equal(error, 0);
  assert.ok(Number.isFinite(score));
});

test('the positive-evidence heuristic retains its weighted KL term', () => {
  const metrics = loadModel();
  const [posterior, error, score] = metrics(0.25, 0.75);
  assert.equal(posterior, 0.5);
  assert.equal(error, 0.25);
  assert.ok(Math.abs(score - (0.0625 + 0.15 * Math.log(4 / 3))) < 1e-12);
});
