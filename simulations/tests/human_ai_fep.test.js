const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'human_ai_fep(experiment_only_for_discussion_AICACP).html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'Missing the discussion demo script');

function scene() {
  const elements = new Map();
  const strokes = [];
  let drawing = [], now = 0;
  const canvas = {
    setTransform() {}, clearRect() {}, fillRect() {}, fillText() {}, setLineDash() {},
    beginPath() { drawing = []; },
    moveTo(x, y) { drawing.push([x, y]); },
    lineTo(x, y) { drawing.push([x, y]); },
    stroke() { strokes.push({ color: this.strokeStyle, points: drawing }); },
  };
  function element(id) {
    if (!elements.has(id)) {
      const listeners = new Map();
      elements.set(id, {
        style: {}, options: [], classList: { add() {} },
        getContext: () => canvas,
        getBoundingClientRect: () => ({ width: 700, height: 120 }),
        addEventListener(type, handler) { listeners.set(type, handler); },
        input(value) { listeners.get('input')({ target: { value } }); },
      });
    }
    return elements.get(id);
  }
  const math = Object.create(Math);
  math.random = () => 0.4;
  const context = vm.createContext({
    document: { getElementById: element, querySelectorAll: () => [] },
    devicePixelRatio: 1, Math: math, performance: { now: () => now },
    window: { addEventListener() {} }, requestAnimationFrame() {},
  });
  vm.runInContext(script, context);
  return {
    run: code => vm.runInContext(code, context),
    element,
    advance(ms) { now += ms; },
    markers(color) {
      strokes.length = 0;
      vm.runInContext('drawTrace()', context);
      return strokes.filter(stroke => stroke.color === color).map(stroke => stroke.points[0][0]);
    },
  };
}

test('trace rolls its values and rendered update markers together for all three sources', () => {
  const model = scene();
  const length = model.run('TRACE_LEN');
  const frames = length * 4 + 19;
  model.run(`attachLLM(0); nodes[0].trust=0;
    for(let frame=0;frame<${frames};frame++){
      nodes[0].E=frame%3===0?THRESH_P:0.1;
      edges[0].E=frame%4===1?THRESH_S:0.2;
      llmNodes[0].E=frame%5===2?THRESH_S:0.3;
      updateDynamics(0);
    }`);
  const expectedPositions = (period, offset) => Array.from({ length }, (_, index) => index)
    .filter(index => (frames - length + index) % period === offset)
    .map(index => 35 + (index / length) * 655);
  assert.deepEqual(model.markers('rgba(122,90,138,.3)'), expectedPositions(3, 0));
  assert.deepEqual(model.markers('rgba(90,138,122,.15)'), expectedPositions(4, 1));
  assert.deepEqual(model.markers('rgba(74,138,154,.2)'), expectedPositions(5, 2));
  assert.equal(model.run('traceData.agent.length + traceData.blk.length + traceData.llm.length'), length * 3);
  assert.ok(model.run(`Object.values(traceData).every(samples => samples.length===TRACE_LEN)`));
  assert.equal(model.run('traceData.agent.at(-1).value'), (frames - 1) % 3 === 0 ? 0 : 0.1);
});

test('attachments, removals and the agent slider reset samples and update markers', () => {
  const model = scene();
  const assertTraceReset = () => {
    assert.equal(model.run('Object.values(traceData).reduce((sum, samples) => sum + samples.length, 0)'), 0);
    assert.deepEqual(model.markers('rgba(122,90,138,.3)'), []);
  };
  model.run('nodes[0].E=THRESH_P; edges[0].E=THRESH_S; updateDynamics(0);');
  assert.deepEqual(model.markers('rgba(122,90,138,.3)'), [35]);
  model.run('attachLLM(0);');
  assertTraceReset();
  model.run('llmNodes[0].E=THRESH_S; updateDynamics(0);');
  assert.equal(model.run('traceData.llm.length'), 1);
  assert.deepEqual(model.markers('rgba(74,138,154,.2)'), [35]);
  model.run('detachLLM(0);');
  assertTraceReset();
  model.run('updateDynamics(0); attachAll();');
  assertTraceReset();
  model.run('updateDynamics(0); detachAll();');
  assertTraceReset();
  model.run('updateDynamics(0);');
  model.element('nSlider').input('1');
  assertTraceReset();
  model.run('updateDynamics(0);');
  assert.equal(model.run('nodes.length'), 1);
  assert.equal(model.run('traceData.agent.length'), 1);
  assert.equal(model.run('traceData.blk.length + traceData.llm.length'), 0);
});

