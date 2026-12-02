const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'cochlea.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function loadModel() {
  const element = { getContext: () => ({}), addEventListener() {} };
  const context = vm.createContext({
    document: { getElementById: () => element },
    addEventListener() {},
    requestAnimationFrame() {},
    innerWidth: 1366,
    innerHeight: 900,
  });
  vm.runInContext(script, context, { filename: 'cochlea.html' });
  return (expression, inputs) => {
    Object.assign(context, inputs);
    return vm.runInContext(expression, context);
  };
}

test('Greenwood references and physical endpoints round-trip', () => {
  const run = loadModel();
  for (const [position, frequency] of [
    [0, 19.848], [0.05, 65.08540960015584], [0.25, 408.480836367047],
    [0.5, 1710.2665234154476], [0.75, 6070.798666930868],
    [0.9, 12693.575309038568], [1, 20677.074311075532],
  ]) {
    assert.ok(Math.abs(run('greenwood(position)', { position }) - frequency) < 1e-9);
    assert.ok(Math.abs(run('invGreenwood(frequency)', { frequency }) - position) < 1e-10);
  }
});

test('the sampled bands and reversed spiral use the same Greenwood interval', () => {
  const run = loadModel();
  const bandCount = run('N_BANDS');
  for (let band = 0; band < bandCount; band++) {
    assert.ok(Math.abs(run('bandFractionForFrequency(bandFreq[band])', { band }) - band / (bandCount - 1)) < 1e-10);
    assert.equal(run('spiralPointForFrequency(bandFreq[band]).bandIdx', { band }), band);
  }
  assert.equal(run('bandFractionForFrequency(greenwood(0))'), 0);
  assert.equal(run('bandFractionForFrequency(greenwood(1))'), 1);
});

test('synthetic tones peak at the band nearest their inverse Greenwood coordinate', () => {
  const run = loadModel();
  for (const [frequency, band] of [[100, 2], [440, 16], [1000, 26], [4000, 46], [7943.282347242814, 56]]) {
    const peak = run(`
      toneFreq = frequency;
      toneActive = true;
      updateCRR(0.01);
      C_rate.indexOf(Math.max(...C_rate));
    `, { frequency });
    assert.equal(peak, band, `tone at ${frequency} Hz`);
  }
});
