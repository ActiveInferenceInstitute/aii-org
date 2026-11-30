const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'ant_colony.html'), 'utf8');
const evaporate = html.match(/^function evaporate\(dt\)\{[\s\S]*?^\}/m)?.[0];
assert.ok(evaporate, 'Missing the simulation evaporation function');

function decay(dt, count, initial = [1]) {
  const pherFood = Float32Array.from(initial);
  const pherExplore = Float32Array.from(initial);
  vm.runInNewContext(`${evaporate}\nfor (let index = 0; index < count; index++) evaporate(dt);`, {
    pherFood, pherExplore, dt, count, evapRate: 0.5, pow: Math.pow,
  });
  return { pherFood, pherExplore };
}

test('pheromone decay agrees across step sizes for the same elapsed time', () => {
  const at60Hz = decay(1 / 60, 60);
  const at30Hz = decay(1 / 30, 30);
  for (const field of ['pherFood', 'pherExplore']) {
    assert.ok(Math.abs(at60Hz[field][0] - at30Hz[field][0]) < 1e-6, field);
  }
});

test('a zero-duration step leaves both pheromone fields intact', () => {
  const initial = [1, 0.0005];
  const { pherFood, pherExplore } = decay(0, 1, initial);
  assert.deepEqual(pherFood, Float32Array.from(initial));
  assert.deepEqual(pherExplore, Float32Array.from(initial));
});

test('a 60 Hz step retains both original calibrated multipliers', () => {
  const { pherFood, pherExplore } = decay(1 / 60, 1);
  const foodMultiplier = 1 - 0.5 * 0.012;
  assert.equal(pherFood[0], Math.fround(foodMultiplier));
  assert.equal(pherExplore[0], Math.fround(foodMultiplier * 0.97));
});
