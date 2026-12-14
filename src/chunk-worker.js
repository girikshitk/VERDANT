importScripts('world.js');
const W=World,SIZE=128,COUNT=53;
// A common placement grid for all LODs: retain horizontal positions and scale.
const canopy={3:[19,22],4:[0,17],5:[0,17],6:[0,0,17,3],7:[0,16,1,23],8:[1,1,22],9:[1,20],12:[20,23],13:[4,4,5,22],14:[7,4],15:[6,6,21],16:[8,21],17:[8],18:[8,21],19:[6,20],21:[2,2,0],22:[19,5,22],24:[1,20],25:[3,3,18],26:[5,20],27:[20,6,0],28:[16,16,1],29:[17,17,1],30:[18,18,1],31:[22,4,16],32:[4,22],33:[21,8],34:[23],35:[],37:[23,1],38:[19,23],39:[17,0,19],40:[20],41:[21,21,8],43:[19,22],44:[23],45:[0,6],46:[20,6],47:[19,19,17],49:[20,20,1],51:[20]};
const density={3:.10,4:.03,5:.03,6:.26,7:.44,8:.38,9:.06,12:.035,13:.50,14:.45,15:.10,16:.025,17:.009,18:.03,19:.045,21:.30,22:.28,24:.06,25:.33,26:.02,27:.12,28:.24,29:.32,30:.24,31:.45,32:.21,33:.025,34:.015,37:.02,38:.09,39:.35,40:.025,41:.10,43:.15,44:.01,45:.02,46:.03,47:.15,49:.20,51:.015};
const floorPlants={3:[13,13,24],4:[11,11,12,12],5:[12,12,11],6:[11,24,14,32],7:[24,24,14,32,11],8:[11,32,14],9:[11,12,31],12:[31,11],13:[24,24,10,11],14:[24,11,32],15:[11,11,25],16:[25],17:[25],18:[25],19:[11,31],21:[12,11,24],22:[13,24],24:[31,31,11],25:[14,24,11],26:[13,11],27:[26,11,25],28:[24,32,14],29:[11,24,14],30:[11,12,14],31:[24,32,24],32:[24,32],33:[25],35:[],37:[32],38:[31,13,32],39:[24,24,24,14],40:[26,26,26,11],41:[25,11],43:[13,13,24],44:[15],45:[27,27,11],46:[11,25],47:[13,11,12],49:[11,31],51:[32]};
const solid=new Set([0,1,2,3,4,5,6,7,8,9,16,17,18,19,20,21,22,23,34,35,36,37,38,39,42,43]);
// Open grasslands, understory, drylands. Unlisted biomes keep their native surface.
const cover={3:.64,4:1,5:1,6:.90,7:.51,8:.48,9:.91,12:.29,13:.63,14:.69,15:.84,
 19:.40,21:1,22:.44,24:.76,25:.60,27:.79,28:.52,29:.90,30:.87,31:.54,38:.39,
 39:.88,40:.85,43:.76,45:.92,46:.68,47:.88,49:.42};

// Sample the actual two triangles drawn in a grid cell. Small plants otherwise
// float above the ground or sink into it where the height function curves.
function surfaceY(verts,N,u,v){
 let i=Math.min(N-1,Math.floor(u)),j=Math.min(N-1,Math.floor(v)),k=(j*(N+1)+i)*9+1;
 let a=verts[k],b=verts[k+9],c=verts[k+9*(N+1)],d=verts[k+9*(N+2)];
 u-=i;v-=j;
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}

