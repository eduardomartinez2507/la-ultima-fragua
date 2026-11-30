/* Viuda de Carbón V2. Las secuencias son solo visuales. */
(()=>{'use strict';
const CELL=256;
const SIZE=328;
const GROUND=224;
const SILK_RELEASE=550;
const IMPACT=650;
const data={
 idle:{frames:6,cols:3,durations:[120,120,120,120,120,120],loop:true},
 mordida:{frames:7,cols:4,durations:[125,140,155,230,65,60,55]},
 telarana:{frames:8,cols:4,durations:[120,135,145,150,100,65,60,55]}
};
const images={};
for(const [kind,cfg] of Object.entries(data)){
 const img=new Image();
 img.src='./assets/bosses/viuda_'+kind+'_spritesheet.png';
 images[kind]=img;
 cfg.total=cfg.durations.reduce((sum,ms)=>sum+ms,0);
}
function ready(kind){
 const img=images[kind],cfg=data[kind];
 return !!(img?.complete&&img.naturalWidth===CELL*cfg.cols&&img.naturalHeight===CELL*Math.ceil(cfg.frames/cfg.cols));
}
function frameAt(kind,elapsed){
 const cfg=data[kind];
 if(!cfg)return 0;
 const time=Math.max(0,elapsed);
 let remaining=cfg.loop?time%cfg.total:Math.min(time,cfg.total-1);
 for(let frame=0;frame<cfg.frames;frame++){
  remaining-=cfg.durations[frame];
  if(remaining<0)return frame;
 }
 return cfg.frames-1;
}
function draw(g,{kind='idle',elapsedMs=0,centerX,baselineY}={}){
 if(!ready(kind))return false;
 const frame=frameAt(kind,elapsedMs),{cols}=data[kind];
 const x=Math.round(centerX-SIZE/2),y=Math.round(baselineY-SIZE*GROUND/CELL);
 g.save();g.imageSmoothingEnabled=false;
 g.drawImage(images[kind],(frame%cols)*CELL,Math.floor(frame/cols)*CELL,CELL,CELL,x,y,SIZE,SIZE);
 g.restore();return true;
}
function drawSilk(g,{elapsedMs,centerX,baselineY,targetX,targetY}){
 if(elapsedMs<SILK_RELEASE||elapsedMs>=IMPACT+65)return;
 const progress=Math.min(1,(elapsedMs-SILK_RELEASE)/(IMPACT-SILK_RELEASE));
 const mouthX=centerX-SIZE*.16,mouthY=baselineY-SIZE*.32;
 const x=mouthX+(targetX-mouthX)*progress,y=mouthY+(targetY-mouthY)*progress;
 const spread=4+progress*13;
 g.save();g.strokeStyle='#eee4f3';g.lineWidth=3;
 for(const offset of [-spread,0,spread]){
  g.beginPath();g.moveTo(x+26,y-offset*.4);g.lineTo(x,y+offset);g.stroke();
 }
 g.restore();
}
window.FraguaWidowV2={
 draw,drawSilk,frameAt,
 status:()=>Object.fromEntries(Object.keys(data).map(kind=>[kind,{loaded:ready(kind),frames:data[kind].frames,src:images[kind].src}]))
};
})();
