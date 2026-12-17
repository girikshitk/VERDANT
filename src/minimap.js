// North-up local cartography. Independent of the WebGL render targets.
const Minimap=(()=>{
 const TILE=64,STEP=4,N=TILE/STEP,SPAN=256,MAX_TILES=36;
 const tileKey=(x,z)=>x+','+z;
 function layout(x,z){
  const minX=Math.floor((x-SPAN/2)/TILE),maxX=Math.floor((x+SPAN/2)/TILE),minZ=Math.floor((z-SPAN/2)/TILE),maxZ=Math.floor((z+SPAN/2)/TILE);
  let out=[];for(let tz=minZ;tz<=maxZ;tz++)for(let tx=minX;tx<=maxX;tx++)out.push({tx,tz,key:tileKey(tx,tz),distance:(tx+.5-x/TILE)**2+(tz+.5-z/TILE)**2});
  return out.sort((a,b)=>a.distance-b.distance);
 }
 function shade(W,x,z){
  const f=W.fields(x,z),b=W.biome(f,x,z),hex=W.biomes[b][1],rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  let depth=f.water-f.h;
  if(depth>.06){let t=W.S(0,24,depth);return [Math.round(W.mix(93,31,t)),Math.round(W.mix(158,84,t)),Math.round(W.mix(164,117,t)),255];}
  // Low-contrast elevation bands, with a narrow shore edge.
  let light=.86+.18*W.S(-15,190,f.h)+.07*Math.sin(f.h*.10);
  if(Math.abs(f.h/20-Math.round(f.h/20))<.055)light*=.88;
  if(depth>-.8)light+=.11;
  return [...rgb.map(v=>Math.round(W.clamp(v*light,0,255))),255];
 }
 function create(canvas,arrow,W,doc=document,clock=()=>performance.now()){
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)return {update(){},stats:()=>({available:false})};
  const tiles=new Map();let currentSeed=null,lastPaint=-Infinity,lastX=Infinity,lastZ=Infinity,dirty=true,wanted=[],layoutKey='',samples=0;
  const side=canvas.width;
  function init(t){const c=doc.createElement('canvas');c.width=c.height=N;const context=c.getContext('2d',{alpha:false});return {...t,c,context,image:context.createImageData(N,N),next:0,ready:false};}
  function update(x,z,yaw,seed){
   if(![x,z,yaw].every(Number.isFinite))return;
   arrow.style.transform='translate(-50%,-50%) rotate('+(-yaw*180/Math.PI)+'deg)';
   if(seed!==currentSeed){tiles.clear();currentSeed=seed;layoutKey='';lastPaint=-Infinity;dirty=true;samples=0;}
   let k=[Math.floor((x-SPAN/2)/TILE),Math.floor((x+SPAN/2)/TILE),Math.floor((z-SPAN/2)/TILE),Math.floor((z+SPAN/2)/TILE)].join(',');
   if(k!==layoutKey){
    layoutKey=k;wanted=layout(x,z);let keys=new Set(wanted.map(t=>t.key));
    for(let key of tiles.keys())if(!keys.has(key))tiles.delete(key);
    for(let t of wanted)if(!tiles.has(t.key))tiles.set(t.key,init(t));
    dirty=true;
   }
   const start=clock();let budget=48;
   // Incremental sampling: no extra worker, bounded cache and short frame budget.
   for(const w of wanted){let t=tiles.get(w.key);while(!t.ready&&budget>0&&clock()-start<1.35){
     let i=t.next++,ix=i%N,iz=Math.floor(i/N),color=shade(W,t.tx*TILE+(ix+.5)*STEP,t.tz*TILE+(iz+.5)*STEP);
     t.image.data.set(color,i*4);samples++;budget--;
     if(t.next===N*N){t.context.putImageData(t.image,0,0);t.image=null;t.ready=true;dirty=true;}
    }if(budget<=0||clock()-start>=1.35)break;
   }
   const now=clock();
   if(now-lastPaint<90||(!dirty&&Math.hypot(x-lastX,z-lastZ)<.55))return;
   lastPaint=now;lastX=x;lastZ=z;dirty=false;
   ctx.fillStyle='#263c39';ctx.fillRect(0,0,side,side);ctx.imageSmoothingEnabled=true;
   const scale=side/SPAN;
   for(const t of tiles.values())if(t.ready)ctx.drawImage(t.c,(t.tx*TILE-x+SPAN/2)*scale,(t.tz*TILE-z+SPAN/2)*scale,TILE*scale+.3,TILE*scale+.3);
   // A restrained world-aligned 64 m grid. North is always negative Z.
   ctx.strokeStyle='#edf4dc19';ctx.lineWidth=1;ctx.beginPath();
   for(let i=Math.floor((x-SPAN/2)/TILE);i*TILE<x+SPAN/2;i++){let a=(i*TILE-x+SPAN/2)*scale;ctx.moveTo(a,0);ctx.lineTo(a,side);}
   for(let j=Math.floor((z-SPAN/2)/TILE);j*TILE<z+SPAN/2;j++){let a=(j*TILE-z+SPAN/2)*scale;ctx.moveTo(0,a);ctx.lineTo(side,a);}
   ctx.stroke();
  }
  return {update,stats:()=>({available:true,tiles:tiles.size,ready:[...tiles.values()].filter(t=>t.ready).length,samples,maxTiles:MAX_TILES,span:SPAN})};
 }
 return {create,layout,shade,SPAN,MAX_TILES};
})();