self.onmessage=e=>{let {cx,cz,lod,seed,epoch}=e.data;W.setSeed(seed);let N=lod===0?48:lod===1?24:8,step=SIZE/N,ox=cx*SIZE,oz=cz*SIZE;let verts=new Float32Array((N+1)*(N+1)*9),water=new Float32Array((N+1)*(N+1)*9),idx=[],wi=[],hmin=1e5,hmax=-1e5,fs=[];
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){let x=ox+i*step,z=oz+j*step,f=W.fields(x,z),k=j*(N+1)+i;fs[k]=f;hmin=Math.min(hmin,f.h);hmax=Math.max(hmax,f.h)}
// Normal samples use already computed interior heights, independent boundary samples at edge.
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){let k=j*(N+1)+i,x=ox+i*step,z=oz+j*step,f=fs[k],h=f.h,a=(i?fs[k-1].h:W.height(x-step,z))-(i<N?fs[k+1].h:W.height(x+step,z)),b=2*step,c=(j?fs[k-N-1].h:W.height(x,z-step))-(j<N?fs[k+N+1].h:W.height(x,z+step)),l=Math.hypot(a,b,c),n=[a/l,b/l,c/l];verts.set([x,h,z,...n,...W.surface(x,z,f)],k*9);water.set([x,f.water+.035,z,0,1,0,h-f.water,f.temp,0],k*9)}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d);if(Math.min(...[a,b,c,d].map(k=>water[k*9+6]))<-.025)wi.push(a,c,b,b,c,d)}
let arr=Array.from(verts);let edges=[Array.from({length:N+1},(_,i)=>i),Array.from({length:N+1},(_,i)=>i*(N+1)+N),Array.from({length:N+1},(_,i)=>N*(N+1)+N-i),Array.from({length:N+1},(_,i)=>(N-i)*(N+1))];for(let edge of edges){let base=arr.length/9;for(let a of edge){let v=arr.slice(a*9,a*9+9);v[1]-=13;arr.push(...v)}for(let i=0;i<N;i++){let a=edge[i],b=edge[i+1],c=base+i,d=c+1;idx.push(a,b,c,b,d,c,a,c,b,b,c,d)}}verts=new Float32Array(arr);
let contacts=[];let batches=Array.from({length:COUNT},()=>[]),colliders=[];function put(type,x,z,s,yaw,variation,sy,h){
 // Water lilies float. Every other root belongs to this particular mesh.
 if(type!==28)h=surfaceY(verts,N,(x-ox)/step,(z-oz)/step);
 if(lod===0&&type!==28&&type!==29&&type!==30&&type!==52){
 let radius=type===16?2.5:type===9||type===47?1.25:type===38?2.1:
    type<9||type>=16&&type<=23?1.35:type===10||type===24?.68:type===11||type===12?.28:.45;
 contacts.push(x,z,radius*s,type,h);
}
batches[type].push(x,h,z,s,sy,yaw,variation);if(solid.has(type)&&lod===0&&s>.65){let radius=type===16?.9:type===38?1.4:type>=34?.55:type===9?.67:.23;colliders.push(x,z,s*radius,h,sy*(type===16?19:type>=34?3:3.8))}}
let spacing=5;for(let j=Math.floor(oz/spacing);j<Math.ceil((oz+SIZE)/spacing);j++)for(let i=Math.floor(ox/spacing);i<Math.ceil((ox+SIZE)/spacing);i++){let x=(i+.12+W.hash(i,j,12)*.76)*spacing,z=(j+.12+W.hash(i,j,13)*.76)*spacing;if(x<ox||x>=ox+SIZE||z<oz||z>=oz+SIZE)continue;if(W.hash(i,j,77)>(lod===0?1:lod===1?.72:.28))continue;let f=W.fields(x,z),b=W.biome(f,x,z),r=W.hash(i,j,11),s=.65+W.hash(i,j,14)*.85,yaw=W.hash(i,j,15)*6.283,tint=.79+W.hash(i,j,17)*.36,sy=s*(.80+W.hash(i,j,29)*.45),dep=f.water-f.h;let types=canopy[b]||[],cluster=.35+W.S(-.35,.35,W.fb(x*.018,z*.018,200,3))*1.35;if(dep>.35){
 if(lod===0&&dep>.55&&dep<16&&f.temp>.24&&r<.38+.24*cluster){
  const coral=f.water<.2&&f.temp>.45&&W.hash(i,j,301)<(b===42?.72:.37);
  put(coral?29:30,x,z,s,yaw,tint,Math.min(sy*1.26,dep*(coral?.62:.44)),f.h);
  // Low outgrowths break up the silhouettes of the larger reef colonies.
  if(dep>2&&r<.49){
   const dx=Math.cos(yaw)*s*.77,dz=Math.sin(yaw)*s*.77;
   for(const sign of [-1,1]){
    const px=x+dx*sign,pz=z+dz*sign;
    if(px<ox||px>=ox+SIZE||pz<oz||pz>=oz+SIZE)continue;
    const size=s*(.44+.16*sign);
    put(coral&&sign===1?29:30,px,pz,size,yaw+sign,.85+r,size*.83,f.h);
   }
  }
 }
 continue}let slope=(r<(density[b]||0)*cluster||r>.77)?W.normal(x,z,2)[1]:1; /* LOD-independent slope */if(types.length&&r<(density[b]||0)*cluster&&slope>.67){let t=types[Math.floor(W.hash(i,j,19)*types.length)];if(t===16){s*=.9+W.hash(i,j,41)*.6;sy=s*(.9+W.hash(i,j,42)*.25)}put(t,x,z,s,yaw,tint,sy,f.h)}else if(r>.965||slope<.65&&r>.77||[11,18,20,23,32,33,34,37,44,51].includes(b)&&r>.85){let t=({18:36,20:34,32:35,33:36,34:34,37:38,44:39,51:38})[b]||9;put(t,x,z,s*(.5+W.hash(i,j,21)*1.15),yaw,tint,sy,f.h)}else if(lod<2&&r>.89&&types.length)put([7,28,39].includes(b)?41:10,x,z,s*.7,yaw,tint,sy*.7,f.h)}
