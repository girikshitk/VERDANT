const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({});for(const name of ['world','visibility','inventory'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx);
const I=vm.runInContext('Inventory',ctx),s=I.state();
assert.equal(s.slots.length,10);assert.equal(s.capacity('mushroom'),500);assert.ok(s.pick({type:14,x:0,z:-2}));assert.equal(s.pick({type:14,x:0,z:-2}),null);assert.ok(s.hidden(14,0,-2));assert.ok(s.pick({type:51,x:1,z:-2}));assert.equal(s.count('mushroom'),6);assert.ok(s.move(0,1));assert.equal(s.slots[1].count,6);s.reset();
let berries=0,berry;for(let i=0;i<10000;i++){let t={type:10,x:i*.97,z:i*.73},d=I.loot(t,924);assert.equal(d[0].item,'fiber');assert.equal(d[0].count,2);if(d.length===2){berries++;berry=t;}}assert.ok(berries>1850&&berries<2150);assert.ok(s.pick(berry,924));assert.equal(s.count('fiber'),2);s.select(s.slots.findIndex(v=>v?.item==='berry'));assert.ok(s.eat());assert.equal(s.eat(),false);assert.equal(s.count('berry'),0);s.reset();
for(let i=0;i<100;i++)assert.ok(s.pick({type:51,x:i,z:0}));assert.equal(s.count(),500);assert.equal(s.pick({type:10,x:999,z:0}),null);assert.equal(s.hidden(10,999,0),false);s.reset();
const batch=ctx.instanceData(ctx.World.packInstances([0,0,-2,1,1,0,1,0,0,-4,1,1,0,1]),14),chunks=new Map([['0,-1',{props:[batch]}]]);
const aim=()=>I.target(chunks,[0,.32,0],[0,0,-1],s.hidden,()=>false);
assert.equal(aim().z,-2);assert.equal(I.target(chunks,[0,.32,0],[0,0,1],s.hidden,()=>false),null);assert.equal(I.target(chunks,[0,.32,0],[0,0,-1],s.hidden,()=>true),null);assert.ok(s.pick(aim()));assert.equal(aim(),null);
const cluster=ctx.instanceData(ctx.World.packInstances([0,0,-2,1,1,0,1]),51);chunks.set('0,-1',{props:[cluster]});assert.equal(I.target(chunks,[.85,.68,0],[0,0,-1],s.hidden,()=>false).count,5);
for(const type of [10,44]){const b=ctx.instanceData(ctx.World.packInstances([0,0,-2,1,1,0,1]),type);chunks.set('0,-1',{props:[b]});assert.equal(I.target(chunks,[0,.5,0],[0,0,-1],s.hidden,()=>false).type,type);}
console.log('Passed typed inventory, seeded berry drops, consumption, atomic capacity, and targeting.');
