const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');

const root = join(__dirname, '..');
const catalog = readFileSync(join(root, 'encounters.js'), 'utf8');
const game = readFileSync(join(root, 'game.js'), 'utf8');

// Execute the real QA panel and action code without booting the canvas or IndexedDB.
const start = game.indexOf('const ruinsQA=');
const end = game.indexOf('function explorationSites(', start);
assert.ok(start >= 0 && end > start, 'Cannot locate the QA panel in game.js');

const pendingMinibosses = [
  'Centinela Desgastado',
  'Acechador de Esporas',
  'Caballero Sin Juramento',
  'Vigía de Cuarzo',
  'Devorador de Escoria',
  'Heraldo del Silencio',
  'Último Custodio'
];

function init(group) {
  const player = { dirX: 0, dirY: 0 };
  const arrivals = [];
  const context = createContext({
    location: { protocol: 'https:', hostname: 'desarrollo.fragua-test.pages.dev', search: '?qa=ruinas' },
    URLSearchParams,
    player,
    modalType: 'qa',
    drawing: null,
    blueprint: new Map(),
    dungeonProps: () => [
      { id: 'boss_widow', kind: 'dungeonboss', x: 155.5, y: -0.5 },
      { id: 'dungeon_entrance', kind: 'dungeonentrance', x: 24.5, y: 0.5 }
    ],
    canMove: () => true,
    structureAt: () => null,
    propsFor: () => [],
    inWorld: () => true,
    dungeonLocal: (x, y) => ({ x, y }),
    dungeonRoom: () => ({ id: 'nido' }),
    webAt: () => null,
    enemies: new Map(),
    exportGame: () => {},
    closeModal: () => {},
    showModal: () => {},
    changeLevel: (move, options) => arrivals.push(JSON.parse(JSON.stringify({ move, options })))
  });
  const run = code => runInContext(code, context);
  run(catalog);
  run(game.slice(start, end));
  run(`qaDestinationGroup = ${JSON.stringify(group)}`);
  return { run, arrivals, panel: () => run('qaPanel()') };
}

test('minibosses show the seven pending names as text and only one travel control', () => {
  const html = init('miniboss').panel();
  for (const name of pendingMinibosses) {
    assert.ok(html.includes(`${name} · Pendiente</li>`), `${name} missing from the QA panel`);
  }
  assert.equal((html.match(/· Pendiente<\/li>/g) || []).length, 7);
  assert.equal((html.match(/data-qa-act="travel"/g) || []).length, 1);
  assert.match(html, /data-qa-act="travel" disabled>IR A LA CÁMARA/);
  assert.match(html, /Cámara de la Viuda de Carbón/);
});

test('Widow travel remains locked until backup confirmation and does not initialize the dungeon', () => {
  const { run, arrivals, panel } = init('miniboss');
  run("handleQA('travel'); handleQA('backup'); handleQA('travel')");
  assert.equal(arrivals.length, 0);
  assert.match(panel(), /data-qa-act="travel" disabled>/);
  run('qaBackupConfirmed = true');
  assert.match(panel(), /data-qa-act="travel" >IR A LA CÁMARA/);
  run("handleQA('travel')");
  assert.deepEqual(arrivals, [{
    move: { to: 1, spawn: { x: 155.5, y: 0.5 } },
    options: { initializeDungeon: false }
  }]);
});

test('boss catalog and dungeon entrance retain their separate controls', () => {
  const bosses = init('boss');
  assert.match(bosses.panel(), /Guardián del Umbral · Pendiente/);
  assert.doesNotMatch(bosses.panel(), /data-qa-act="travel"/);
  bosses.run("qaBackupPlayer = player; qaBackupConfirmed = true; handleQA('travel')");
  assert.equal(bosses.arrivals.length, 0);
  const entrance = init('entrances').panel();
  assert.match(entrance, /data-qa-act="travel" disabled>IR A LA ENTRADA/);
  assert.doesNotMatch(entrance, /Centinela Desgastado/);
});