if(lod===0){let sp=1.8;for(let j=Math.floor(oz/sp);j<Math.ceil((oz+SIZE)/sp);j++)for(let i=Math.floor(ox/sp);i<Math.ceil((ox+SIZE)/sp);i++){let r=W.hash(i,j,41);if(r>.80)continue;let x=(i+W.hash(i,j,42))*sp,z=(j+W.hash(i,j,43))*sp;if(x<ox||x>=ox+SIZE||z<oz||z>=oz+SIZE)continue;let f=W.fields(x,z),b=W.biome(f,x,z),dep=f.water-f.h;if(dep>.1){if(dep<1.1&&f.water>1&&r<.08&&f.temp>.4)put(28,x,z,.8,W.hash(i,j,45)*6.28,1,.8,f.water+.035);
 else if(dep>.42&&dep<14&&r<.23&&f.temp>.24){
  let size=.22+.37*W.hash(i,j,303);
  put(30,x,z,size,W.hash(i,j,45)*6.28,.95+r,Math.min(size*.64,dep*.38),f.h);
 }
 continue}let a=floorPlants[b];if(!a?.length)continue;let chance=.16+W.S(-.25,.35,W.noise(x*.05,z*.05,212))*.60;if(r>chance)continue;let t=a[Math.floor(W.hash(i,j,47)*a.length)],s=.55+W.hash(i,j,44)*.95;put(t,x,z,s,W.hash(i,j,45)*6.28,.82+W.hash(i,j,46)*.29,s,f.h)}}
// Landmark positions and scale are deterministic at regional scale, independent of LOD.
for(let j=Math.floor(oz/80);j<Math.ceil((oz+SIZE)/80);j++)for(let i=Math.floor(ox/80);i<Math.ceil((ox+SIZE)/80);i++){let x=(i+.18+W.hash(i,j,511)*.64)*80,z=(j+.18+W.hash(i,j,512)*.64)*80;if(x<ox||x>=ox+SIZE||z<oz||z>=oz+SIZE)continue;let f=W.fields(x,z),b=W.biome(f,x,z),r=W.hash(i,j,513),a=({2:[40,38],6:[38,41],7:[16,41],11:[37,39],13:[16,35],16:[33,36],17:[33,36],18:[33,36],20:[34,34],23:[38,40],26:[40],28:[16,41],31:[16,35],32:[35,43],33:[33,36],34:[34],36:[37],37:[37,38],41:[33,36],42:[29],44:[39,39],49:[38],51:[38,39]})[b];if(a&&r<.37&&f.water-f.h<.15){let t=a[Math.floor(W.hash(i,j,514)*a.length)],s=.9+W.hash(i,j,515)*1.8;put(t,x,z,s,W.hash(i,j,516)*6.28,.95,s,f.h)}}

