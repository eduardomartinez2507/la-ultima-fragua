const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');

const read = path => readFileSync(join(__dirname, '..', path));
const game = read('game.js').toString('utf8');
const start = game.indexOf('function sceneSteps(');
const end = game.indexOf('function finishStory39(', start);
assert.ok(start >= 0 && end > start, 'Missing story scene functions');

test('the second post-battle slide uses its own PNG and preserves the other scene routes', () => {
  const elements = new Map();
  const context = createContext({
    $: id => {
      if (!elements.has(id)) elements.set(id, { classList: { toggle() {} } });
      return elements.get(id);
    }
  });
  const run = code => runInContext(code, context);
  run(game.slice(start, end));
  function slide(type, index) {
    run(`storyScene = { type: '${type}', index: ${index}, steps: sceneSteps('${type}') }; displayStory39();`);
    return [elements.get('story-image').src, elements.get('story-title').textContent, elements.get('story-count').textContent];
  }
  assert.deepEqual(slide('post', 1), ['./assets/story/seda-secreta.png', 'LO QUE GUARDABA LA SEDA', '2 / 2']);
  assert.deepEqual(slide('post', 0), ['./assets/story/widow.png', 'EL SILENCIO DESPUÉS DEL NIDO', '1 / 2']);
  assert.deepEqual(slide('prologue', 1), ['./assets/story/ruin.png', 'LA NOCHE EN QUE CALLARON LAS FORJAS', '2 / 3']);
  assert.deepEqual(slide('widow', 1), ['./assets/story/widowclose.png', 'VIUDA DE CARBÓN', '2 / 2']);
  const png = read('assets/story/seda-secreta.png');
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1672, 941]);
});

test('the versioned game script and the story images remain available offline', () => {
  const html = read('index.html').toString('utf8');
  const script = html.match(/src="(\.\/game\.js\?v=[^"]+)"/)?.[1];
  assert.ok(script, 'Missing versioned game script');
  const entries = runInContext(read('sw.js').toString('utf8') + '\nASSETS;', createContext({
    self: { addEventListener() {} }
  }));
  for (const path of [script, './assets/story/seda-secreta.png', './assets/story/ruin.png']) {
    assert.ok(entries.includes(path), `${path} missing in precache`);
  }
});
