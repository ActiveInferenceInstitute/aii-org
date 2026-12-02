const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 't_maze_fep.html'), 'utf8');
const phaseStart = html.indexOf('const phase = {');
const phaseEnd = html.indexOf('// INIT', phaseStart);
const phaseSource = html.slice(phaseStart, phaseEnd);

function loadPhase() {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { textContent: '', style: {} });
    return elements.get(id);
  };
  const math = Object.create(Math);
  math.random = () => 0.5;
  const context = vm.createContext({ $: element, Math: math });
  vm.runInContext(phaseSource, context, { filename: 't_maze_fep.html' });
  return [expression => vm.runInContext(expression, context), element];
}

test('reaching INFO preserves the phase-space belief and its expected values', () => {
  const [run, element] = loadPhase();
  element('phaseUnc').oninput({ target: { value: '0.5' } });
  const initialValues = run('JSON.stringify(calcPhaseEFE())');
  run(`
    for (let frame = 0; frame < 120; frame++) {
      updatePhaseAgent();
      if ($('phaseOutcome').style.opacity === '1') break;
    }
  `);
  assert.equal(element('phaseOutcome').textContent, '❓ Reached INFO. Belief stays at 50% left, 50% right.');
  assert.equal(run('phase.uncertainty'), 0.5);
  assert.equal(run('JSON.stringify(calcPhaseEFE())'), initialValues);
  assert.ok(run('Math.hypot(phase.agent.x - 0.5, phase.agent.y - 0.25) < 0.08'));
});

test('reset clears arrival feedback immediately and retains the slider belief', () => {
  const [run, element] = loadPhase();
  element('phaseUnc').oninput({ target: { value: '0.65' } });
  run('phase.agent.y = 0.25; updatePhaseAgent()');
  assert.match(element('phaseOutcome').textContent, /35% left, 65% right/);

  element('phaseReset').onclick();
  assert.equal(element('phaseOutcome').textContent, 'Watching agent...');
  assert.equal(element('phaseOutcome').style.opacity, '0.3');
  assert.equal(element('phaseUncVal').textContent, '35% left, 65% right');
  assert.equal(run('phase.uncertainty'), 0.65);
  assert.equal(run('phase.agent.y'), 0.85);
});