// Living details: same world-cell positions at every terrain resolution.
for(let j=Math.floor(oz/8);j<Math.ceil((oz+SIZE)/8);j++)for(let i=Math.floor(ox/8);i<Math.ceil((ox+SIZE)/8);i++){
 let x=(i+.1+W.hash(i,j,1201)*.8)*8,z=(j+.1+W.hash(i,j,1202)*.8)*8;
 if(x<ox||x>=ox+SIZE||z<oz||z>=oz+SIZE)continue;
 let r=W.hash(i,j,1203);if(r>.52)continue;
 let f=W.fields(x,z),b=W.biome(f,x,z),dep=f.water-f.h,t=-1;
 if(f.temp<.28&&[10,11,12,36,37,50,51].includes(b)&&dep<.15&&r<.12)t=48;
 else if(dep>-.5&&dep<.48&&f.temp>.3&&f.wet>.42&&r<.48)t=45;
 else if(dep<-.1&&[4,5,9,21,30,40,45].includes(b)&&r<.36)t=44;
 else if(dep<-.1&&[6,7,8,13,25,28,29,31,39].includes(b)&&r<.10)t=46;
 else if(dep<-.1&&f.wet>.53&&r<.14)t=47;
 if(t<0||lod===2&&t<47||lod===1&&t<46&&W.hash(i,j,1204)>.55)continue;
 if(W.normal(x,z,2)[1]<.75)continue;
 let s=.65+W.hash(i,j,1205)*.8;
 put(t,x,z,s,W.hash(i,j,1206)*6.283,.86+W.hash(i,j,1207)*.22,s,f.h);
}

