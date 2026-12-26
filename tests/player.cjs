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
 touch:{x:0,forward:0},keys:new Set(['KeyW']),collision:()=>false,nearHeight:(x,z)=>z*.15,stream(){}});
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

// Pose checks use the same bone transforms as the mesh and shadow shaders.
function poseFor(state,heading=0,rate=60){
 const body=A.rig(),speed=state.speed||0;
 body.reset(heading);
 const player={x:0,y:1.7,z:0,vx:-speed*Math.sin(heading),vz:-speed*Math.cos(heading),
               ground:false,swim:true,depth:-.5,vy:0,...state};
 for(let i=0;i<rate*2;i++)body.update(player,1/rate,()=>0);
 return body;
}
const pos=(body,part)=>Array.from(body.socket(part).slice(12,15));
const close=(a,b,epsilon=.0001)=>assert.ok(Math.abs(a-b)<epsilon,a+' versus '+b);
for(const state of [{speed:3.15},{speed:3.15,depth:2,vy:-2.9},{speed:9,ground:true,swim:false}]){
 const north=poseFor(state);
 for(const yaw of [Math.PI/2,.73,-Math.PI/2,Math.PI]){
  const turned=poseFor(state,yaw);
  for(const key of Object.keys(A.sockets)){
   const [x,y,z]=pos(north,key),[tx,ty,tz]=pos(turned,key);
   close(tx,x*Math.cos(yaw)+z*Math.sin(yaw));
   close(ty,y);
   close(tz,z*Math.cos(yaw)-x*Math.sin(yaw));
  }
 }
}
const crawl=poseFor({speed:3.15}),tread=poseFor({speed:0,depth:-.36});
assert.ok(pos(crawl,'head')[2]<pos(crawl,'footL')[2]-1.2);
assert.ok(pos(tread,'head')[1]>pos(tread,'footR')[1]+1.5);
for(const rate of [20,60,144]){
 const down=poseFor({speed:3.15,depth:2,vy:-2.9},0,rate);
 const up=poseFor({speed:3.15,depth:2,vy:2.9},0,rate);
 assert.ok(pos(down,'head')[1]<pos(down,'waist')[1]);
 assert.ok(pos(up,'head')[1]>pos(up,'waist')[1]);
 const hands=poseFor({speed:3.15,depth:2},0,rate);
 close(pos(hands,'handL')[2],pos(hands,'handR')[2],.06);
}
const land={speed:5,swim:false,ground:false};
const ascent=poseFor({...land,vy:5}),fall=poseFor({...land,vy:-5});
assert.ok(Math.abs(pos(fall,'footR')[2]-pos(ascent,'footR')[2])>.15);
const runner={...land,vx:0,vz:-5,vy:0,x:0,y:1.7,z:0,ground:true};
for(let i=0;i<7;i++)fall.update(runner,1/60,()=>0);
assert.ok(pos(fall,'waist')[1]<pos(poseFor(runner),'waist')[1]-.04);
console.log('Passed heading invariance, swimming, treading, dive, ascent, jump and landing.');

// A settled grounded avatar must not wiggle, even on a slope.
const still=A.rig(),standing={x:0,y:1.7,z:0,vx:0,vz:0,vy:0,ground:true,swim:false,depth:0};
const grade=(x,z)=>.25*x-.34*z;
for(let i=0;i<120;i++)still.update(standing,1/60,grade);
let settled=still.palette.slice();
for(let i=0;i<120;i++)still.update(standing,1/60,grade);
assert.deepEqual(still.palette,settled);
standing.vz=-5;for(let i=0;i<90;i++)still.update(standing,1/60,grade);
standing.vz=0;for(let i=0;i<180;i++)still.update(standing,1/60,grade);
settled=still.palette.slice();for(let i=0;i<120;i++)still.update(standing,1/60,grade);
assert.deepEqual(still.palette,settled);
console.log('Passed stable grounded idle at spawn and after walking.');

// A half-tilted stick walks at half speed. Combining inputs cannot boost it.
controls.keys.clear();
Object.assign(controls.player,{ground:true,vy:0,y:controls.player.z*.15+1.7});
controls.touch.forward=.5;
for(let i=0;i<90;i++)controls.movement(1/60);
close(controls.speed,2.5);
controls.touch.x=1;
controls.keys.add('KeyW');
for(let i=0;i<90;i++)controls.movement(1/60);
close(controls.speed,5);
controls.keys.clear();
controls.touch.x=controls.touch.forward=0;
controls.movement(1/60);
close(controls.speed,0);
console.log('Passed analog movement, combined input speed limit and release.');

// A swing is layered above the pelvis. Its clock and first-person arm
// use the same phase boundaries even while the camera changes.
assert.equal(trail.details.length,trail.vertices.length/12);
assert.ok(trail.parts.sword.count>0&&trail.parts.wand.count>0&&trail.parts.spark.count>0);
const camera=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
// Shoulder rings blend between the arm and chest. A zero matrix on
// either joint stretches the sleeve toward world origin in first person.
const movedCamera=camera.slice();
movedCamera.set([262,76,-236],12);
for(const mesh of [A.build(),trail]){
 const {vertices,indices,parts}=mesh;
 const start=(parts.sleeveR||parts.armR).first;
 const used=new Set();
 for(const idx of indices.subarray(start)){
  const k=idx*12+9,w=vertices[k+2];
  if(w<1)used.add(vertices[k]);
  if(w>0)used.add(vertices[k+1]);
 }
 const fp=rig.firstPerson(movedCamera,2.1);
 for(const joint of used){
  assert.equal(fp[16*joint+15],1,'Missing first-person transform for '+A.joints[joint]);
 }
 const block=name=>fp.slice(16*A.joints.indexOf(name),16*(A.joints.indexOf(name)+1));
 assert.deepEqual(block('chest'),block('armR'));
}
console.log('Passed first-person shoulder and equipment weights for both outfits.');

const floor=()=>0,actor={...standing,yaw:0};
const poses=[];
for(const weapon of ['fist','sword','wand']){
 const atRate=[];
 for(const rate of [20,60,144]){
  const body=A.rig();
  body.wield(weapon);
  body.update(actor,0,floor);
  const original=body.palette.slice(),foot=body.socket('footR');
  body.attack();
  for(let i=0;i<rate;i++){
   body.update(actor,1/rate,floor);
   assert.ok(body.palette.every(Number.isFinite));
   assert.ok(body.firstPerson(camera,.46).every(Number.isFinite));
   assert.deepEqual(body.socket('footR'),foot);
   if(i+1===rate/4)atRate.push(pos(body,'handR'));
   if(i===0){
    const frozen=body.palette.slice();
    body.update(actor,0,floor);
    assert.deepEqual(body.palette,frozen);
   }
  }
  assert.ok(!body.attacking());
  assert.deepEqual(body.palette,original);
 }
 for(const pose of atRate)pose.forEach((v,i)=>close(v,atRate[0][i]));
 poses.push(atRate[0]);
}
assert.ok(poses[0][2]<-.6);
for(let i=0;i<3;i++)for(let j=0;j<i;j++)
 assert.ok(Math.hypot(...poses[i].map((v,k)=>v-poses[j][k]))>.12);
const attack=A.rig();
attack.attack();attack.update(actor,.40,floor);attack.attack();attack.update(actor,.1,floor);
assert.ok(attack.attacking());
attack.wield('wand');
assert.equal(attack.attacking(),false);
assert.equal(attack.weapon(),'wand');
console.log('Passed three attack paths, frame rates, stationary feet, pause, recovery, buffering and first-person matrices.');
