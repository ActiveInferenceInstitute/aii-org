const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'human_eye.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'Missing the original eye script');

function scene({ webgl = true, compile = true, link = true } = {}) {
  const annotations = [], frames = [], diagnostics = [], uniforms = new Map(), shaders = new Map();
  const calls = { viewports: 0, compiled: 0, linked: 0, used: 0, drawn: 0, cleared: 0 };
  const gl = {
    VERTEX_SHADER: 'vertex', FRAGMENT_SHADER: 'fragment',
    viewport() { calls.viewports++; },
    createShader: type => ({ type }),
    shaderSource(shader, source) { shaders.set(shader.type, source); },
    compileShader() { calls.compiled++; },
    getShaderParameter: shader => shader.type === 'vertex' || compile,
    getShaderInfoLog: () => 'fixture shader diagnostic', deleteShader() {},
    createProgram: () => ({}), attachShader() {},
    linkProgram() { calls.linked++; },
    getProgramParameter: () => link,
    getProgramInfoLog: () => 'fixture linker diagnostic', deleteProgram() {},
    useProgram() { calls.used++; },
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {},
    getAttribLocation: () => 0, enableVertexAttribArray() {}, vertexAttribPointer() {},
    getUniformLocation: (program, name) => name,
    uniform1f(name, value) { uniforms.set(name, value); }, uniform2f() {},
    drawArrays() { calls.drawn++; },
  };
  const overlay = {
    clearRect() { calls.cleared++; annotations.length = 0; },
    fillText(text) { annotations.push(text); }, measureText: text => ({ width: text.length * 7 }),
    fillRect() {}, strokeRect() {}, setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {},
    arc() {}, fill() {}, stroke() {},
  };
  const elements = new Map();
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
    if (elements.has(id)) continue;
    const listeners = new Map();
    elements.set(id, {
      hidden: true,
      getContext: type => type === 'webgl' ? (webgl ? gl : null) : overlay,
      addEventListener(event, fn) { listeners.set(event, fn); },
      fire(event, values) { listeners.get(event).call(Object.assign(this, values)); },
    });
  }
  vm.runInNewContext(script, {
    document: { getElementById: id => elements.get(id), querySelectorAll: () => [] },
    innerWidth: 900, innerHeight: 700, addEventListener() {},
    requestAnimationFrame: frame => frames.push(frame),
    console: { error: (...record) => diagnostics.push(record) },
  });
  return { element: id => elements.get(id), annotations, frames, diagnostics, uniforms, shaders, calls };
}

test('the CRR readout reports the effective shader constant while optical controls still change', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, 'IDs must uniquely identify the Canvas and readouts');
  const model = scene();
  const omega = Number(model.shaders.get('fragment').match(/float C=PI\*rN,om=([\d.]+),cs=PI/)[1]);
  assert.equal(omega, Math.fround(1 / Math.PI));
  assert.equal(model.element('omegaValue').textContent, omega.toFixed(3));
  assert.equal(model.element('precisionValue').textContent, (1 / omega).toFixed(3));
  model.element('iM').fire('input', { value: '.9' });
  model.element('iL').fire('input', { value: '.22' });
  model.element('iD').fire('input', { value: '1.2' });
  model.frames.shift()(16);
  assert.equal(model.uniforms.get('MEL'), .9);
  assert.equal(model.uniforms.get('LIT'), .22);
  assert.equal(model.uniforms.get('DEP'), 1.2);
  assert.equal(model.element('omegaValue').textContent, omega.toFixed(3));
  assert.equal(model.element('precisionValue').textContent, (1 / omega).toFixed(3));
});

test('the rendered inversion uniform, Canvas annotations and readout turn on and off together', () => {
  const model = scene();
  model.frames.shift()(16);
  assert.equal(model.uniforms.get('tINVERT'), 0);
  assert.equal(model.element('inversionStatus').textContent, 'Off');
  assert.deepEqual(model.annotations, []);
  model.element('tInvert').fire('change', { checked: true });
  model.frames.shift()(32);
  assert.equal(model.uniforms.get('tINVERT'), 1);
  assert.equal(model.element('inversionStatus').textContent, 'On');
  assert.ok(model.annotations.includes('Cornea: spatial inversion at the blanket boundary'));
  model.element('tInvert').fire('change', { checked: false });
  model.frames.shift()(48);
  assert.equal(model.uniforms.get('tINVERT'), 0);
  assert.equal(model.element('inversionStatus').textContent, 'Off');
  assert.deepEqual(model.annotations, []);
  assert.equal(model.calls.cleared, 3);
});

test('missing WebGL reports an unavailable context before starting animation', () => {
  const model = scene({ webgl: false });
  assert.equal(model.element('renderStatus').hidden, false);
  assert.equal(model.element('renderStatus').textContent, 'WebGL is unavailable.');
  assert.equal(model.calls.compiled, 0);
  assert.equal(model.frames.length, 0);
});

test('compile and link guards preserve their diagnostic and never run an invalid program', () => {
  for (const [setup, message, diagnostic, linked] of [
    [{ compile: false }, 'Fragment shader compilation failed.', 'fixture shader diagnostic', 0],
    [{ link: false }, 'WebGL program linking failed.', 'fixture linker diagnostic', 1],
  ]) {
    const model = scene(setup);
    assert.equal(model.element('renderStatus').hidden, false);
    assert.equal(model.element('renderStatus').textContent, message);
    assert.deepEqual(model.diagnostics, [[message, diagnostic]]);
    assert.equal(model.calls.compiled, 2);
    assert.equal(model.calls.linked, linked);
    assert.equal(model.calls.used, 0);
    assert.equal(model.calls.drawn, 0);
    assert.equal(model.frames.length, 0);
  }
});
