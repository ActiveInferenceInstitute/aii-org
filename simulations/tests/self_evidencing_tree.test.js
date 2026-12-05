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

/* helpers written inside the page's own context */
const helpers = `
  const under = (n, a) => { for (let p = n; p; p = p.p) if (p === a) return true; return false; };
  const plain = () => { for (let i = 0; i < 1200; i++) grow(0.05, () => true, BASE_GEN); };
  const watch = (a, steps, depth) => { for (let i = 0; i < steps; i++) grow(0.05, n => under(n, a), depth); };
`;

test('with nobody looking closer there is a plain crown, no path, and no forks made by looking', () => {
  const run = loadPage();
  run(helpers + 'plant(5); plain()');
  assert.equal(run('Math.max(...nodes.map(n => n.gen))'), 7);
  assert.equal(run('looked'), 0);
  assert.equal(run('path().length'), 1);
  assert.equal(run('ways()'), 1);
  assert.equal(run('bits()'), 0);
});

test('the path runs to wherever looking has made forks, and nobody chooses it', () => {
  const run = loadPage();
  run(helpers + 'plant(5); plain(); const A = nodes[0].kids[0], B = nodes[0].kids[nodes[0].kids.length - 1]; watch(B, 400, 10)');
  assert.ok(run('looked') > 0);
  assert.equal(run('A.made'), 0);
  assert.equal(run('B.made'), run('looked'));
  assert.equal(run('path()[1] === B'), true);
  assert.ok(run('path().length') > 7);
  assert.equal(run('path().every((n, i, p) => i === 0 || n.p === p[i - 1])'), true);
});

test('the first place attended to holds the path until another clearly overtakes it', () => {
  const run = loadPage();
  run(helpers + 'plant(5); plain(); const A = nodes[0].kids[0], B = nodes[0].kids[nodes[0].kids.length - 1]; const a1 = A.kids[0]; watch(a1, 400, 9)');
  assert.equal(run('path()[1] === A'), true);
  /* the other side draws level, and a little ahead: the line stays where it was */
  run('B.made = A.made + 1');
  assert.equal(run('path()[1] === A'), true);
  /* the other side is looked at far more: now it moves */
  run('B.made = 0; watch(B, 900, 11)');
  assert.ok(run('B.made') > run('A.made * 1.15 + 1'));
  assert.equal(run('path()[1] === B'), true);
});

test('the counts multiply the branches at each fork on the path, and bits are their base-two logarithm', () => {
  const run = loadPage();
  run(helpers + 'plant(9); plain(); watch(nodes[0].kids[0], 400, 10)');
  const ks = JSON.parse(run('JSON.stringify(path().slice(0, -1).map(n => n.k))'));
  assert.ok(ks.length >= 7 && ks.every(k => k === 2 || k === 3));
  const product = ks.reduce((a, b) => a * b, 1);
  assert.equal(run('ways()'), product);
  assert.ok(Math.abs(run('bits()') - Math.log2(product)) < 1e-12);
});

test('it cannot unlook: twigs let go for want of room leave their forks spent', () => {
  const run = loadPage();
  run(helpers + 'plant(5); plain(); const A = nodes[0].kids[0], B = nodes[0].kids[nodes[0].kids.length - 1]; watch(A, 500, 10)');
  const made = run('A.made'), before = run('nodes.length');
  assert.equal(run('prune(() => true)'), 0, 'nothing is let go while there is room');
  run('MAX_NODES = nodes.length');
  const gone = run('prune(n => under(n, A))');
  assert.ok(gone > 0);
  assert.equal(run('nodes.length'), before - gone);
  assert.equal(run('nodes.every((n, i) => n.i === i && (!n.p || nodes[n.p.i] === n.p))'), true);
  assert.equal(run('A.made'), made, 'the record of looking is kept');
  assert.ok(run('spentN') > 0);
  assert.equal(run('nodes.filter(n => n.spent).every(n => n.forked && n.gen >= BASE_GEN)'), true);
  assert.equal(run('nodes.some(n => under(n, B) && n.spent)'), false);
  /* come back and look again: a spent fork with no twigs left does not fork a second time */
  const bare = run('nodes.filter(n => n.spent && !n.kids.length).length');
  assert.ok(bare > 0);
  run('MAX_NODES = 99999; watch(A, 300, 10)');
  assert.equal(run('nodes.filter(n => n.spent && !n.kids.length).length'), bare);
  assert.equal(run('path()[1] === A'), true);
});

test('the page says what kind of picture it is, and quotes its sources word for word', () => {
  const html = readFileSync(path.join(__dirname, '..', 'self_evidencing_tree.html'), 'utf8');
  assert.match(html, /It is a picture of an idea/);
  assert.match(html, /The mathematics of belief and free energy is in the textbook/);
  assert.match(html, /The quotations are his, and the tree is ours/);
  assert.match(html, /If perception corresponds to hypothesis testing \(Gregory, 1980\); then visual searches might be construed as experiments that generate sensory data\./);
  assert.match(html, /Frontiers in Psychology<\/i>, 3, 151/);
});
