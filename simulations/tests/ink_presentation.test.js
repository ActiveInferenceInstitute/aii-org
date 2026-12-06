const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'Ink.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
const firstTab = html.indexOf('<div id="tab1"');
const secondTab = html.indexOf('<div id="tab2"');
const viewport = { width: 900, height: 700 };

function startInk() {
  const elements = new Map();
  const buttons = new Map();
  const frames = [];
  const timeouts = [];
  const windowListeners = new Map();
  let random = 0x12345678;
  let now = 1_000_000;
  let domWrites = 0;
  let inkCanvasCalls = 0;
  let lastInkDraw;
  const math = Object.create(Math);
  math.random = () => {
    random = (Math.imul(1664525, random) + 1013904223) >>> 0;
    return random / 2 ** 32;
  };
  class Clock extends Date {
    static now() { return now; }
  }

  function makeElement(classes, inInkPanel, id = '') {
    const classNames = new Set(classes.split(/\s+/).filter(Boolean));
    const listeners = new Map();
    const content = {};
    // Canvas calls are recorded only on Ink in Water. The other two panels can
    // execute their actual production code without storing their canvas commands.
    const drawing = new Proxy({}, {
      get: (_, name) => (...args) => {
        if (id === 'canvas') {
          inkCanvasCalls++;
          if (name === 'arc') lastInkDraw = args;
        }
        return { addColorStop() {} };
      },
    });
    const element = {
      classList: {
        add(className) {
          classNames.add(className);
          if (inInkPanel) domWrites++;
        },
        remove(className) {
          classNames.delete(className);
          if (inInkPanel) domWrites++;
        },
        contains(className) { return classNames.has(className); },
        toggle(className, force) {
          const enabled = force ?? !classNames.has(className);
          if (enabled) classNames.add(className);
          else classNames.delete(className);
          if (inInkPanel) domWrites++;
          return enabled;
        },
      },
      style: new Proxy({}, {
        set(target, name, value) {
          target[name] = value;
          if (inInkPanel) domWrites++;
          return true;
        },
      }),
      addEventListener(name, callback) { listeners.set(name, callback); },
      click() { listeners.get('click')(); },
      getContext() { return drawing; },
    };
    for (const key of ['textContent', 'innerHTML', 'width', 'height']) {
      Object.defineProperty(element, key, {
        get: () => content[key],
        set: value => {
          content[key] = value;
          if (inInkPanel) domWrites++;
        },
      });
    }
    return element;
  }

  const tabContents = [];
  for (const tag of html.matchAll(/<(?!\/)[^<>]+>/g)) {
    const id = tag[0].match(/\bid="([^"]+)"/)?.[1];
    const tab = tag[0].match(/\bdata-tab="([^"]+)"/)?.[1];
    const classes = tag[0].match(/\bclass="([^"]+)"/)?.[1] ?? '';
    if (!id && !tab) continue;
    const inInkPanel = tag.index > firstTab && tag.index < secondTab;
    const element = makeElement(classes, inInkPanel, id);
    if (id) elements.set(id, element);
    if (tab) {
      element.dataset = { tab };
      buttons.set(tab, element);
    }
    if (classes.split(/\s+/).includes('tab-content')) tabContents.push(element);
  }

  const window = {
    innerWidth: viewport.width,
    innerHeight: viewport.height,
    devicePixelRatio: 2,
    addEventListener(name, callback) { windowListeners.set(name, callback); },
  };
  const context = vm.createContext({
    document: {
      getElementById: id => elements.get(id),
      // The passive ink is painted on an offscreen layer. Its drawing is not counted.
      createElement: () => makeElement('', false),
      querySelectorAll: selector => selector === '.tab-btn' ? [...buttons.values()] : tabContents,
    },
    window,
    Date: Clock,
    Math: math,
    setTimeout: (callback, delay) => timeouts.push({ callback, at: now + delay }),
    requestAnimationFrame: callback => frames.push(callback),
  });

  function read(source) {
    return vm.runInContext(source, context);
  }
  assert.equal(scripts.length, 2);
  for (const [, script] of scripts) read(script);

  return {
    simulate(count) {
      for (let frame = 0; frame < count; frame++) {
        now += 16;
        for (let index = 0; index < timeouts.length; index++) {
          if (timeouts[index].at > now) continue;
          timeouts.splice(index--, 1)[0].callback();
        }
        for (const callback of frames.splice(0)) callback(now);
      }
    },
    click(id) { elements.get(id).click(); },
    select(tab) { buttons.get(tab).click(); },
    resize(width, height) {
      window.innerWidth = width;
      window.innerHeight = height;
      windowListeners.get('resize')();
    },
    world() {
      return read('JSON.stringify({ state, Fish, narrator: [Karl.C, Karl.C_arch, Karl.lastMode, Karl.currentQuoteIndex] })');
    },
    read,
    elements,
    get inkCanvasCalls() { return inkCanvasCalls; },
    get domWrites() { return domWrites; },
    get lastInkDraw() { return lastInkDraw; },
  };
}

