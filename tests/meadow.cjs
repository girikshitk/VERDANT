// Run with Node. Exercise the same worker entry point as both browser builds.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = name => fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8');
let result;
const context = vm.createContext({Math, Float32Array, Uint16Array, Uint8Array, DataView, Array, Map, Set, postMessage: d => { result = d; }, importScripts() {}});
context.self = context;
for (const name of ['world.js','geometry.js','chunk-worker.js']) vm.runInContext(src(name), context);
function chunk(cx,cz,lod=0,seed=924) {
 context.onmessage({data:{cx,cz,lod,seed,epoch:1}});
 return result;
}
const a = chunk(0,0), b = chunk(1,0);
const view = data => new DataView(data.verts.buffer);
assert.equal(a.verts.length, (49*49+4*49)*20);
assert.ok(a.stamps.length > 0 && a.stamps.length % 5 === 0);
for (let j=0;j<49;j++) {
 const left=20*(j*49+48), right=20*j*49;
 for (const off of [0,4,8]) assert.equal(view(a).getFloat32(left+off,true),view(b).getFloat32(right+off,true));
 for (const off of [15,19]) assert.equal(a.verts[left+off],b.verts[right+off]);
}
assert.ok(a.verts[20*(28*49+6)+19]>200);
assert.equal(chunk(0,0,1).stamps.length,0);
assert.equal(chunk(0,0,2).stamps.length,0);
assert.notDeepEqual(chunk(0,0,0,925).verts,a.verts);
const replay=chunk(0,0);
assert.deepEqual(a.verts,replay.verts);
assert.deepEqual(a.stamps,replay.stamps);
for (const [cx,cz] of [[-46,-47],[-2,-2],[45,-32],[-38,-47]]) {
 const c=chunk(cx,cz),v=view(c);
 for(let i=0;i<49*49;i++){
  const [x,y,z]=[0,4,8].map(k=>v.getFloat32(i*20+k,true));
  const f=context.World.fields(x,z);
  assert.ok(Math.abs(y-f.h)<.002);
  if(f.h<=f.water || [10,11,16,17].includes(context.World.biome(f,x,z)))
   assert.equal(c.verts[i*20+19],0);
 }
}
const G=context.Geometry,meshes=G.library();
assert.equal(meshes.length,53);
for(const [i,mesh] of meshes.entries()){
 assert.ok(mesh.length && mesh.length%27===0 && mesh.every(Number.isFinite), G.names[i]);
 const far=G.distant(i);
 if(far){
  assert.ok(far.length>0 && far.length%27===0 && far.length<mesh.length && far.every(Number.isFinite),G.names[i]);
  assert.deepEqual(far,G.distant(i));
 }
 const limit=G.crownCounts[G.names[i]];
 if(limit)assert.ok(limit%3===0 && limit<mesh.length/9);
}
console.log('Passed terrain seams, packed masks, seed replay, wet/dry boundaries and all 53 meshes.');

// Check the packed root of each plant and rock against the triangle drawn
// beneath it, including coarse terrain and negative chunk coordinates.
vm.runInContext(src('visibility.js'),context);
let tile;
const atlas=context.createGroundAtlas({
 createTexture(){return {}}, activeTexture(){}, bindTexture(){},
 texStorage2D(){}, texParameteri(){},
 texSubImage2D(target,level,x,y,width,height,format,type,data){
  tile={x,y,width,height,data:data.slice(0,width*height)};
 }
});
let roots=0,columns=0;
for(const d of [a,...[0,1,2].map(lod=>chunk(-14,-17,lod))]){
 const n=[48,24,8][d.lod],v=view(d);
 atlas.upload(d);
 assert.deepEqual([tile.x,tile.y,tile.width,tile.height,tile.data[0]],
  [((d.cx%16+16)%16)*50,((d.cz%16+16)%16)*50,50,n+2,n]);
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)
  assert.equal(tile.data[(j+1)*50+i],v.getFloat32((j*(n+1)+i)*20+4,true));
 for(const [type,bytes] of d.instances.entries()){
  if(G.names[type]==='lily')continue;
  const data=context.instanceData(bytes,type).xyz;
  for(let k=0;k<data.length;k+=5){
   const x=(data[k]/128-d.cx)*n,z=(data[k+2]/128-d.cz)*n;
   const i=Math.min(n-1,Math.floor(x)),j=Math.min(n-1,Math.floor(z));
   const u=x-i,w=z-j;
   const h=(dx,dz)=>v.getFloat32(((j+dz)*(n+1)+i+dx)*20+4,true);
   const ground=u+w<=1?(1-u-w)*h(0,0)+u*h(1,0)+w*h(0,1):
    (u+w-1)*h(1,1)+(1-u)*h(0,1)+(1-w)*h(1,0);
   assert.ok(Math.abs(ground-data[k+1])<.002,G.names[type]+' at LOD '+d.lod);
   roots++;
   if(G.names[type]==='basalt')columns++;
  }
 }
 atlas.remove(d);
 assert.equal(tile.data[0],0);
}
assert.ok(columns>0);
assert.deepEqual(Object.keys(context.World.weather(17,75,7)).sort(),['cloud','fog','snow','wind']);
console.log('Verified '+roots+' terrain anchors including '+columns+' basalt clusters, atlas eviction and weather channels.');
