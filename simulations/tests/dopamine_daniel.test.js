// The original's partial reset must refresh the view without taking a model step.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'dopamine_daniel.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function simulation() {
  const elements = new Map();
  const frames = [];
  function element(id) {
    if (!html.includes('id="' + id + '"')) return null;
    if (!elements.has(id)) elements.set(id, {
      style: {}, classList: { contains: name => name === 'open' }, labels: [],
      getContext() {
        return {
          arc() {}, beginPath() {}, ellipse() {}, fill() {}, fillRect() {}, lineTo() {},
          moveTo() {}, quadraticCurveTo() {}, restore() {}, rotate() {}, save() {},
          scale() {}, stroke() {}, translate() {}, createRadialGradient: () => ({ addColorStop() {} }),
          fillText: text => this.labels.push(text),
        };
      },
    });
    return elements.get(id);
  }
  const context = vm.createContext({
    document: { getElementById: element, querySelectorAll: () => [] },
    requestAnimationFrame: fn => frames.push(fn), addEventListener() {}, innerWidth: 1366, innerHeight: 900,
  });
  const run = expression => vm.runInContext(expression, context);
  const read = expression => JSON.parse(run('JSON.stringify(' + expression + ')'));
  // Repeatable food layouts without changing the page's random generator.
  run('let seed = 41; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647');
  vm.runInContext(script, context, { filename: 'dopamine_daniel.html' });
  function tick(now) {
    assert.equal(frames.length, 1);
    frames.shift()(now);
  }
  return { run, read, element, tick };
}

test('the partial reset button describes what changes and what persists', () => {
  const button = html.match(/<button\b[^>]*onclick="resetBrain\(\)"[^>]*>[^<]*<\/button>/)?.[0];
  assert.ok(button, 'Missing reset button');
  assert.match(button, />Partial reset<\/button>/);
  assert.match(button, /aria-describedby="reset-help"/);
  const help = html.match(/<p id="reset-help">([^<]+)<\/p>/)[1];
  for (const word of ['amines', 'forager', 'seeds', 'food', 'humidity', 'channel history', 'time', 'narration']) {
    assert.ok(help.toLowerCase().includes(word), word);
  }
  assert.match(html, /id="reset-status" role="status"/);
});

test('partial reset restores all four controls, clears the forager and redraws the food layout', () => {
  const { run, read, element } = simulation();
  run(`
    nt = { da: 91, ht: 60, oa: 33, ta: 37 };
    seeds = 12;
    ant.x += 40;
    ant.hasFood = true;
    ant.state = "returning";
    ant.trail.push({ x: 1, y: 2, age: 0 });
    foodSources[0].seeds = 0;
    resetBrain();
  `);
  assert.deepEqual(read('nt'), { da: 47, ht: 20, oa: 36, ta: 14 });
  for (const [key, value] of Object.entries({ da: 47, '5ht': 20, oa: 36, ta: 14 })) {
    assert.equal(Number(element('s_' + key).value), value);
    assert.equal(Number(element('v_' + key).textContent), value);
  }
  assert.equal(run('ant.x === nestX && ant.y === nestY && !ant.hasFood && ant.state === "idle"'), true);
  assert.equal(run('ant.trail.length === 0 && !ant.target && ant.speed === 0 && seeds === 0'), true);
  assert.equal(run('foodSources.length === 5 && foodSources.every(f => f.seeds >= 3 && f.seeds <= 7)'), true);
  const first = read('foodSources');
  run('resetBrain()');
  assert.notDeepEqual(read('foodSources'), first);
});

test('reset retains humidity, channel history, clocks and narrative before the next frame', () => {
  const { run, read, element } = simulation();
  element('s_hum').value = '17';
  element('s_hum').oninput();
  run(`
    t = 41;
    lastTime = 55;
    statT = 0.16;
    narAutoT = 7;
    narTimer = 2;
    narIdx = 3;
    narVisible = true;
    for (const channel of Object.values(ch)) {
      Object.assign(channel, { C: 0.6, st: 2, rup: 5, tRup: 12, amp: 0.5, sAmp: 0.4, rt: 0.035, prec: 1.25, om: 2 });
    }
    nt.da = 5;
    computeDecision();
  `);
  const fields = '{ ch, humidity, t, lastTime, statT, narAutoT, narTimer, narIdx, narVisible, waterRisk, freeE, decision }';
  const before = read(fields);
  run('resetBrain()');
  assert.deepEqual(read(fields), before);
  assert.equal(element('s_hum').value, '17');
  assert.equal(element('v_hum').textContent, '17%');
});

test('each activation refreshes both seed counts and canvases without drawing extra random numbers', () => {
  const sim = simulation();
  const reference = simulation();
  for (const model of [sim, reference]) {
    model.run('humidity = 17; statT = 0.24; seeds = 12; nt.da = 91; nt.ht = 60');
    model.tick(16);
  }
  const { run, read, element, tick } = sim;
  assert.equal(Number(element('st_seeds').textContent), 12);
  assert.match(element('status-bar').textContent, /Seeds:12$/);
  for (let i = 0; i < 2; i++) {
    element('c').labels.length = element('bc').labels.length = 0;
    run('resetBrain()');
    reference.run('initWorld()');
    const world = '{ seed, ant, foodSources, seeds }';
    assert.deepEqual(read(world), reference.read(world));
    assert.equal(Number(element('st_seeds').textContent), 0);
    assert.equal(element('st_ratio').textContent, '2.35');
    assert.equal(element('status-bar').textContent, 'DA:47 5-HT:20 OA:36 TA:14 · DA:5-HT=2.35 · ' + run('decision') + ' · Seeds:0');
    assert.ok(element('c').labels.includes('IDLE'));
    assert.deepEqual(element('c').labels.filter(s => s.endsWith(' seeds')), read('foodSources.map(f => f.seeds + " seeds")'));
    assert.ok(element('bc').labels.includes('DA:5-HT = 2.4'));
    assert.match(element('reset-status').textContent, /zero seeds/i);
  }
  tick(32);
});

test('new scores appear on the first frame and the regular refresh still uses the original timer', () => {
  const { run, element, tick } = simulation();
  run('humidity = 17; ch.ht.C = 0.2; nt.da = 5; statT = 0.2; computeDecision(); updateStats(); resetBrain()');
  const text = id => element(id).textContent;
  assert.equal(text('st_dec'), 'STAY');
  assert.equal(text('st_risk'), '0.10');
  assert.equal(run('statT'), 0.2);
  tick(16);
  assert.equal(text('st_dec'), 'FORAGE');
  assert.equal(text('st_risk'), '0.04');
  assert.equal(text('st_fe'), run('freeE.toFixed(2)'));
  assert.equal(text('p_5ht'), '0.43');
  assert.match(text('status-bar'), /FORAGE · Seeds:0$/);
  run('seeds = 1');
  tick(50);
  assert.equal(run('statT'), 0.25);
  assert.equal(Number(text('st_seeds')), 0);
  tick(51);
  assert.equal(run('statT'), 0);
  assert.equal(Number(text('st_seeds')), 1);
  assert.match(text('status-bar'), /Seeds:1$/);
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
