const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');

const read = name => readFileSync(join(__dirname, '..', name));
const game = read('game.js').toString('utf8');
const torchIcon = './assets/items/antorcha-v2.png';
const fireIcon = './assets/items/hoguera-v2.png';
const torchAtlas = './assets/props/antorcha-v2.png';
const fireAtlas = './assets/props/hoguera-v2.png';

function section(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + 1);
  assert.ok(first >= 0 && last > first, 'Missing source section: ' + start);
  return source.slice(first, last);
}

function world() {
  const calls = [], images = [];
  const ctx = {
    imageSmoothingEnabled: true,
    save() { calls.push(['save']); },
    restore() { calls.push(['restore']); this.imageSmoothingEnabled = true; },
    drawImage(...args) { calls.push(['image', this.imageSmoothingEnabled, ...args]); }
  };
  const context = createContext({
    Image: class { constructor() { images.push(this); } },
    ctx,
    worldToScreen: (x, y) => ({ x, y }),
    isWallStructure: () => false,
    pixRect: (...args) => calls.push(['legacy', ...args]),
    blink: 0
  });
  const run = code => runInContext(code, context);
  run(section(game, '// Atlas decorativos.', 'function drawPlayer('));
  return {
    calls, images, ctx,
    draw(kind, seconds) {
      calls.splice(0);
      run('blink=' + seconds + ';drawProp({kind:' + JSON.stringify(kind) + ',x:120,y:90},100)');
      return calls.slice();
    }
  };
}

test('the shared item renderer uses the two new icons without relabeling the items or moving the equipped lamp', () => {
  const vm = createContext({ ITEMS: { antorcha: {}, hoguera: {}, lampara: {} } });
  runInContext(section(game, 'const FIRE_ITEM_ART=', 'function selectedDescription('), vm);
  for (const [id, expected] of [
    ['antorcha', torchIcon], ['hoguera', fireIcon], ['lampara', './assets/items/lampara.png']
  ]) {
    const markup = runInContext('itemArt("' + id + '", "action-art")', vm);
    assert.ok(markup.includes('src="' + expected + '"'));
    assert.ok(markup.includes('aria-hidden="true"'));
  }
  assert.equal(runInContext('itemArt("unknown")', vm), '');
});

test('the placed torch plays all seven original 100 ms frames, stable stem anchor and nearest neighbor', () => {
  const w = world();
  assert.equal(w.images[0].src, torchAtlas);
  Object.assign(w.images[0], { complete: true, naturalWidth: 224, naturalHeight: 32 });
  for (let i = 0; i < 7; i++) {
    const calls = w.draw('torch', i * .1 + .05);
    assert.deepEqual(calls, [
      ['save'],
      ['image', false, w.images[0], i * 32, 0, 32, 32, 82, 54, 77, 77],
      ['restore']
    ]);
  }
  assert.deepEqual(w.draw('torch', .75), w.draw('torch', .05));
  assert.equal(w.ctx.imageSmoothingEnabled, true);
});

test('the natural and placed campfires share the animated sprite without changing world lighting', () => {
  const w = world();
  Object.assign(w.images[1], { complete: true, naturalWidth: 192, naturalHeight: 48 });
  assert.equal(w.images[1].src, fireAtlas);
  const calls = w.draw('fire', .25);
  assert.deepEqual(calls, w.draw('campfire', .25));
  assert.deepEqual(calls[1], ['image', false, w.images[1], 96, 0, 48, 48, 77, 34, 87, 87]);
  assert.deepEqual(w.draw('fire', .45), w.draw('fire', .05));
  const vm = createContext({});
  runInContext(section(game, 'function lightSpec(', '// Alpha 3:'), vm);
  for (const [kind, radius, power] of [['torch',6.2,1],['fire',8.2,1.12],['campfire',8.2,1.12]]) {
    const result = runInContext('lightSpec("' + kind + '")', vm);
    assert.equal(result.radius, radius);
    assert.equal(result.power, power);
    assert.equal(result.tint, 'warm');
  }
});

test('missing or malformed atlases still draw the original fallback', () => {
  const w = world();
  for (const kind of ['torch','fire','campfire']) assert.equal(w.draw(kind, .25)[0][0], 'legacy');
  Object.assign(w.images[0], { complete: true, naturalWidth: 223, naturalHeight: 32 });
  Object.assign(w.images[1], { complete: true, naturalWidth: 192, naturalHeight: 47 });
  for (const kind of ['torch','fire','campfire']) assert.equal(w.draw(kind, .25)[0][0], 'legacy');
});

test('all four PNGs and the versioned game entry are precached', () => {
  const html = read('index.html').toString('utf8');
  const sw = read('sw.js').toString('utf8');
  const entries = runInContext(sw + '\nASSETS;', createContext({ self: { addEventListener() {} } }));
  for (const [path, widths, height] of [
    [torchIcon, [64], 64], [fireIcon, [64], 64], [torchAtlas, [224], 32], [fireAtlas, [192], 48]
  ]) {
    const png = read(path);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
    assert.ok(widths.includes(png.readUInt32BE(16)), path);
    assert.equal(png.readUInt32BE(20), height, path);
    assert.ok(entries.includes(path), path);
  }
  const main = html.match(/src="(\.\/game\.js\?v=[^"]+)"/)?.[1];
  assert.ok(main && entries.includes(main));
});
