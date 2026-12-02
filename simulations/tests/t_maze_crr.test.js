const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 't_maze_crr.html'), 'utf8');
const phaseStart = html.indexOf('const phase = {');
const phaseEnd = html.indexOf('function resizePhaseCanvas()', phaseStart);
const phaseSource = html.slice(phaseStart, phaseEnd);

function loadPhase() {
  const context = vm.createContext({});
  vm.runInContext(phaseSource, context, { filename: 't_maze_crr.html' });
  return expression => vm.runInContext(expression, context);
}

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
}

test('left probability, certainty and the three strengths are distinct quantities', () => {
  const run = loadPhase();
  for (const [pLeft, certainty, coherence, left, right] of [
    [0.2, 0.6, 0.8, 0, Math.tanh(0.5)],
    [0.5, 0, 2, 0, 0],
    [0.8, 0.6, 0.8, Math.tanh(0.5), 0],
  ]) {
    run(`phase.pLeft = ${pLeft}`);
    close(run('calcPhaseCertainty()'), certainty);
    const strengths = run('calcCRR()');
    close(strengths.cohValue, coherence);
    close(strengths.regenLeft, left);
    close(strengths.regenRight, right);
  }
});

test('the weight controls and Omega affect strength and motion with belief held fixed', () => {
  const run = loadPhase();
  run('phase.cohWeight = 0; phase.prefWeight = 2');
  close(run('calcPhaseCertainty()'), 0.6);
  close(run('calcCRR().regenRight'), 2 * Math.tanh(0.5));

  const direction = run('getForces()');
  close(direction.fy / direction.fx, -0.6 / 0.35);
  run('phase.omega = 2');
  close(run('calcCRR().regenRight'), 2 * Math.tanh(0.6 / 4.2));
  assert.ok(run('getForces().fx') < direction.fx);

  run('phase.prefWeight = 0');
  close(run('getForces().fx'), 0);
  close(run('getForces().fy'), 0);
});
