// Run without a DOM or GPU. Exercise the game mesh, the exact shader
// palette, the contact sampler and both sides of the compass wrap.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const ctx=vm.createContext({Shaders:{}});
const math=read('main').split('\n').filter(s=>s.startsWith('const v3=')||s.startsWith('function matMul')).join('\n');
for(const script of [read('world'),'const W=World;',math,read('avatar'),read('birds'),read('view')])vm.runInContext(script,ctx);
const A=vm.runInContext('Avatar',ctx);
const {vertices,indices,parts}=A.build(),rig=A.rig();
assert.equal(A.joints.length,17);
assert.equal(vertices.length%12,0);
assert.ok(vertices.every(Number.isFinite));
assert.ok(indices.every(i=>i<vertices.length/12));
assert.equal(Object.values(parts).reduce((n,p)=>n+p.count,0),indices.length);
for(let i=0;i<vertices.length;i+=12){
 for(const b of [vertices[i+9],vertices[i+10]])assert.ok(A.joints[b]);
 assert.ok(vertices[i+11]>=0&&vertices[i+11]<=1);
}
const trail=A.build(true);
assert.ok(trail.parts.jacket&&trail.parts.scarf&&trail.parts.satchel&&trail.parts.bootR);
assert.ok(!trail.parts.underwear&&parts.underwear);
assert.ok(trail.vertices.every(Number.isFinite));
assert.ok(trail.indices.every(k=>k<trail.vertices.length/12));
for(let i=0;i<trail.vertices.length;i+=12){
 assert.ok(A.joints[trail.vertices[i+9]]&&A.joints[trail.vertices[i+10]]);
 assert.ok(trail.vertices[i+11]>=0&&trail.vertices[i+11]<=1);
}
const p={x:0,y:1.7,z:0,vx:0,vz:0,ground:true,swim:false};
for(const [name,state] of Object.entries({idle:{},walk:{vz:-5},sprint:{vz:-9},jump:{ground:false},swim:{swim:true,vz:-3.8}})){
 Object.assign(p,state);
 const start=rig.palette.slice();
 for(let i=0;i<90;i++)rig.update(p,1/60,(x,z)=>.25*x-.34*z);
 assert.equal(rig.state(),name);
 assert.notDeepEqual(rig.palette,start);
 assert.ok(rig.palette.every(Number.isFinite));
 for(const key of Object.keys(A.sockets))assert.ok(rig.socket(key).every(Number.isFinite));
}
for(let d=-720;d<=720;d+=.25)assert.ok(Math.abs(ctx.bearing(-d*Math.PI/180)-(d+720)%360)<1e-8);
const data=ctx.birdMesh();
assert.ok(data.length%21===0&&data.every(Number.isFinite));
assert.ok(data.some((n,i)=>i%7===6&&n===1));
vm.runInContext('const chunks=new Map(),key=(x,z)=>x+","+z;',ctx);
const samples=new Float32Array(49*49*4);
for(let j=0;j<49;j++)for(let i=0;i<49;i++)samples[(j*49+i)*4]=i+3*j;
vm.runInContext('chunks',ctx).set('-1,0',{ground:{samples}});
for(let x=-127.9;x<0;x+=.31)assert.ok(Math.abs(ctx.nearHeight(x,32)-.375*(x+128+96))<1e-5);
console.log('Passed mesh, joint weights, five animation states, attachment sockets, compass, birds and slope tests.');

// Reproduce walking downhill on a 15% grade and jumping mid-stride.
const movement=read('main').split('function movement(dt)')[1].split('function sunState')[0];
vm.runInContext(read('water'),ctx);
const controls=vm.createContext({W:ctx.World,time:0,wake:{update(){}},waterMotion:ctx.waterMotion,
 waterAt:(x,z)=>({floor:z*.15,level:-20,ice:false,depth:0}),
 active:true,player:{x:0,y:1.7,z:0,ground:true,vy:0,yaw:0},speed:0,travel:0,
 keys:new Set(['KeyW']),collision:()=>false,nearHeight:(x,z)=>z*.15,stream(){}});
vm.runInContext('function movement(dt)'+movement,controls);
for(let frame=0;frame<80;frame++){
 if(frame===40)controls.keys.add('ShiftLeft');
 controls.movement(1/60);
 assert.equal(controls.player.ground,true);
 assert.ok(Math.abs(controls.player.y-1.7-controls.player.z*.15)<1e-5);
}
controls.keys.add('Space');
controls.movement(1/60);
assert.equal(controls.player.ground,false);
assert.ok(controls.player.vy>0);
console.log('Passed slope descent and jump takeoff.');
