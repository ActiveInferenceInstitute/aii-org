const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'cochlea.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function loadModel(inputs = {}) {
  const element = { getContext: () => ({}), addEventListener() {} };
  const context = vm.createContext({
    document: { getElementById: () => element },
    addEventListener() {},
    requestAnimationFrame() {},
    innerWidth: 1366,
    innerHeight: 900,
    ...inputs,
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

// Both editions use synthetic permission promises, tracks and audio nodes.
function syntheticInput({ failSetup = false } = {}) {
  const requests = [];
  const events = { closes: 0, disconnects: 0, stops: 0 };
  class AudioContext {
    close() { events.closes++; return Promise.resolve(); }
    createMediaStreamSource() {
      return { connect() {}, disconnect() { events.disconnects++; } };
    }
    createAnalyser() {
      if (failSetup) throw new Error('Synthetic analyser failure');
      return { frequencyBinCount: 1024 };
    }
    createOscillator() {
      return { frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
    createGain() { return { gain: { setValueAtTime() {} }, connect() {}, disconnect() {} }; }
  }
  const navigator = { mediaDevices: { getUserMedia: () => new Promise((resolve, reject) => {
    requests.push({ resolve, reject });
  }) } };
  function grant(count = 1, state = 'live') {
    const tracks = Array.from({ length: count }, () => ({
      readyState: state, onended: null,
      stop() { events.stops++; this.readyState = 'ended'; },
      end() { this.readyState = 'ended'; this.onended?.(); },
    }));
    requests.at(-1).resolve({ getTracks: () => tracks });
    return tracks;
  }
  return { window: { AudioContext }, navigator, requests, events, grant };
}

function microphone(options) {
  const { window, navigator, requests, events, grant } = syntheticInput(options);
  const buttons = {};
  const page = {};
  const element = () => ({
    getContext: () => ({}), addEventListener() {},
    classList: { add() {}, remove() {} },
  });
  const run = loadModel({
    window, navigator,
    console: { error() {} },
    document: { getElementById: id => buttons[id] ??= element() },
    addEventListener: (type, handler) => { page[type] = handler; },
  });
  return { run, requests, events, grant, page, click: () => run('toggleMic()') };
}

test('pending cancellation stops all late tracks without claiming audio', async () => {
  const h = microphone();
  const pending = h.click();
  await h.click();
  assert.equal(h.requests.length, 1);
  h.grant(2);
  await pending;
  assert.equal(h.run('!micActive && !micRequest && !micStream && !audioCtx'), true);
  assert.deepEqual(h.events, { closes: 0, disconnects: 0, stops: 2 });
});

test('mock refusal allows retry, then pagehide cancels pending ownership', async () => {
  const h = microphone();
  const denied = h.click();
  h.requests[0].reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
  await denied;
  assert.equal(h.run("document.getElementById('micBtn').textContent"), 'Mic Denied');
  const pending = h.click();
  h.page.pagehide();
  h.grant();
  await pending;
  assert.equal(h.run('!micActive && !micRequest && !audioCtx'), true);
  assert.deepEqual(h.events, { closes: 0, disconnects: 0, stops: 1 });
});

test('capture setup failure releases the source, stream and context', async () => {
  const h = microphone({ failSetup: true });
  const pending = h.click();
  h.grant();
  await pending;
  assert.equal(h.run('!micActive && !micStream && !analyser && !audioCtx'), true);
  assert.equal(h.run("document.getElementById('micBtn').textContent"), 'Mic Unavailable');
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 1 });
});

test('disable preserves the shared tone context until page teardown', async () => {
  const h = microphone();
  h.run('toggleTone()');
  const pending = h.click();
  h.grant();
  await pending;
  assert.equal(h.run('micActive && toneActive'), true);
  await h.click();
  assert.deepEqual(h.events, { closes: 0, disconnects: 1, stops: 1 });
  h.page.pagehide();
  assert.equal(h.run('!micActive && !toneActive && !audioCtx'), true);
  assert.equal(h.events.closes, 1);
});

test('page teardown releases active capture exactly once', async () => {
  const h = microphone();
  const pending = h.click();
  h.grant(2);
  await pending;
  h.page.pagehide();
  h.page.pagehide();
  assert.equal(h.run('!micActive && !micStream && !analyser && !audioCtx'), true);
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
});

test('a disconnected microphone releases the graph and cannot stop a later stream', async () => {
  const h = microphone();
  const pending = h.click();
  const [track] = h.grant(2);
  await pending;
  const oldHandler = track.onended;
  track.end();
  assert.equal(h.run('!micActive && !micStream && !micSource && !analyser && !audioCtx'), true);
  assert.equal(track.onended, null);
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
  const retry = h.click();
  h.grant();
  await retry;
  oldHandler();
  assert.equal(h.run('micActive'), true);
  h.page.pagehide();
  assert.deepEqual(h.events, { closes: 2, disconnects: 2, stops: 3 });
});

test('permission resolving with an already-ended track cannot activate capture', async () => {
  const h = microphone();
  const pending = h.click();
  h.grant(1, 'ended');
  await pending;
  assert.equal(h.run('!micActive && !micStream && !micRequest && !audioCtx'), true);
  assert.equal(h.events.stops, 1);
});

test('disconnection preserves a separately playing tone', async () => {
  const h = microphone();
  h.run('toggleTone()');
  const pending = h.click();
  const [track] = h.grant();
  await pending;
  track.end();
  assert.equal(h.run('!micActive && toneActive && !!audioCtx'), true);
  assert.deepEqual(h.events, { closes: 0, disconnects: 1, stops: 1 });
  h.page.pagehide();
  assert.equal(h.events.closes, 1);
});

test('a stream without tracks cannot claim ownership', async () => {
  const h = microphone();
  const pending = h.click();
  h.grant(0);
  await pending;
  assert.equal(h.run('!micActive && !micStream && !micRequest && !audioCtx'), true);
  assert.equal(h.events.closes, 0);
});

test('late refusal following cancellation and pagehide permits a clean retry', async () => {
  const h = microphone();
  const pending = h.click();
  await h.click();
  h.page.pagehide();
  h.requests[0].reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
  await pending;
  assert.equal(h.requests.length, 1);
  assert.equal(h.run("document.getElementById('micBtn').textContent"), 'Enable Microphone');
  assert.equal(h.run('!micRequest && !micStream && !audioCtx'), true);
  const retry = h.click();
  h.grant(2);
  await retry;
  assert.equal(h.run('micActive && micStream.getTracks().length === 2'), true);
  h.page.pagehide();
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
});

test('a queued end from a sibling track cannot release a replacement stream', async () => {
  const h = microphone();
  const first = h.click();
  const [ended, sibling] = h.grant(2);
  await first;
  const queued = sibling.onended;
  ended.end();
  assert.equal(sibling.onended, null);
  const next = h.click();
  const [live] = h.grant();
  await next;
  queued();
  assert.equal(h.run('micStream.getTracks()[0]'), live);
  assert.equal(live.readyState, 'live');
  assert.equal(h.run("document.getElementById('micBtn').textContent"), 'Microphone Active');
  h.page.pagehide();
  assert.deepEqual(h.events, { closes: 2, disconnects: 2, stops: 3 });
});

test('an analyser failure after a tone starts releases only microphone resources', async () => {
  const h = microphone({ failSetup: true });
  const pending = h.click();
  h.run('toggleTone()');
  const context = h.run('audioCtx');
  h.grant(2);
  await pending;
  assert.equal(h.run('audioCtx'), context);
  assert.equal(h.run('toneActive && !micActive && !micRequest && !micStream && !analyser'), true);
  assert.deepEqual(h.events, { closes: 0, disconnects: 1, stops: 2 });
  h.run('toggleTone()');
  h.page.pagehide();
  assert.equal(h.events.closes, 1);
});

// The new edition has its own microphone controller inside the view closure.
// Exercise the actual controller without starting the canvas or sound player.
function listener(options) {
  const html = readFileSync(path.join(__dirname, '..', 'cochlea_v2.html'), 'utf8');
  const controller = html.match(/const mic = \{[\s\S]*?(?=function micRead\()/)?.[0];
  assert.ok(controller, 'Missing the listening cochlea microphone controller');
  const exits = html.match(/^addEventListener\('(?:pagehide|beforeunload)'.+$/gm);
  assert.equal(exits?.length, 2, 'Expected both page exit handlers');
  const { window, navigator, requests, events, grant } = syntheticInput(options);
  const button = { setAttribute(name, value) { this[name] = value; } };
  const message = { classList: { toggle() {} } };
  const errors = [];
  const page = {};
  const S = { spec: { kind: 'tone' }, version: 0 };
  const script = [controller, ...exits, '({ mic, micStart, micStop })'].join('\n');
  const api = vm.runInNewContext(script, {
    window, navigator, document: { hidden: false }, S, running: true,
    console: { error: error => errors.push(error) },
    $: id => id === 'mic' ? button : message,
    addEventListener: (type, handler) => { page[type] = handler; },
    setKind(kind) { S.spec.kind = kind; },
    closeAudio() {}, stopSrc() {}, markKind() {}, readouts() {}, kick() {},
  }, { filename: 'cochlea_v2.html' });
  return { ...api, S, button, message, errors, requests, events, grant, page };
}

test('listening cochlea rejects empty, ended and partially ended grants before setup', async () => {
  for (const count of [0, 1, 2]) {
    const h = listener();
    const pending = h.micStart();
    const tracks = h.grant(count);
    if (count) tracks.at(-1).readyState = 'ended';
    await pending;
    assert.equal(h.mic.state, 'off');
    assert.equal(h.mic.stream, null);
    assert.equal(h.S.spec.kind, 'tone');
    assert.equal(h.button['aria-pressed'], 'false');
    assert.match(h.message.textContent, /could not be started/);
    assert.deepEqual(h.events, { closes: 0, disconnects: 0, stops: count });
    const retry = h.micStart();
    h.grant();
    await retry;
    assert.equal(h.mic.state, 'on');
    h.micStop();
    assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: count + 1 });
  }
});

test('listening cochlea distinguishes a refusal from a failed analyser on retry', async () => {
  const h = listener({ failSetup: true });
  const denied = h.micStart();
  h.requests[0].reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
  await denied;
  assert.match(h.message.textContent, /not allowed/);
  assert.deepEqual(h.events, { closes: 0, disconnects: 0, stops: 0 });
  const retry = h.micStart();
  h.grant(2);
  await retry;
  assert.match(h.message.textContent, /could not be started/);
  assert.equal(h.mic.state, 'off');
  assert.equal(h.mic.ctx, null);
  assert.equal(h.mic.node, null);
  assert.equal(h.mic.stream, null);
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
});

test('listening cochlea ignores a queued end during a retry and after it succeeds', async () => {
  const h = listener();
  const first = h.micStart();
  const [ended, sibling] = h.grant(2);
  await first;
  const queued = sibling.onended;
  ended.end();
  assert.equal(sibling.onended, null);
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
  const retry = h.micStart();
  queued();
  assert.equal(h.mic.state, 'asking');
  const [live] = h.grant();
  await retry;
  queued();
  assert.equal(h.mic.stream.getTracks()[0], live);
  assert.equal(live.readyState, 'live');
  assert.equal(h.button['aria-pressed'], 'true');
  assert.equal(h.S.spec.kind, 'mic');
  h.micStop();
  assert.deepEqual(h.events, { closes: 2, disconnects: 2, stops: 3 });
});

test('listening cochlea can retry after an interrupted exit and tolerate both exit events', async () => {
  const h = listener();
  const pending = h.micStart();
  h.page.beforeunload();
  h.grant();
  await pending;
  assert.equal(h.mic.state, 'off');
  assert.deepEqual(h.events, { closes: 0, disconnects: 0, stops: 1 });
  const retry = h.micStart();
  h.grant();
  await retry;
  assert.equal(h.mic.state, 'on');
  h.page.beforeunload();
  assert.equal(h.mic.state, 'off');
  assert.equal(h.button['aria-pressed'], 'false');
  assert.equal(h.S.spec.kind, 'tone');
  h.page.pagehide();
  assert.deepEqual(h.events, { closes: 1, disconnects: 1, stops: 2 });
});

test('listening cochlea reports a rejected close without disturbing the next request', async () => {
  const h = listener();
  const first = h.micStart();
  h.grant();
  await first;
  const error = new Error('Synthetic context already closed');
  h.mic.ctx.close = () => Promise.reject(error);
  h.micStop();
  const retry = h.micStart();
  h.grant();
  await retry;
  assert.deepEqual(h.errors, [error]);
  assert.equal(h.mic.state, 'on');
  h.micStop();
  assert.deepEqual(h.events, { closes: 1, disconnects: 2, stops: 2 });
});
