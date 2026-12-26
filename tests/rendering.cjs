// Run with Node, without a GL driver. Exercises the allocation policy and
// visibility math used by both versions of the game.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const ctx=vm.createContext({});
for(const file of ['antialias.js','visibility.js','world.js'])vm.runInContext(read(file),ctx);
const q=vm.runInContext('('+read('main.js').split('qualitys=')[1].split(';')[0]+')',ctx);
const size=(w,h,dpr,preset,limit=8192)=>Array.from(ctx.imageSize(w,h,dpr,preset,limit));
assert.deepEqual(size(1920,1080,1,q.balanced),[1920,1080]);
assert.deepEqual(size(1920,1080,1,q.high),[2400,1350]);
assert.deepEqual(size(1280,720,2,q.balanced),[2560,1440]);
assert.deepEqual(size(3840,2160,1,q.low),[1920,1080]);
assert.deepEqual(size(3840,2160,1,q.high),[3840,2160]);
assert.deepEqual(size(3840,2160,1,q.high,2048),[2048,1152]);
assert.deepEqual(size(0,0,1,q.balanced),[1,1]);
assert.equal(ctx.sharedSamples([8,4,2],[4,2]),4);
assert.equal(ctx.sharedSamples([4,2],[2]),2);
assert.equal(ctx.sharedSamples([8,4],[2]),0);
assert.equal(ctx.sharedSamples([],[]),0);
const f=ctx.makeFrustum();
f.update([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
for(let a=0;a<3;a++)for(const sign of [-1,1]){
 const p=[0,0,0];p[a]=1.1*sign;
 assert.equal(f.intersects(...p,.15),true);
 assert.equal(f.intersects(...p,.05),false);
}
const m=ctx.World.packInstances([1,2,3,1,1,0,.7,-1,3,2,.5,2.5,0,1]);
const batch=ctx.instanceData(m,12);
assert.equal(batch.scale,2.5);
assert.equal(batch.instances,2);
assert.equal(batch.xyz[5],-1);
assert.equal(batch.words.byteLength,40);
console.log('Passed native resolution, sample fallback, frustum and packed prop tests.');
const plan=(ram,w,h,preset=q.high,samples=4)=>ctx.renderPlan(w,h,1,preset,8192,samples,ram);
assert.equal(plan(8,1920,1080).msaa,true);
assert.equal(plan(8,3840,2160).msaa,false);
assert.equal(plan(2,1920,1080).shadow,1024);
assert.equal(plan(8,1920,1080).shadow,2048);
assert.equal(ctx.renderPlan(800,600,1,q.high,2048,4,8).shadow,1024);
assert.equal(plan(8,800,600,q.low).shadow,0);
assert.equal(plan(2,1920,1080).msaa,false);
assert.equal(plan(8,800,600,q.low).msaa,false);
assert.equal(plan(8,800,600,q.high,0).msaa,false);
for(const ram of [2,4,8]){
 const p=plan(ram,3840,2160);
 assert.ok(p.width*p.height*(p.msaa?40:16)+p.shadow**2*8<p.budget);
}
console.log('Passed graphics budget and shadow cap tests.');
