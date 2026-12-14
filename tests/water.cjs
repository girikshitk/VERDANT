// Run without a DOM or WebGL. Use the game's terrain, wave and controller code.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({Shaders:{},chunks:new Map(),key:(x,z)=>x+','+z});
for(const name of ['world','view','water','aquatic']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx);
}
ctx.W=ctx.World;
const {waterAt,waveHeight,waterMotion,habitats,swimmerMesh,makeWake}=ctx;
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);
const water={level:0,depth:6,floor:-6,ice:false};
for(const rate of [20,60,144]){
 const p={x:0,y:1.7,z:0,vx:0,vz:0,vy:0,ground:false,swim:false};
 function simulate(seconds,key,surface=water){
  const held=new Set(key?[key]:[]);
  for(let i=0;i<seconds*rate;i++){
   waterMotion(p,surface,1/rate,held,0);
   assert.ok(p.y>=surface.floor+1.7-1e-6);
   if(p.swim)assert.ok(p.y<surface.level+1.25);
  }
 }
 simulate(3);assert.ok(p.swim&&!p.ground);near(p.y,.36);
 simulate(3,'KeyQ');near(p.y,-4.3);
 simulate(7);near(p.y,.36);
 simulate(2,'KeyQ');simulate(5,'Space');near(p.y,.36);
 simulate(1,'Space',{level:0,depth:.9,floor:-.9,ice:false});
 assert.ok(p.wading&&p.ground&&!p.swim);near(p.y,.8);
 simulate(.5,null,{...water,ice:true});near(p.y,1.7);
 assert.ok(!p.swim&&!p.wading&&p.ground);
 simulate(.1,'Space',{...water,ice:true});assert.ok(p.y>1.7);
}
// Compare both triangles across a negative chunk boundary against the
// weighted sum of the actual displaced vertex heights.
for(let cx=-1;cx<=0;cx++){
 const samples=new Float32Array(49*49*4),hydro=new Float32Array(49*49*2);
 for(let i=0;i<49*49;i++){
  samples[i*4]=-6;hydro[i*2+1]=.6;
 }
 ctx.chunks.set(cx+',0',{lod:0,ground:{samples},hydro});
}
const t=2.8,h=(i,j)=>.035+waveHeight(i*8/3,j*8/3,t,0,6,.6);
near(waterAt(-2,2/3,t).level,.5*h(-1,0)+.25*(h(-1,1)+h(0,0)));
near(waterAt(-2/3,2,t).level,.5*h(0,1)+.25*(h(-1,1)+h(0,0)));
near(waterAt(-.0001,1,t).level,waterAt(.0001,1,t).level);
assert.equal(waveHeight(5,2,1,0,4,.19),0);
assert.equal(waveHeight(5,2,1,0,0,.7),0);
near(waveHeight(5,2,1,5,4,.7),.42*waveHeight(5,2,1,0,4,.7));
const wake=makeWake(),p={x:1,z:1,y:.37,swim:true,vx:3,vz:0};
wake.update(p,water,1,3);assert.ok(wake.active(1)&&!wake.active(3));
assert.ok(wake.spray.strength>.5);wake.clear();
wake.update(p,{...water,ice:true},4,0);assert.ok(!wake.active(4));
for(const ray of [false,true]){
 const mesh=swimmerMesh(ray);
 assert.ok(mesh.length>0&&mesh.length%15===0&&mesh.every(Number.isFinite));
}
const groups=habitats(-17,-9,()=>water);
assert.ok(groups.length<=49&&groups.some(g=>g.ray)&&groups.some(g=>g.count>1));
assert.deepEqual(groups,habitats(-17,-9,()=>water));
for(const sea of [{...water,ice:true},{...water,floor:-.55},{...water,floor:1}])
 assert.equal(habitats(0,0,()=>sea).length,0);
assert.ok(!habitats(-17,-9,()=>({...water,level:7})).some(g=>g.ray));
console.log('Passed swimming at 20/60/144 Hz, wave seams, ice, wakes and habitat checks.');