test('Ink keeps evolving without drawing while its tab is hidden', () => {
  const hidden = startInk();
  const visible = startInk();

  for (const app of [hidden, visible]) {
    app.click('dropBtn');
    app.click('modeBtn');
    app.simulate(3);
  }
  assert.equal(hidden.world(), visible.world());
  const before = JSON.parse(hidden.world());
  const beforeCanvasCalls = hidden.inkCanvasCalls;
  const beforeDOMWrites = hidden.domWrites;

  // Hide during a pending quote, then cross its display time on the hidden tab.
  hidden.select('tab3');
  for (const app of [hidden, visible]) {
    app.resize(840, 660);
    app.simulate(26);
  }

  const after = JSON.parse(hidden.world());
  assert.equal(after.state.time - before.state.time, 26);
  assert.notEqual(after.state.particles[0].x, before.state.particles[0].x);
  assert.notEqual(after.Fish.swimPhase, before.Fish.swimPhase);
  assert.notEqual(after.state.food[0].pulsePhase, before.state.food[0].pulsePhase);
  assert.notEqual(after.state.waterMolecules[0].x, before.state.waterMolecules[0].x);
  assert.notEqual(after.state.plankton[0].x, before.state.plankton[0].x);
  assert.notEqual(after.state.caustics[0].phase, before.state.caustics[0].phase);
  assert.equal(hidden.world(), visible.world());
  assert.equal(hidden.inkCanvasCalls, beforeCanvasCalls, 'hidden Ink makes zero canvas calls');
  assert.equal(hidden.domWrites, beforeDOMWrites, 'hidden Ink makes zero presentation writes');

  hidden.select('tab1');
  hidden.simulate(1);
  visible.simulate(1);

  assert.equal(hidden.world(), visible.world());
  assert.equal(hidden.elements.get('canvas').width, 1680);
  assert.equal(hidden.elements.get('canvas').height, 1320);
  assert.equal(hidden.elements.get('particleCountActive').textContent, hidden.read('state.particles.length'));
  assert.equal(hidden.elements.get('vfe').textContent, hidden.read('state.variationalFreeEnergy.toFixed(3)'));
  assert.equal(hidden.elements.get('karlQuote').innerHTML, visible.elements.get('karlQuote').innerHTML);
  assert.equal(hidden.elements.get('speechBubble').classList.contains('visible'), true);
  assert.ok(hidden.inkCanvasCalls > beforeCanvasCalls);
  assert.deepEqual(hidden.lastInkDraw.slice(0, 2), JSON.parse(hidden.read(
    'JSON.stringify([state.particles.at(-1).x, state.particles.at(-1).y])',
  )));
});

test('returning after clearing the Ink shows the current empty world', () => {
  const app = startInk();
  app.click('dropBtn');
  app.simulate(36);
  assert.ok(app.elements.get('particleCount').textContent > 0);

  app.click('clearBtn');
  app.select('tab3');
  const beforeCanvasCalls = app.inkCanvasCalls;
  const beforeDOMWrites = app.domWrites;
  const beforeTime = app.read('state.time');
  app.simulate(5);
  assert.equal(app.read('state.time'), beforeTime + 5);
  assert.equal(app.read('state.particles.length'), 0);
  assert.equal(app.inkCanvasCalls, beforeCanvasCalls);
  assert.equal(app.domWrites, beforeDOMWrites);

  app.select('tab1');
  app.simulate(1);
  assert.equal(app.elements.get('particleCount').textContent, 0);
  assert.equal(app.elements.get('passiveState').textContent, 'Awaiting particles...');
});
