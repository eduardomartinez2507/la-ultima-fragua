const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');
const game = readFileSync(join(__dirname, '..', 'game.js'), 'utf8');

function extract(start, end) {
  const a = game.indexOf(start);
  const b = game.indexOf(end, a + 1);
  assert.ok(a >= 0 && b > a, start);
  return game.slice(a, b);
}

test('map lamps give weak warm light, are cached, and do not shine through walls', () => {
  const lamps = /lamp:\[\[([^\n]+)\]\]/.exec(game);
  assert.ok(lamps);
  const coords = JSON.parse('[[' + lamps[1] + ']]');
  assert.deepEqual(coords, [[128, 0], [143, -4], [164, 5]]);
  const vm = createContext({
    coords,
    T: { FLOOR: 0 },
    inWorld: () => true,
    distance: (x, y, a, b) => Math.hypot(x - a, y - b),
    isSolidStructure: Boolean,
    structureAt: () => null
  });
  runInContext(extract('function lightSpec(', '// Alpha 3:'), vm);
  runInContext(extract('function rayClear(', 'function reveal('), vm);
  runInContext(extract('function dungeonDecoration(', '\n'), vm);
  runInContext(`
    let lightDirty=true,lightLayer=-1,layer=1,staticLights,staticLightTints,lightSources,lookups=0,tiles=0;
    const player={x:0,y:0},structures=new Map();
    const markFog=()=>{ throw Error('Distant light may not record exploration'); };
    const propsFor=l=>{lookups++;return l===1?coords.map(([x,y])=>dungeonDecoration('lamp',x,y)):[];};
    const tileAt=(x,y)=>{tiles++;return Math.floor(x)===144&&y<1?1:0;};
  `, vm);
  const result = code => JSON.parse(runInContext('JSON.stringify(' + code + ')', vm));
  runInContext('refreshStaticLighting()', vm);
  assert.equal(result('staticLights.get("143,-4")'), .68);
  assert.equal(result('staticLightTints.get("143,-4")'), 'warm');
  assert.ok(result('staticLights.get("141,-4")') > .39);
  assert.equal(result('staticLights.get("145,-4")||0'), 0);
  assert.equal(result('lightSources.length'), 3);
  assert.equal(result('lightSpec("dungeoncheckpoint")'), null);
  assert.deepEqual(result('lightSpec("torch")'), { radius: 6.2, power: 1, tint: 'warm' });
  assert.ok(result('tiles') < 5000, 'refresh work remains bounded');
  runInContext('refreshStaticLighting()', vm);
  assert.equal(result('lookups'), 1);
  runInContext('layer=2;refreshStaticLighting()', vm);
  assert.equal(result('lightSources.length'), 0);
});

test('fixed and placed torches draw the same original seven frames with the same size and anchor', () => {
  const images = [], draws = [];
  let smooth = true;
  const ctx = {
    get imageSmoothingEnabled(){ return smooth; },
    set imageSmoothingEnabled(value){ smooth = value; },
    save() { draws.push(['save']); },
    restore() { draws.push(['restore']); smooth = true; },
    drawImage: (...args) => draws.push(['image', smooth, ...args])
  };
  const vm = createContext({
    ctx,
    blink: 0,
    Image: class { constructor() { images.push(this); } },
    worldToScreen: (x, y) => ({ x, y }),
    isWallStructure: () => false,
    pixRect: (...args) => draws.push(['fallback', ...args])
  });
  runInContext(extract('// Atlas decorativos.', 'function drawPlayer('), vm);
  const map = '{kind:"lamp",decorative:true,x:143.5,y:-3.5}';
  const placed = '{kind:"torch",x:143.5,y:-3.5}';
  const render = (model, frame, size) => {
    draws.length = 0;
    runInContext(`blink=${frame / 10 + .05}; drawProp(${model},${size});`, vm);
    return draws.slice();
  };
  assert.equal(images[0].src, './assets/props/antorcha-v2.png');
  Object.assign(images[0], { complete: true, naturalWidth: 224, naturalHeight: 32 });
  for (const size of [32, 43.5, 64, 100]) {
    for (let frame=0; frame<7; frame++) {
      const fixed=render(map, frame, size);
      assert.deepEqual(fixed, render(placed, frame, size));
      assert.deepEqual(fixed[1].slice(0,7), ['image', false, images[0], frame*32, 0, 32, 32]);
      assert.equal(fixed[1][9], fixed[1][10]);
    }
  }
  for (const state of [
    { complete: false, naturalWidth: 224 },
    { complete: true, naturalWidth: 225 }
  ]) {
    Object.assign(images[0], state);
    const fallback=render(map, 3, 43.5);
    assert.equal(fallback.length, 3);
    assert.ok(fallback.every(call => call[0] === 'fallback'));
    assert.deepEqual(fallback, render(placed, 3, 43.5));
  }
});

