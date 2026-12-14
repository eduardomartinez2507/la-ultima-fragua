const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');

const read = name => readFileSync(join(__dirname, '..', name));
const game = read('game.js').toString('utf8');
const start = game.indexOf('// Poses de Aseprite');
const end = game.indexOf('function pixRect(', start);
assert.ok(start >= 0 && end > start, 'Expected the player sprite section');

const faces = ['down', 'left', 'right', 'up'];
const genders = ['male', 'female'];
const paths = ['./assets/player/enano.png', './assets/player/enana.png'];
const urls = [paths[0], paths[1] + '?v=2'];

function setup(failOnCanvasNumber = -1) {
  const pending = [];
  let canvasCreated = 0;
  let repaintCount = 0;
  const makeCanvas = () => {
    const calls = [];
    const g = {
      fillRect: (...args) => calls.push(['rect', g.fillStyle, ...args]),
      drawImage: (...args) => calls.push(['image', ...args]),
      clearRect: (...args) => calls.push(['clear', ...args])
    };
    return { g, calls, getContext: () => g };
  };
  const portraits = Object.fromEntries(genders.map(g => [g, {
    ...makeCanvas(), width: 24, height: 32, hidden: true, dataset: { playerPortrait: g },
    parentElement: { classList: new Set() }
  }]));
  const context = createContext({
    document: {
      createElement: () => ++canvasCreated === failOnCanvasNumber ? { getContext: () => null } : makeCanvas(),
      querySelectorAll: () => Object.values(portraits)
    },
    Image: class Image { constructor() { pending.push(this); } },
    modalType: 'equip',
    renderEquipmentPreview: () => repaintCount++
  });
  const run = code => runInContext(code, context);
  run(game.slice(start, end));
  return {
    pending, portraits, repaintCount: () => repaintCount,
    sprite: (g, face, i) => run("sprites['" + g + '_' + face + '_' + i + "']")
  };
}

test('each valid sheet swaps in eight poses; the other character and the old tool layer are preserved', () => {
  const { pending, portraits, repaintCount, sprite } = setup();
  assert.deepEqual(pending.map(i => i.src), urls);
  const fallbacks = genders.map(g => faces.flatMap(f => [0, 1].map(i => sprite(g, f, i))));
  for (const g of genders) {
    const c = portraits[g];
    assert.equal(c.hidden, false);
    assert.ok(c.parentElement.classList.has('has-sprite'));
    assert.deepEqual(c.calls.at(-1), ['image', sprite(g, 'down', 0), 0, 0]);
  }

  Object.assign(pending[0], { naturalWidth: 48, naturalHeight: 128 });
  pending[0].onload();
  assert.equal(sprite('female', 'down', 0), fallbacks[1][0]);
  for (const row of faces.keys()) for (const i of [0, 1]) {
    const c = sprite('male', faces[row], i);
    assert.notEqual(c, fallbacks[0][row * 2 + i]);
    assert.equal(c.width, 24);
    assert.equal(c.height, 32);
    assert.equal(c.g.imageSmoothingEnabled, false);
    assert.deepEqual(c.calls[0], ['image', pending[0], i * 24, row * 32, 24, 32, 0, 0, 24, 32]);
    const layers = faces[row] === 'up' ? 0 : faces[row] === 'left' ? 3 : 4;
    const previous = fallbacks[0][row * 2 + i].calls;
    assert.deepEqual(c.calls.slice(1), layers ? previous.slice(-layers) : []);
  }
  assert.deepEqual(portraits.male.calls.at(-1), ['image', sprite('male', 'down', 0), 0, 0]);
  assert.equal(repaintCount(), 1);

  Object.assign(pending[1], { naturalWidth: 48, naturalHeight: 128 });
  pending[1].onload();
  assert.notEqual(sprite('female', 'right', 1), fallbacks[1][5]);
  assert.deepEqual(sprite('female', 'right', 1).calls[0], ['image', pending[1], 24, 64, 24, 32, 0, 0, 24, 32]);
  assert.deepEqual(portraits.female.calls.at(-1), ['image', sprite('female', 'down', 0), 0, 0]);
});

test('an absent, malformed or incomplete sheet never removes or partially replaces fallback poses', () => {
  const { pending, sprite, repaintCount } = setup(19);
  const existing = genders.flatMap(g => faces.flatMap(f => [0, 1].map(i => sprite(g, f, i))));
  Object.assign(pending[0], { naturalWidth: 48, naturalHeight: 96 });
  pending[0].onload();
  Object.assign(pending[1], { naturalWidth: 48, naturalHeight: 128 });
  pending[1].onload(); // The third canvas returns no 2D context.
  const later = genders.flatMap(g => faces.flatMap(f => [0, 1].map(i => sprite(g, f, i))));
  assert.equal(later.length, 16);
  for (const i of existing.keys()) assert.equal(later[i], existing[i]);
  assert.equal(repaintCount(), 0);
});

test('both 48 × 128 PNGs and versioned scripts are included offline', () => {
  const html = read('index.html').toString('utf8');
  const sw = read('sw.js').toString('utf8');
  const entries = runInContext(sw + '\nASSETS;', createContext({ self: { addEventListener() {} } }));
  for (const [i, p] of paths.entries()) {
    const png = read(p);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', p);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [48, 128], p);
    assert.ok(entries.includes(urls[i]), urls[i]);
  }
  for (const pattern of [/src="(\.\/game\.js\?v=[^"]+)"/, /href="(\.\/style\.css\?v=[^"]+)"/]) {
    const url = html.match(pattern)?.[1];
    assert.ok(url && entries.includes(url), 'Versioned asset missing from precache');
  }
  for (const g of genders) {
    assert.ok(html.includes('data-player-portrait="' + g + '" hidden'));
  }
  assert.match(html, /data-character="male" aria-pressed="true"/);
  assert.match(html, /data-character="female" aria-pressed="false"/);
});
