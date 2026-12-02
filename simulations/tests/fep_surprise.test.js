const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'fep_surprise.html'), 'utf8');
const source = html.slice(html.indexOf('const responseCopy ='), html.indexOf('class WorldObject'));

function loadFish() {
  const options = new Map();
  const status = { textContent: 'No response selected.' };
  const document = { getElementById: id => id === 'responseStatus' ? status : {
    classList: { toggle: (_className, selected) => options.set(id, selected) },
  } };
  const math = Object.create(Math);
  math.random = () => 0.5;
  const context = vm.createContext({
    document,
    window: { innerWidth: 1366, innerHeight: 900 },
    Math: math,
  });
  vm.runInContext(source, context, { filename: 'fep_surprise.html' });
  return {
    run: expression => vm.runInContext(expression, context),
    status,
    active: () => [...options].filter(([, selected]) => selected).map(([id]) => id),
  };
}

test('the card clears its explanation and selection as surprise falls', () => {
  const { run, status, active } = loadFish();
  run('Fish.surprise = 0.4; Fish.decideResponse()');
  assert.equal(run('Fish.responseMode'), 'perception');
  assert.deepEqual(active(), ['perceptionResponse']);
  assert.match(status.textContent, /^Perception selected/);

  run('Fish.surprise = 0.19; Fish.decideResponse()');
  assert.equal(run('Fish.responseMode'), null);
  assert.deepEqual(active(), []);
  assert.equal(status.textContent, 'No response selected.');
});

test('danger selects action and the next response can select perception', () => {
  const { run, status, active } = loadFish();
  run('Fish.surprise = 0.8; Fish.omega = 0.9; Fish.beliefs.dangerActive = true; Fish.decideResponse()');
  assert.equal(run('Fish.responseMode'), 'action');
  assert.deepEqual(active(), ['actionResponse']);
  assert.match(status.textContent, /^Action selected/);

  run('Fish.beliefs.dangerActive = false; Fish.decideResponse()');
  assert.equal(run('Fish.responseMode'), 'perception');
  assert.deepEqual(active(), ['perceptionResponse']);
  assert.match(status.textContent, /^Perception selected/);
});