test('eligible evidence can be credited before the first event and independently goes undefined', () => {
  const model = scene();
  model.advance(1200);
  model.run('attachLLM(0);');
  model.advance(1200);
  model.run('for(const nd of nodes){nd.E=0;nd.rate=0;} edges[0].E=0; llmNodes[0].E=THRESH_S; updateDynamics(0);');
  const llmAmount = model.run('nodes[0].hLlmE');
  assert.ok(llmAmount > 0);
  assert.equal(model.element('hidExtPct').textContent, `(${llmAmount.toPrecision(3)} model units)`);
  assert.equal(model.element('hidLLM').style.width, '100%');
  assert.equal(model.element('provTotal').textContent, '(undefined: no agent updates)');
  model.run('nodes[0].E=THRESH_P; updateDynamics(0);');
  assert.equal(model.element('hidExtPct').textContent, '(undefined: no eligible evidence)');
  assert.equal(model.element('hidLLM').style.width, '0%');
  assert.equal(model.element('embAbstract').style.width, '0%');
  assert.equal(model.element('mEmbodied').textContent, '—');
  assert.equal(model.element('mDeficit').textContent, '—');
  assert.equal(model.element('provTotal').textContent, '(1 update)');
  assert.equal(model.element('provSelf').style.width, '100%');
});

test('self, human and LLM events stay separate from the current source shares', () => {
  const model = scene();
  model.run(`attachLLM(0); entrainment=1;
    for(const nd of nodes){nd.rate=0;nd.E=0;}
    edges[0].E=0;
    nodes[0].E=THRESH_P*.85-.01; nodes[1].E=THRESH_P;
    updateDynamics(0);`);
  assert.equal(model.run('nodes[0].lastKick'), 'human');
  assert.ok(model.run('nodes[0].hHumanE') > 0);
  assert.equal(model.element('hidHuman').style.width, '100%');
  assert.equal(model.element('provSelf').style.width, '100%');
  model.run('nodes[0].E=THRESH_P; updateDynamics(0);');
  assert.equal(model.run('metrics.provHuman'), 1);
  model.run('llmNodes[0].E=THRESH_S; nodes[0].E=THRESH_P*.85-.01; updateDynamics(0);');
  assert.equal(model.run('nodes[0].lastKick'), 'llm');
  model.run('nodes[0].E=THRESH_P; updateDynamics(0);');
  assert.equal(model.run('metrics.provSelf'), 1);
  assert.equal(model.run('metrics.provHuman'), 1);
  assert.equal(model.run('metrics.provLLM'), 1);
  assert.equal(model.element('provTotal').textContent, '(3 updates)');

  model.run(`entrainment=0; nodes[0].E=0; nodes[0].rate=0.8; nodes[1].E=0; nodes[1].rate=0;
    llmNodes[0].E=THRESH_S; updateDynamics(.25);`);
  const [self, human, directLlm, relayedLlm] = JSON.parse(model.run(
    'JSON.stringify([nodes[0].hSelfE,nodes[1].hHumanE,nodes[0].hLlmE,nodes[1].hLlmE])'
  ));
  assert.ok(self > 0 && human > 0 && directLlm > 0 && relayedLlm > 0);
  const eligible = self + human + directLlm + relayedLlm;
  const llmShare = (directLlm + relayedLlm) / eligible * 100;
  assert.ok(Math.abs(parseFloat(model.element('hidLLM').style.width) - llmShare) < 1e-8);
  assert.equal(model.element('hidExtPct').textContent, `(${eligible.toPrecision(3)} model units)`);
  assert.equal(model.element('provLLM').style.width, ((1 / 3) * 100) + '%');
  model.run('detachLLM(0);');
  assert.equal(model.element('hidExtPct').textContent, '(undefined: no eligible evidence)');
  assert.equal(model.element('provTotal').textContent, '(undefined: no agent updates)');
});