// Regional discoveries. World-space cell ownership prevents duplicates at chunk boundaries.
for(let j=Math.floor(oz/12);j<Math.ceil((oz+SIZE)/12);j++)for(let i=Math.floor(ox/12);i<Math.ceil((ox+SIZE)/12);i++){
 let x=(i+.12+.76*W.hash(i,j,1401))*12,z=(j+.12+.76*W.hash(i,j,1402))*12;
 if(x<ox||x>=ox+SIZE||z<oz||z>=oz+SIZE)continue;let r=W.hash(i,j,1403);if(r>.35)continue;
 let f=W.fields(x,z),b=W.biome(f,x,z),d=f.water-f.h,t=-1;
 if(d<-.12&&[9,12,19,23,24,26,27,37,49,51].includes(b)&&r<.16)t=49;
 else if(d<-.15&&[16,17,18,19,20,23,32,33,34,41,44,51].includes(b)&&r<.10)t=50;
 else if(d<-.12&&[6,7,8,13,21,25,28,29,31,38,39].includes(b)&&f.wet>.53&&r<.27)t=51;
 else if(d<.12&&d> -3.2&&[2,23,26].includes(b)&&r<.35)t=52;
 if(t<0||lod===2&&t>50||lod===1&&t===52)continue;
 if(W.normal(x,z,2)[1]<.68)continue;let s=.7+W.hash(i,j,1404)*.85;
 put(t,x,z,s,W.hash(i,j,1405)*6.283,.85+W.hash(i,j,1406)*.26,s,f.h);
}
// Small stream cascades follow actual sampled terrain, with a separate animated water-material flag.
// The ribbon is generated only near a wet source, on descending slopes. No fluid simulation.
let ribbons=[],cascadeCount=0;
if(lod<2){
 for(let j=Math.floor(oz/24);j<Math.ceil((oz+SIZE)/24);j++)for(let i=Math.floor(ox/24);i<Math.ceil((ox+SIZE)/24);i++){
 let x=(i+.15+.7*W.hash(i,j,1411))*24,z=(j+.15+.7*W.hash(i,j,1412))*24;
 if(x<ox+2||x>=ox+SIZE-2||z<oz+2||z>=oz+SIZE-2)continue;
 let f=W.fields(x,z),dep=f.water-f.h;if(f.temp<.27||f.wet<.48||f.water<1||dep<.10||dep>4.5)continue;
 let best=null;
 for(let k=0;k<8;k++){let a=k*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a),end=W.fields(x+dx*8,z+dz*8);let drop=f.water-Math.max(end.h,end.water);if(drop>1.6&&(!best||drop>best.drop))best={dx,dz,drop};}
 if(!best)continue;
 let {dx,dz}=best,rows=[],prev=f.water+.11;
 for(let k=0;k<=8;k++){let px=x+dx*k,pz=z+dz*k,q=W.fields(px,pz),w=.52+(k/8)*.25,lx=px-dz*w,lz=pz+dx*w,rx=px+dz*w,rz=pz-dx*w;
 let lh=Math.max(W.height(lx,lz),q.water)+.13,rh=Math.max(W.height(rx,rz),q.water)+.13;
 if(k&&Math.max(lh,rh)>prev+.30)break;
 prev=Math.max(lh,rh);rows.push([lx,lh,lz,0,1,0,-(1+k*.18),q.temp,1,rx,rh,rz,0,1,0,-(1+k*.18),q.temp,1]);}
 if(rows.length<5||rows[0][1]-prev<1.2)continue;
 let base=water.length/9+ribbons.length/9;for(let row of rows)ribbons.push(...row);
 for(let k=0;k<rows.length-1;k++){let a=base+k*2;wi.push(a,a+2,a+1,a+1,a+2,a+3);}
 cascadeCount++;
 }
}
if(ribbons.length){let combined=new Float32Array(water.length+ribbons.length);combined.set(water);combined.set(ribbons,water.length);water=combined;}
let indices=new Uint16Array(idx),packedWater=W.packWater(water,wi),waterIndices=packedWater.indices,instances=batches.map(a=>W.packInstances(a)),co=new Float32Array(colliders);verts=W.packTerrain(verts);
// The two padding bytes carry the meadow mask and tuft growth. Skirts
// have the same material as their top edge but never spawn geometry.
for(let k=0;k<fs.length;k++){
 let f=fs[k],x=ox+(k%(N+1))*step,z=oz+Math.floor(k/(N+1))*step,b=W.biome(f,x,z);
 let mask=(cover[b]||0)*W.S(.04,.58,f.h-f.water)*W.S(.69,.94,verts[k*20+13]/127);
 let growth=.54+.52*W.noise(x*.105,z*.105,920)+.25*W.noise(x*.27,z*.27,921);
 // Signed normal padding carries seabed depth wherever grass cannot grow.
 verts[k*20+15]=f.water>f.h?-Math.min(127,Math.ceil((f.water-f.h)*8)):Math.round(127*W.clamp(growth));
 verts[k*20+19]=Math.round(255*mask);
}
let skirt=fs.length;
for(let edge of edges)for(let k of edge){
 verts[skirt*20+15]=verts[k*20+15];verts[skirt*20+19]=verts[k*20+19];skirt++;
}
let stamps=new Float32Array(contacts);
const hydro=lod===0&&waterIndices.length?new Float32Array(fs.length*2):null;
if(hydro)for(let i=0;i<fs.length;i++){
 hydro[i*2]=fs[i].water;hydro[i*2+1]=fs[i].temp;
}
water=packedWater.vertices;self.postMessage({cx,cz,lod,epoch,cells:N,hydro,verts,indices,water,waterIndices,instances,colliders:co,hmin,hmax,cascadeCount,stamps},[...(hydro?[hydro.buffer]:[]),stamps.buffer,verts.buffer,indices.buffer,water.buffer,waterIndices.buffer,co.buffer,...instances.map(a=>a.buffer)]);};
