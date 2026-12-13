// Characterise the original Reset to baseline control while issue 38 is open.
// A deliberate model change should update these observations with its rationale.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'dopamine_daniel.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function simulation() {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, { getContext() { return {}; } });
    return elements.get(id);
  }
  const context = vm.createContext({
    document: { getElementById: element, querySelectorAll: () => [] },
    requestAnimationFrame() {}, addEventListener() {}, innerWidth: 1366, innerHeight: 900,
  });
  const run = expression => vm.runInContext(expression, context);
  const read = expression => JSON.parse(run('JSON.stringify(' + expression + ')'));
  // Repeatable food layouts without changing the page's random generator.
  run('let seed = 41; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647');
  vm.runInContext(script, context, { filename: 'dopamine_daniel.html' });
  return { run, read, element };
}

test('baseline restores all four controls, clears the forager and redraws the food layout', () => {
  const { run, read, element } = simulation();
  run(`
    nt = { da: 91, ht: 60, oa: 33, ta: 42 };
    seeds = 12;
    ant.hasFood = true;
    ant.state = "return";
    ant.trail.push([1, 2]);
    foodSources[0].seeds = 0;
    resetBrain();
  `);
  assert.deepEqual(read('nt'), { da: 47, ht: 20, oa: 36, ta: 14 });
  for (const [key, value] of Object.entries({ da: 47, '5ht': 20, oa: 36, ta: 14 })) {
    assert.equal(Number(element('s_' + key).value), value);
    assert.equal(Number(element('v_' + key).textContent), value);
  }
  assert.equal(run('ant.x === nestX && ant.y === nestY && !ant.hasFood && ant.state === "idle"'), true);
  assert.equal(run('ant.trail.length === 0 && seeds === 0'), true);
  assert.equal(run('foodSources.length === 5 && foodSources.every(f => f.seeds >= 3 && f.seeds <= 7)'), true);
  const first = read('foodSources');
  run('resetBrain()');
  assert.notDeepEqual(read('foodSources'), first);
});

test('reset retains humidity, channel history, clocks and narrative before the next frame', () => {
  const { run, read } = simulation();
  run(`
    humidity = 17;
    t = 41;
    lastTime = 55;
    statT = 0.16;
    narAutoT = 7;
    narTimer = 2;
    narIdx = 3;
    narVisible = true;
    for (const channel of Object.values(ch)) {
      Object.assign(channel, { C: 0.6, st: 2, rup: 5, tRup: 12, amp: 0.5, sAmp: 0.4, rt: 0.035 });
    }
    computeDecision();
  `);
  const fields = '{ ch, humidity, t, lastTime, statT, narAutoT, narTimer, narIdx, narVisible, waterRisk, freeE, decision }';
  const before = read(fields);
  run('resetBrain()');
  assert.deepEqual(read(fields), before);
});

test('equal controls can produce different next-step risk after different serotonin histories', () => {
  const scores = [];
  for (const accumulation of [0.05, 0.20]) {
    const { run, read } = simulation();
    run('humidity = 17; ch.ht.C = ' + accumulation);
    run(`
      resetBrain();
      ch.ht.step(1 - humidity / 100 + 0.2, 0.016);
      computeDecision();
    `);
    const score = read('{ nt, humidity, precision: ch.ht.prec, waterRisk, freeE }');
    const precision = 0.4 * Math.exp(accumulation / 2.5);
    assert.ok(Math.abs(score.precision - precision) < 1e-12);
    assert.ok(Math.abs(score.waterRisk - 0.83 * 0.12 * precision) < 1e-12);
    scores.push(score);
  }
  assert.deepEqual(scores[0].nt, scores[1].nt);
  assert.equal(scores[0].humidity, scores[1].humidity);
  assert.ok(scores[0].waterRisk < scores[1].waterRisk);
  assert.ok(scores[0].freeE < scores[1].freeE);
});
