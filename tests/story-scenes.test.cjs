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

test('the three prologue slides and the second post-battle slide use their dedicated PNGs', () => {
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
  assert.deepEqual(slide('prologue', 0), ['./assets/story/prologo-ultimo-llamado.png', 'EL ÚLTIMO LLAMADO', '1 / 3']);
  assert.equal(elements.get('story-text').textContent, 'Durante siglos, el fuego de Khaz’dûn dio luz a los clanes que vivían bajo la montaña.');
  assert.deepEqual(slide('prologue', 1), ['./assets/story/prologo-forjas-en-silencio.png', 'LA NOCHE EN QUE CALLARON LAS FORJAS', '2 / 3']);
  assert.equal(elements.get('story-text').textContent, 'Una noche, las máquinas se detuvieron. Las galerías quedaron vacías y los guardianes olvidaron sus juramentos.');
  assert.deepEqual(slide('prologue', 2), ['./assets/story/prologo-nombre-en-la-oscuridad.png', 'UN NOMBRE EN LA OSCURIDAD', '3 / 3']);
  assert.equal(elements.get('story-text').textContent, 'Eres el último heredero de un clan olvidado. Regresas para encontrar la Última Fragua y descubrir qué apagó su fuego.');
  assert.deepEqual(slide('widow', 1), ['./assets/story/widowclose.png', 'VIUDA DE CARBÓN', '2 / 2']);
  const png = read('assets/story/seda-secreta.png');
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1672, 941]);
  for (const path of ['./assets/story/prologo-ultimo-llamado.png', './assets/story/prologo-forjas-en-silencio.png', './assets/story/prologo-nombre-en-la-oscuridad.png']) {
    const image = read(path);
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
    const [width, height] = [image.readUInt32BE(16), image.readUInt32BE(20)];
    assert.ok(width >= 960 && height >= 540 && Math.abs(width / height - 16 / 9) < 0.005, `${path} must be a landscape 16:9 illustration`);
  }
});

test('the versioned game script and the story images remain available offline', () => {
  const html = read('index.html').toString('utf8');
  const script = html.match(/src="(\.\/game\.js\?v=[^"]+)"/)?.[1];
  assert.ok(script, 'Missing versioned game script');
  const entries = runInContext(read('sw.js').toString('utf8') + '\nASSETS;', createContext({
    self: { addEventListener() {} }
  }));
  for (const path of [script, './assets/story/seda-secreta.png', './assets/story/ruin.png',
    './assets/story/prologo-ultimo-llamado.png', './assets/story/prologo-forjas-en-silencio.png',
    './assets/story/prologo-nombre-en-la-oscuridad.png']) {
    assert.ok(entries.includes(path), `${path} missing in precache`);
  }
});