test('cuttable web and decorative silk have distinct silhouettes confined to their tile', () => {
  const paths = [];
  const method = name => (...args) => paths.push([name, ...args]);
  const ctx = Object.fromEntries(['save','restore','beginPath','moveTo','lineTo','quadraticCurveTo','stroke'].map(n => [n, method(n)]));
  const vm = createContext({ ctx, hashInt: () => .38, worldToScreen: (x,y) => ({x,y}) });
  runInContext(extract('function drawSilkMesh(', 'function drawCreature('), vm);
  runInContext('drawWeb(Object.freeze({x:0,y:0,hp:2,layer:1,owner:"dungeon"}),48)', vm);
  const active = paths.splice(0);
  runInContext('drawSilkMesh(0,0,48,false,1)', vm);
  assert.equal(active.filter(c => c[0] === 'quadraticCurveTo').length, 24);
  assert.equal(paths.filter(c => c[0] === 'quadraticCurveTo').length, 12);
  for (const records of [active, paths]) {
    assert.equal(records.at(0)[0], 'save');
    assert.equal(records.at(-1)[0], 'restore');
    for (const [method, ...coords] of records) {
      assert.ok(coords.every(n => n >= 0 && n <= 48), method);
    }
  }
});

test('background silk is sparse, curved and local to Seda and Nido', () => {
  const operations = [];
  const record = label => (...v) => operations.push([label, ...v]);
  const ctx = Object.fromEntries(['fillRect','beginPath','moveTo','lineTo','quadraticCurveTo','stroke'].map(n=>[n,record(n)]));
  const vm = createContext({
    ctx, layer:1, LEVELS: [{}, { floor:'#000' }],
    inDungeon: () => true, dungeonLocal: (x,y) => ({x,y}), distance: () => 20
  });
  runInContext('let id="nido", q=.5; const hashInt=()=>q,dungeonRoom=()=>({id});', vm);
  runInContext(extract('function drawGround(', 'function drawWall('), vm);
  for (const [room, q, expected] of [['seda',.5,0],['nido',.72,0],['seda',.8,1],['nido',.95,2],['despacho',.95,0]]) {
    operations.splice(0);
    runInContext('id='+JSON.stringify(room)+';q='+q+';drawGround(1,0,0,0,48);', vm);
    assert.equal(operations.filter(o=>o[0]==='quadraticCurveTo').length, expected);
    assert.ok(!operations.some(o=>o[0]==='lineTo'));
    if (room==='nido' && q>.91) assert.ok(operations.some(o=>o[0]==='fillRect' && o[1]===48*.4 && o[2]===48*.34));
  }
});

test('Seda and Nido silk follows shifted and reflected layouts without moving other décor', () => {
  const strokes=[], specks=[];
  const ctx={
    fillRect(...args) { if(this.fillStyle==='#6c5273') specks.push(args); },
    beginPath(){}, moveTo(){}, stroke(){},
    quadraticCurveTo(...args){ strokes.push([this.strokeStyle,...args]); }
  };
  const vm=createContext({ctx,layer:1,LEVELS:[{}, {floor:'#000'}],distance:()=>20});
  runInContext(`
    const seed=57813;
    let worldLayoutVersion=0,anchor={x:97,y:-94,sign:1};
    const worldLayout=()=>({dungeon:anchor});
  `,vm);
  runInContext(extract('const hashInt=', '\n'),vm);
  runInContext(extract('function dungeonPoint(', 'function downPoint('),vm);
  runInContext(extract('const DUNGEON_ROOMS=', 'function dungeonSealsReady('),vm);
  runInContext(extract('function inDungeon(', '\n'),vm);
  runInContext(extract('function drawGround(', 'function drawWall('),vm);
  const render=(localX,localY)=>{
    strokes.length=specks.length=0;
    runInContext(`{
      const p=dungeonPoint(${localX},${localY});
      drawGround(p.x,p.y,0,0,48);
    }`,vm);
    return JSON.stringify([strokes,specks]);
  };
  for(const [minX,maxX,minY,maxY] of [[85,101,-14,-1],[141,165,-13,13],[63,78,2,14]]){
    let occupied=0;
    for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){
      runInContext('worldLayoutVersion=0',vm);
      const old=render(x,y);
      if(old!=='[[],[]]')occupied++;
      runInContext('worldLayoutVersion=1;anchor={x:97,y:-94,sign:1}',vm);
      assert.equal(render(x,y),old,`translated silk ${x},${y}`);
      runInContext('anchor={x:97,y:-94,sign:-1}',vm);
      assert.equal(render(x,y),old,`reflected silk ${x},${y}`);
    }
    if(minX===63)assert.equal(occupied,0);
    else assert.ok(occupied>(maxX-minX+1)*(maxY-minY+1)*.20);
  }
});
