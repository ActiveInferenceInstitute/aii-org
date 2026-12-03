const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'school6.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'Missing the original simulation script');

function scene() {
  const elements = new Map([['c', { getContext: () => ({}) }]]);
  const sandbox = vm.createContext({
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, {});
        return elements.get(id);
      },
    },
    devicePixelRatio: 1,
    innerWidth: 800,
    innerHeight: 600,
    requestAnimationFrame() {},
  });
  vm.runInContext(`${script}
    function placeSchool(gap) {
      for (const fish of fishes) {
        fish.x = 180 + (fish.id < 30 ? 0 : gap) + fish.id % 5;
        fish.y = 200 + fish.id % 6;
      }
      rebuildHash();
      for (const fish of fishes) insertHash(fish);
      detectGroups();
      updStateLabel();
    }`, sandbox);
  return {
    run: statement => vm.runInContext(statement, sandbox),
    label: () => elements.get('nst').textContent,
  };
}

test('two schools join into one, starting early or late without a predator', () => {
  for (const now of [2, 12]) {
    const model = scene();
    model.run(`t = ${now}; placeSchool(240);`);
    assert.match(model.label(), /^two schools · two blankets · 2 groups/);
    model.run('placeSchool(60);');
    assert.equal(model.run('getState()'), 'merging');
    assert.match(model.label(), /^blankets merging · 1 group/);
    model.run('placeSchool(60);');
    assert.match(model.label(), /^one school · one blanket · 1 group/);
  }
});

test('the predator label takes precedence over simultaneous merging', () => {
  const model = scene();
  model.run(`t = 12; placeSchool(240);
    toggleMode(); c.onmousemove({ clientX: 230, clientY: 200 }); c.onmousedown();
    placeSchool(60);`);
  assert.equal(model.run('prevGroupCount'), 2);
  assert.equal(model.run('groupCount'), 1);
  assert.equal(model.run('getState()'), 'threat');
  assert.match(model.label(), /^predator — flight response · 1 group/);
  model.run('c.onmouseup(); updStateLabel();');
  assert.match(model.label(), /^school reforming · 1 group/);
});
