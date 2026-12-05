const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

/* The original tree, redrawn: the model part of the page is run without a browser. */
function loadPage() {
  const html = readFileSync(path.join(__dirname, '..', 'self_evidencing_tree.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const element = () => new Proxy(function () {}, {
    get: (t, k) => k === 'clientWidth' ? 1280 : k === 'clientHeight' ? 800 : k === 'value' ? '0.5' : k === 'hidden' ? true : k === Symbol.toPrimitive ? () => 0 : element(),
    set: () => true, apply: () => element(),
  });
  const context = vm.createContext({
    document: { getElementById: () => element(), createElement: () => element(), addEventListener() {}, body: element(), hidden: true },
    window: { addEventListener() {}, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1 },
    requestAnimationFrame() {}, Math, Map, console,
  });
  vm.runInContext(script, context, { filename: 'self_evidencing_tree.html' });
  return expression => vm.runInContext(expression, context);
}
const all = '() => true';

test('a branch forks when its total reaches the threshold, and not before', () => {
  const run = loadPage();
  run('plant(7)');
  assert.equal(run('nodes.length'), 2);
  run(`nodes[0].C = C_STAR - 0.2; grow(0.001, ${all}, 13)`);
  assert.equal(run('nodes[0].forked'), false);
  run(`nodes[0].C = C_STAR; grow(0.001, ${all}, 13)`);
  assert.equal(run('nodes[0].forked'), true);
  const k = run('nodes[0].kids.length');
  assert.ok(k === 2 || k === 3);
  assert.equal(run('nodes[0].kids.every(c => c.C === 0 && c.gen === 1 && !c.root)'), true);
});

test('the same seed and settings grow the same tree', () => {
  const grow = () => { const run = loadPage(); run(`plant(11); for (let i = 0; i < 400; i++) grow(0.05, ${all}, 8)`); return run('JSON.stringify(nodes.map(n => [n.gen, +n.abs.toFixed(6), +n.len.toFixed(4)]))'); };
  assert.equal(grow(), grow());
});

test('growth stops at the depth that is being attended to', () => {
  const run = loadPage();
  run(`plant(3); for (let i = 0; i < 2000; i++) grow(0.05, ${all}, 6)`);
  assert.equal(run('Math.max(...nodes.map(n => n.gen))'), 6);
  const before = run('nodes.length');
  run('for (let i = 0; i < 200; i++) grow(0.05, () => false, 13)');
  assert.equal(run('nodes.length'), before);
  run(`for (let i = 0; i < 200; i++) grow(0.05, ${all}, 7)`);
  assert.ok(run('nodes.length') > before);
});

test('the light waits at a fork, takes exactly one way, and the others remain', () => {
  const run = loadPage();
  run(`plant(5); P.auto = false; for (let i = 0; i < 600; i++) { grow(0.05, ${all}, 6); stepWalker(0.05, 6); }`);
  assert.equal(run('walker.waiting'), true);
  assert.equal(run('walker.node.i'), 0);
  const kids = run('walker.node.kids.length');
  const total = run('nodes.length');
  assert.equal(run('choose(0, "you")'), true);
  assert.equal(run('walker.node.p.i'), 0);
  assert.equal(run('walker.path.length'), 2);
  assert.equal(run('nodes.length'), total);
  assert.equal(run('ways()'), kids);
  assert.equal(run('bits()'), Math.log2(kids));
  assert.equal(run('choose(0, "you")'), false);
});

test('the counts multiply the branches at each fork passed, and bits are their base-two logarithm', () => {
  const run = loadPage();
  run(`plant(9); P.auto = false; for (let s = 0; s < 4; s++) { for (let i = 0; i < 600; i++) { grow(0.05, ${all}, 8); stepWalker(0.05, 8); } choose(walker.node.kids.length - 1, "you"); }`);
  const ks = JSON.parse(run('JSON.stringify(walker.ks)'));
  assert.equal(ks.length, 4);
  const product = ks.reduce((a, b) => a * b, 1);
  assert.equal(run('ways()'), product);
  assert.ok(Math.abs(run('bits()') - Math.log2(product)) < 1e-12);
});

test('left to itself the tree leans toward the light more often when intention is high', () => {
  const run = loadPage();
  run('plant(2)');
  const up = intention => run(`P.intention = ${intention}; P.openness = 0.5; (() => { let c = 0; const kids = [{ abs: UP }, { abs: UP + 1.2 }]; for (let i = 0; i < 4000; i++) if (lean(kids) === 0) c++; return c / 4000; })()`);
  const low = up(0), high = up(1);
  assert.ok(high > low);
  assert.ok(high > 0.6);
});

test('the page says plainly what it does not compute', () => {
  const html = readFileSync(path.join(__dirname, '..', 'self_evidencing_tree.html'), 'utf8');
  assert.match(html, /Nothing on this page computes a free energy, a belief or a probability/);
  assert.match(html, /It is not botany/);
});
