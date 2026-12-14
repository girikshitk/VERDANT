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
 const limit=G.crownCounts[G.names[i]];
 if(limit)assert.ok(limit%3===0 && limit<mesh.length/9);
}
console.log('Passed terrain seams, packed masks, seed replay, wet/dry boundaries and all 53 meshes.');
