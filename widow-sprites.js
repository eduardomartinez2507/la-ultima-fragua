/* Viuda de Carbón V2: animaciones visuales, sin alterar combates o partidas. */
(()=>{'use strict';
const path='./assets/bosses/';
const data={idle:{frames:6,cols:3,durations:[120,120,120,120,120,120],loop:true},mordida:{frames:7,cols:4,durations:[110,130,150,180,100,90,70]},telarana:{frames:8,cols:4,durations:[105,120,125,170,110,80,65,55]}};
const imgs={};
for(const [kind,cfg] of Object.entries(data)){const img=new Image();img.src=path+'viuda_'+kind+'_spritesheet.png';imgs[kind]=img;cfg.total=cfg.durations.reduce((a,b)=>a+b,0);}
function ready(k){return !!(imgs[k]?.complete&&imgs[k].naturalWidth);}
function index(k,elapsed){const d=data[k];if(!d)return 0;const t=d.loop?Math.max(0,elapsed)%d.total:Math.min(Math.max(0,elapsed),d.total-1);let sum=0;for(let i=0;i<d.frames;i++){sum+=d.durations[i];if(t<sum)return i;}return d.frames-1;}
function draw(g,{kind='idle',elapsedMs=0,centerX,baselineY,width=420,height=340,hit=false}={}){if(!ready(kind))return false;const cfg=data[kind],img=imgs[kind],frame=index(kind,elapsedMs);const cw=img.naturalWidth/cfg.cols,ch=img.naturalHeight/Math.ceil(cfg.frames/cfg.cols);const x=Math.round(centerX-width/2),y=Math.round(baselineY-height*.74);g.save();g.imageSmoothingEnabled=false;g.drawImage(img,(frame%cfg.cols)*cw,Math.floor(frame/cfg.cols)*ch,cw,ch,x,y,width,height);if(hit){g.fillStyle='rgba(255,102,102,.20)';g.fillRect(x,y,width,height);}g.restore();return true;}
window.FraguaWidowV2={draw,status:()=>Object.fromEntries(Object.keys(data).map(k=>[k,{loaded:ready(k),frames:data[k].frames,src:imgs[k].src}])),frameAt:index};
})();