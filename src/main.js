'use strict';
// The scene owns its multisample buffer. Keep the canvas single-sampled
// for the final resolve and avoid allocating a second multisample surface.
// The canvas needs an alpha channel to exactly match RGBA8 during the blit.
// All compositing keeps destination alpha at one.
const $=id=>document.getElementById(id),canvas=$('world'),gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:true,powerPreference:'high-performance'});if(!gl){$('error').hidden=false;$('error').textContent='WebGL 2 is not available. Enable hardware acceleration and use a browser with WebGL 2 support.';throw Error('WebGL2 required')}
const W=World,SIZE=128,qualitys={
 low:{radius:2,grass:12,plants:48,near:1,mid:1,dpr:2,sampling:1,msaa:false,shadow:0,fog:245,pixels:1920*1080},
 balanced:{radius:4,grass:20,plants:78,near:1,mid:2,dpr:2,sampling:1,msaa:true,shadow:1024,fog:445,pixels:2560*1440},
 high:{radius:6,grass:26,plants:104,near:1,mid:3,dpr:2.5,sampling:1.25,msaa:true,shadow:2048,fog:660,pixels:3840*2160}
};
let quality=qualitys.balanced,seed=924,epoch=1,time=0,hour=8.1;
const v3=(x=0,y=0,z=0)=>[x,y,z],sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)},add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s);
function matMul(a,b){let r=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[j*4+i]+=a[k*4+i]*b[j*4+k];return r}function view(eye,f,r,u){return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1])}function perspective(fov,aspect,n,f){let t=1/Math.tan(fov/2);return new Float32Array([t/aspect,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}function ortho(s,n,f){return new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
function program(v,f){let p=gl.createProgram();for(let [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));let loc={};return {p,loc,use(){gl.useProgram(p)},u(n,v){let l=n in loc?loc[n]:loc[n]=gl.getUniformLocation(p,n);if(l===null)return;if(typeof v==='number')gl.uniform1f(l,v);else if(v.length===24)gl.uniform4fv(l,v);else if(v.length>=16)gl.uniformMatrix4fv(l,false,v);else if(v.length===3)gl.uniform3fv(l,v)},i(n,v){let l=n in loc?loc[n]:loc[n]=gl.getUniformLocation(p,n);if(l!==null)gl.uniform1i(l,v)}}}
let progs;const warnings=[];function optionalProgram(name,v,f){try{return program(v,f)}catch(e){warnings.push(name);console.warn(name,e);return null}}try{progs={world:program(Shaders.worldVS,Shaders.worldFS),shadow:optionalProgram('shadows',Shaders.worldVS,Shaders.shadowFS),sky:program(Shaders.skyVS,Shaders.skyFS),water:program(Shaders.waterVS,Shaders.waterFS),weather:optionalProgram('weather',Shaders.skyVS,Shaders.weatherFS),fauna:optionalProgram('wildlife',Shaders.faunaVS,Shaders.faunaFS)}}catch(e){$('error').hidden=false;$('error').textContent=e.message;throw e}
const collection=Inventory.state(),collectionUI=Inventory.ui(collection);
const minimap=Minimap.create($('minimap'),$('mapArrow'),W);
let inventoryOpen=false,lastAim=-1,aimTarget=null;
const meadow=createMeadow(gl,W,collection.hidden);
function uploadModel(a){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);let packed=W.packTerrain(a);gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);return {b,radius:meshRadius(a),count:a.length/9,bytes:packed.byteLength}}
const meshBuffers=Geometry.library().map((a,i)=>{
 const model=uploadModel(a),lod=Geometry.distant(i);
 if(lod&&lod.length<a.length){
  model.distant=uploadModel(lod);
  model.bytes+=model.distant.bytes;
 }
 return model;
}),emptyVAO=gl.createVertexArray();
const aa=createAntialias(gl,optionalProgram,emptyVAO);
function attrs(b,water=false){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,water?24:20,0);gl.enableVertexAttribArray(2);if(water){gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,12);}else{gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,20,12);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,16);}}function mesh(a,indices,water=false){let vao=gl.createVertexArray(),b=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);attrs(b,water);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);gl.bindVertexArray(null);return {vao,b,ib,count:indices.length,bytes:a.byteLength+indices.byteLength}}
const birds=createBirds(gl,optionalProgram('birds',Shaders.birdVS,Shaders.birdFS));
const aquatic=createAquatic(gl,optionalProgram('schools',Shaders.fishVS,Shaders.fishFS));
const avatar=Avatar.create(gl),cameraView=createView(),compass=createCompass($('tape'),$('heading'));
$('outfit').onchange=()=>avatar.equip($('outfit').value);
$('outfit').onchange();
const groundAtlas=createGroundAtlas(gl);
const propsRenderer=createPropRenderer(gl,meshBuffers,attrs,collection.hidden);
const cameraFrustum=makeFrustum(),lightFrustum=makeFrustum();
function free(m){if(!m)return;gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.b);if(m.ib)gl.deleteBuffer(m.ib)}function freeChunk(c){groundAtlas.remove(c);free(c.terrain);free(c.water);}
let chunks=new Map(),pending=new Map(),wanted=new Map(),queue=[],workers=[],results=[],lastCenter='',ready=false,failed=false;const key=(x,z)=>x+','+z;
function workerPool(){let n=Math.max(1,Math.min((navigator.deviceMemory||8)<=4?1:3,(navigator.hardwareConcurrency||4)-1));for(let i=0;i<n;i++){let w=new Worker(window.VERDANT_WORKER_URL||'src/chunk-worker.js');let slot={w,busy:false};w.onmessage=e=>{slot.busy=false;let d=e.data,k=key(d.cx,d.cz);if(d.epoch===epoch){if(wanted.has(k))results.push(d);else pending.delete(k)}pump()};w.onerror=e=>{failed=true;$('status').textContent='Terrain worker error: '+e.message;$('error').hidden=false;$('error').textContent='Terrain generation failed. Start via the supplied local server. '+e.message};workers.push(slot)}}
function pump(){if(document.hidden)return;for(let s of workers){if(s.busy||results.length+workers.filter(w=>w.busy).length>=5)continue;while(queue.length){let j=queue.shift(),k=key(j.cx,j.cz),want=wanted.get(k);if(want!==j.lod||pending.has(k)||chunks.get(k)?.lod===j.lod)continue;s.busy=true;pending.set(k,j.lod);s.w.postMessage({...j,seed,epoch});break}}}
const wake=makeWake(),coastStart=new URLSearchParams(location.search).has('coast');
let immersion=0;
let player={depth:0,wading:false,vx:0,vz:0,swim:false,x:17,z:75,y:0,vy:0,yaw:1.23,pitch:-.10,ground:false},keys=new Set(),active=false,travel=0,speed=0;function resetPos(){const coast=coastStart&&seed===924;player.x=coast?-120:seed===924?17:22;player.z=coast?-60:75;player.y=Math.max(nearHeight(player.x,player.z),W.fields(player.x,player.z).water)+1.7;player.vy=0;player.yaw=coast?.78:seed===924?1.23:-.12;player.pitch=coast?-.24:seed===924?-.10:-.04;wake.clear();player.depth=0;player.wading=player.heldJump=false;travel=speed=player.vx=player.vz=0;player.ground=true;player.swim=false;avatar.reset(player.yaw);lastCenter=''}
function stream(force=false){let cx=Math.floor(player.x/SIZE),cz=Math.floor(player.z/SIZE),c=key(cx,cz);if(c===lastCenter&&!force)return;lastCenter=c;wanted.clear();queue=[];for(let z=-quality.radius;z<=quality.radius;z++)for(let x=-quality.radius;x<=quality.radius;x++){let d=Math.max(Math.abs(x),Math.abs(z));if(Math.hypot(x,z)>quality.radius+.5)continue;let lod=d<=quality.near?0:d<=quality.mid?1:2,k=key(cx+x,cz+z);wanted.set(k,lod);if(chunks.get(k)?.lod!==lod&&!pending.has(k))queue.push({cx:cx+x,cz:cz+z,lod,priority:x*x+z*z})}queue.sort((a,b)=>a.priority-b.priority);results=results.filter(d=>{let k=key(d.cx,d.cz);if(wanted.has(k))return true;pending.delete(k);return false});for(let [k,ch] of chunks)if(!wanted.has(k)){freeChunk(ch);if(ch.ground)groundRevision++;chunks.delete(k)}pump()}
let groundRevision=0;
function upload(){let max=active?1:3,deadline=performance.now()+(active?3:8);while(results.length&&max--&&performance.now()<deadline){let d=results.shift(),k=key(d.cx,d.cz);if(d.epoch!==epoch)continue;pending.delete(k);if(!wanted.has(k))continue;let old=chunks.get(k);if(old)freeChunk(old);let props=d.instances.map((a,i)=>a.length?instanceData(a,i):null).filter(Boolean);groundAtlas.upload(d);let ch={hydro:d.hydro,ground:meadow.retain(d),cx:d.cx,cz:d.cz,lod:d.lod,terrain:mesh(d.verts,d.indices),water:d.waterIndices.length?mesh(d.water,d.waterIndices,true):null,props,colliders:d.colliders,hmin:d.hmin,hmax:d.hmax,cascades:d.cascadeCount||0};chunks.set(k,ch);if(ch.ground||old?.ground)groundRevision++;if(d.lod!==wanted.get(k))queue.push({cx:d.cx,cz:d.cz,lod:wanted.get(k),priority:0})}pump();let near=0,cx=Math.floor(player.x/SIZE),cz=Math.floor(player.z/SIZE);for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++)if(chunks.has(key(cx+x,cz+z)))near++;if(!ready&&near>=9){
 if(!active)player.y=Math.max(nearHeight(player.x,player.z),W.fields(player.x,player.z).water)+1.7;
 ready=true;$('start').disabled=false;$('start').textContent='Enter the world  →'}if(!active&&!failed)$('status').textContent=`${chunks.size} / ${wanted.size} regions · ${gl.drawingBufferWidth} × ${gl.drawingBufferHeight} · ${aa.mode()}${warnings.length?' · reduced effects: '+warnings.join(', '):''}`;}
function restart(){meadow.clear();const nextSeed=(Number($('seed').value)||0)|0;if(nextSeed!==seed){collection.reset();collectionUI.refresh();}seed=nextSeed;clearAim();W.setSeed(seed);epoch++;for(let c of chunks.values())freeChunk(c);chunks.clear();pending.clear();results=[];queue=[];ready=false;$('start').disabled=true;$('start').textContent='Generating landscape…';resetPos();stream(true)}
// One comparison texture, two square viewports. The two projections share
// a light basis and depth range, so a single varying suffices for both.
const shadowWidths=[24,128],shadowDepth=360;
let shadow={size:0,tex:null,fbo:null};
function setupShadow(requested){
 const size=progs.shadow?requested:0;
 if(shadow.tex)gl.deleteTexture(shadow.tex);
 if(shadow.fbo)gl.deleteFramebuffer(shadow.fbo);
 const tex=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size*2||1,size||1,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 const fbo=size?gl.createFramebuffer():null;
 shadow={requested,size,tex,fbo,centers:[],matrices:[],active:false};
 if(!size)return;
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const ok=fbo&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 if(!ok){
  setupShadow(size>1024?1024:0);
  shadow.requested=requested;
 }
}
let plan;
function resize(){
 if(document.hidden)return;
 plan=renderPlan(innerWidth,innerHeight,devicePixelRatio||1,quality,aa.limit,aa.maxSamples,navigator.deviceMemory||4);
 const {width,height}=plan;
 if(!shadow.tex||shadow.requested!==plan.shadow)setupShadow(plan.shadow);
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
 aa.resize(gl.drawingBufferWidth,gl.drawingBufferHeight,plan.msaa);
}
window.addEventListener('resize',resize);
$('quality').onchange=()=>{
 meadow.clear();propsRenderer.trim();quality=qualitys[$('quality').value];
 resize();stream(true);
};
$('seed').onchange=restart;
let dragLook=false,dragging=false;
function clearAim(){aimTarget=null;lastAim=-1;collectionUI.prompt(null);}
function resetInputs(){keys.clear();dragging=false;touch.reset();}
function pause(){
 if(inventoryOpen){
  inventoryOpen=false;document.body.classList.remove('inventory-open');collectionUI.show(false);
 }
 clearAim();quietAmbience();active=false;resetInputs();
 $('overlay').classList.remove('closed');
 $('start').textContent=ready?'Continue exploring  →':'Generating landscape…';
 if(document.pointerLockElement)document.exitPointerLock();
}
function enableDrag(){dragLook=true;}
function resume(){
 resetInputs();active=true;dragLook=false;canvas.focus();
 if(touch.enabled)return;
 try{
  if(canvas.requestPointerLock)canvas.requestPointerLock()?.catch(enableDrag);
  else enableDrag();
 }catch(e){enableDrag();}
}
$('start').onclick=()=>{
 if(!ready)return;
 startAmbience();$('overlay').classList.add('closed');resume();
};
function enterInventory(){
 if(!active||inventoryOpen)return;
 inventoryOpen=true;active=false;resetInputs();clearAim();quietAmbience();
 document.body.classList.add('inventory-open');collectionUI.show(true);
 if(document.pointerLockElement)document.exitPointerLock();
 $('closeInventory').focus();
}
function leaveInventory(){
 if(!inventoryOpen)return;
 inventoryOpen=false;document.body.classList.remove('inventory-open');collectionUI.show(false);resume();
}
$('closeInventory').onclick=leaveInventory;
function blockedPickup(eye,dir,t){
 for(let d=.16;d<t-.06;d+=.14){
  const x=eye[0]+dir[0]*d,y=eye[1]+dir[1]*d,z=eye[2]+dir[2]*d;
  if(y<nearHeight(x,z)-.025||collision(x,z,y-.03,.06))return true;
 }
 return false;
}
function currentPickup(eye,f){
 if(!active||inventoryOpen)return null;
 if(cameraView.third())return Inventory.nearbyMushroom(chunks,player,collection.hidden,blockedPickup);
 if(!f){
  f=[-Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch)];
  eye=[player.x,player.y+Math.sin(travel*1.5)*Math.min(speed*.004,.035),player.z];
 }
 return Inventory.target(chunks,eye,f,collection.hidden,blockedPickup);
}
function collect(){
 const target=currentPickup();
 if(!target){clearAim();return;}
 const drops=collection.pick(target,seed);
 if(!drops){collectionUI.notify('Inventory full');return;}
 groundRevision++;collectionUI.refresh();
 collectionUI.notify(drops.map(d=>'+'+d.count+' '+Inventory.items[d.item].name).join(' · '));
 clearAim();
}
function updatePickup(eye,f){
 if(!active||inventoryOpen){if(aimTarget)clearAim();return;}
 if(lastAim>=0&&time-lastAim<.06)return;
 lastAim=time;aimTarget=currentPickup(eye,f);
 collectionUI.prompt(aimTarget,seed);
}
function toggleCamera(){
 cameraView.toggle();clearAim();
 $('switchCamera').setAttribute('aria-pressed',String(!cameraView.third()));
 if(touch.enabled)collectionUI.notify(cameraView.third()?'Third person':'First person');
}
function look(dx,dy){
 const sensitivity=Number($('sens').value);
 player.yaw-=dx*sensitivity;
 player.pitch=W.clamp(player.pitch-dy*sensitivity,-1.49,1.49);
}
const weapons=Array.from($('loadout').querySelectorAll('button'));
function chooseWeapon(button){
 avatar.wield(button.dataset.weapon);
 for(const option of weapons)option.setAttribute('aria-pressed',String(option===button));
 if(active)collectionUI.notify(button.textContent);
}
for(const button of weapons)button.onclick=()=>chooseWeapon(button);
function attack(){if(active&&!inventoryOpen)avatar.attack();}
const touch=createTouchControls({
 canvas,playing:()=>active,look,interact:collect,attack,toggleCamera,zoom:cameraView.touchZoom,
 inventory(slot){collection.select(slot);enterInventory();},
 modeChanged(enabled){
  clearAim();dragging=false;
  if(enabled&&document.pointerLockElement===canvas)document.exitPointerLock();
  if(!enabled&&active)enableDrag();
 }
});
$('menuBtn').onclick=pause;
canvas.addEventListener('pointerdown',e=>{
 if(!active||touch.enabled)return;
 if(e.button===0)attack();
 if(dragLook){dragging=true;canvas.setPointerCapture?.(e.pointerId);}
});
canvas.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('pointercancel',()=>dragging=false);
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement!==canvas&&active&&!touch.enabled&&!dragLook&&!inventoryOpen)pause();
});
document.addEventListener('pointerlockerror',()=>{if(active&&!touch.enabled)enableDrag();});
document.addEventListener('mousemove',e=>{
 if(!active||touch.enabled||(document.pointerLockElement!==canvas&&!(dragLook&&dragging)))return;
 look(e.movementX*.002,e.movementY*.002);
});
document.addEventListener('keydown',e=>{
 if(e.code==='KeyI'){
  if(active||inventoryOpen){e.preventDefault();if(!e.repeat){if(inventoryOpen)leaveInventory();else enterInventory();}}
  return;
 }
 if(inventoryOpen){if(e.code==='Escape'){e.preventDefault();leaveInventory();}return;}
 if(e.code==='KeyX'&&active){
  if(!e.repeat)chooseWeapon(weapons[(weapons.findIndex(b=>b.dataset.weapon===avatar.weapon())+1)%weapons.length]);
  return;
 }
 if(e.code==='KeyF'&&active){e.preventDefault();if(!e.repeat)collectionUI.eat();return;}
 if(e.code==='KeyE'&&active){e.preventDefault();if(!e.repeat)collect();return;}
 if(active&&/^Digit[0-9]$/.test(e.code)){collection.select((Number(e.code.slice(-1))+9)%10);collectionUI.refresh();return;}
 if(e.code==='Escape'){pause();return;}
 if(e.code==='KeyH')$('hud').classList.toggle('hidden');
 if(e.code==='KeyR'&&active)resetPos();
 if(e.code==='F3'){e.preventDefault();if(!e.repeat)profile.toggle();}
 if(e.code==='KeyV'&&active&&!e.repeat)toggleCamera();
 if(active){
  keys.add(e.code);
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 }
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();if(active||inventoryOpen)pause();});
canvas.addEventListener('wheel',e=>{if(active){e.preventDefault();cameraView.scroll(e.deltaY);}},{passive:false});
function collision(x,z,feet,height=1.65){let cx=Math.floor(x/SIZE),cz=Math.floor(z/SIZE);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let c=chunks.get(key(cx+i,cz+j));if(!c)continue;let a=c.colliders;for(let k=0;k<a.length;k+=5){if(feet<a[k+3]+a[k+4]&&feet+height>a[k+3]&&Math.hypot(x-a[k],z-a[k+1])<a[k+2]+.25)return true}}return false}
function movement(dt){
 if(!active)return;
 const dx=touch.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const dz=touch.forward+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
 const l=Math.hypot(dx,dz)||1,run=keys.has('ShiftLeft')||keys.has('ShiftRight');
 const here=waterAt(player.x,player.z,time);
 const drag=here.ice?0:W.S(.08,1.4,here.depth);
 const target=Math.min(1,l)*(player.swim?(run?4.3:3.15):(run?9:5)*(1-.52*drag));
 const s=Math.sin(player.yaw),c=Math.cos(player.yaw),gain=1-Math.exp(-dt*(player.swim?4.6:10));
 const stride=player.swim?target:W.mix(speed,(dx||dz)?target:0,gain);
 const vx=(dx*c-dz*s)/l*stride,vz=(-dx*s-dz*c)/l*stride;
 const moveX=(player.swim?W.mix(player.vx,vx,gain):vx)*dt;
 const moveZ=(player.swim?W.mix(player.vz,vz,gain):vz)*dt;
 const feet=player.y-1.7,x0=player.x,z0=player.z;
 function pass(x,z){
  const floor=nearHeight(x,z);
  return floor-Math.max(here.floor,feet)<Math.max(.52,Math.hypot(moveX,moveZ)*1.25)&&!collision(x,z,feet);
 }
 if(pass(x0+moveX,z0))player.x+=moveX;
 if(pass(player.x,z0+moveZ))player.z+=moveZ;
 player.vx=(player.x-x0)/Math.max(.0001,dt);player.vz=(player.z-z0)/Math.max(.0001,dt);
 speed=Math.hypot(player.vx,player.vz);travel+=speed*dt;
 const next=speed?waterAt(player.x,player.z,time):here,impact=Math.max(0,-player.vy);
 waterMotion(player,next,dt,keys,speed*dt);
 wake.update(player,next,time,impact);
 stream();
}
function sunState(){let mode=$('timeMode').value;if(mode==='cycle'){if(active)hour=(hour+dtGlobal*24/(Number($('cycleLength').value)||720))%24;}else{let target={dawn:5.65,morning:8,noon:12,sunset:17.48,night:0}[mode];let diff=((target-hour+36)%24)-12;hour=(hour+diff*(1-Math.exp(-dtGlobal*2.0))+24)%24;if(Math.abs(diff)<.002)hour=target;}let a=(hour-6)/24*2*Math.PI,sun=norm([Math.cos(a),Math.sin(a)*.94,-.24]),moon=norm([-Math.cos(a),-Math.sin(a)*.87,.36]);let day=W.S(-.19,.24,sun[1]);return {sun,moon,day}}
let climate={cloud:.3,snow:0,wind:.35,fog:0},dtGlobal=0,frame=0,statTime=0,statFrames=0,last=performance.now();
function visible(c,eye,f){let x=c.cx*SIZE+SIZE/2-eye[0],z=c.cz*SIZE+SIZE/2-eye[2],d=Math.hypot(x,z);return d<200||x*f[0]+z*f[2]>-110&&d<quality.radius*SIZE+140}
function drawTerrain(m){gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)}
// Snap travel independently in light space. Relative deltas keep the grid
// stable as the sun turns, even many kilometres from the world origin.
function snapShadow(center,previous,right,up,pitch){
 const delta=sub(center,previous||center);
 function residual(axis){
  const d=dot(axis,delta);
  return mul(axis,d-Math.round(d/pitch)*pitch);
 }
 return sub(center,add(residual(right),residual(up)));
}
function drawShadow(sun){
 shadow.active=shadow.size>0&&sun[1]>.005;
 if(!shadow.active)return;
 const center=[player.x,player.y-.75,player.z],lf=mul(sun,-1);
 const lr=norm(cross(lf,[0,1,0])),lu=cross(lr,lf);
 const n=shadow.size;
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadow.fbo);
 gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
 // Offset the caster plane by its raster slope. Bumps painted onto the
 // receiver no longer move its shadow or lift thin objects off the ground.
 gl.enable(gl.POLYGON_OFFSET_FILL);
 const p=progs.shadow;
 p.use();p.i('groundGrid',4);p.u('time',time);p.u('eye',center);
 for(let i=0;i<2;i++){
  const width=shadowWidths[i];
  const snapped=snapShadow(center,shadow.centers[i],lr,lu,width/n);
  shadow.centers[i]=snapped;
  const le=add(snapped,mul(sun,shadowDepth/2));
  const vp=matMul(ortho(width/2,0,shadowDepth),view(le,lf,lr,lu));
  shadow.matrices[i]=vp;
  gl.viewport(i*n,0,n,n);
  // Allow for the wider near filter, especially on open, grazing slopes.
  gl.polygonOffset(i===0?4.25:2.7,2);
  p.u('vp',vp);p.i('instanced',0);p.u('wind',0);
  lightFrustum.update(vp);
  const casters=[];
  for(const c of chunks.values()){
   const x=(c.cx+.5)*SIZE,z=(c.cz+.5)*SIZE,y=(c.hmin+c.hmax)*.5;
   const radius=Math.hypot(SIZE*.707107,c.hmax-y);
   // Keep off-camera casters, including tall trees over a chunk boundary.
   if(!lightFrustum.intersects(x,y,z,radius+40))continue;
   casters.push(c);
   if(lightFrustum.intersects(x,y,z,radius))drawTerrain(c.terrain);
  }
  gl.polygonOffset(i===0?3.35:2.4,2);
  propsRenderer.draw(p,casters,lightFrustum,center,climate.wind,i===0?21:0,true);
  avatar.draw(p);
 }
 gl.disable(gl.POLYGON_OFFSET_FILL);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const shift=sub(shadow.centers[1],shadow.centers[0]);
 shadow.detail=[dot(shift,lr)/shadowWidths[0],dot(shift,lu)/shadowWidths[0],shadowWidths[1]/shadowWidths[0]];
}
function bindShadows(p){
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadow.tex);p.i('shadowTex',0);
 p.i('shadowOn',shadow.active?1:0);
 if(!shadow.active)return;
 p.u('lightVP',shadow.matrices[1]);
 p.u('detailUV',shadow.detail);
 p.u('shadowScale',[shadowWidths[0]/shadowDepth,shadowWidths[1]/shadowDepth,1/shadow.size]);
}
// Small deterministic wildlife populations; all individual flight motion is GPU-side.
let wildlife=[],wildlifeKey='';
function drawWildlife(vp,eye,day,fov){if(!progs.fauna)return;
 let cx=Math.floor(eye[0]/48),cz=Math.floor(eye[2]/48),k=seed+':'+cx+':'+cz+':'+quality.radius;
 if(immersion<1&&k!==wildlifeKey){wildlifeKey=k;wildlife=[];
 let radius=2;
 for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
 let a=cx+i,b=cz+j,x=(a+.15+W.hash(a,b,1301)*.7)*48,z=(b+.15+W.hash(a,b,1302)*.7)*48,field=W.fields(x,z),r=W.hash(a,b,1303),dry=field.water-field.h<.05;
 if(dry&&field.temp>.34&&field.wet>.40&&W.normal(x,z,2)[1]>.85){
 if(r<.70)wildlife.push({kind:1,p:[x,field.h+1.65,z],v:r,n:7});
 if(field.wet>.55&&r>.22)wildlife.push({kind:2,p:[x,field.h+1.8,z],v:r,n:12});if([6,7,25,28,29,30,39].includes(W.biome(field,x,z))&&r<.55)wildlife.push({kind:3,p:[x,field.h+.25,z],v:r,n:12});}
 }}
 let p=progs.fauna;p.use();p.u('vp',vp);p.u('time',time);p.u('daylight',day);p.u('pixelScale',gl.drawingBufferHeight/(2*Math.tan(fov/2)));gl.bindVertexArray(emptyVAO);gl.enable(gl.DEPTH_TEST);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
 if(immersion>.1&&player.swim&&player.depth>.22){
  p.i('kind',6);p.u('anchor',[player.x,player.y-.27,player.z]);
  p.u('variant',Math.min(2.9,player.depth+.24));p.u('fade',immersion*.82);
  gl.drawArrays(gl.POINTS,0,16);
 }
 const spray=wake.spray;
 if(time-spray.start<.62&&immersion<1){
  p.i('kind',5);p.u('anchor',spray.center);p.u('variant',spray.start);
  p.u('fade',Math.min(1,spray.strength*1.6)*(1-immersion));
  gl.drawArrays(gl.POINTS,0,Math.ceil(spray.strength*35));
 }
 if(immersion<.5)for(let a of wildlife){if(a.kind===2&&day>.38||a.kind!==2&&day<.03)continue;let dist=Math.hypot(eye[0]-a.p[0],eye[2]-a.p[2]),fade=1-W.S(30,47,dist);if(fade<.015)continue;p.u('fade',fade);p.i('kind',a.kind);p.u('anchor',a.p);p.u('variant',a.v);gl.drawArrays(gl.POINTS,0,quality===qualitys.low?Math.ceil(a.n*.65):a.n);}
 if(day>.15&&immersion<.5){
  p.i('kind',4);
  for(let a of meadow.petals){
   const d=Math.hypot(eye[0]-a.p[0],eye[2]-a.p[2]);
   if(d>16)continue;
   p.u('fade',(1-W.S(9,16,d))*day);p.u('anchor',a.p);p.u('variant',a.v);
   gl.drawArrays(gl.POINTS,0,quality===qualitys.low?4:10);
  }
 }
 gl.depthMask(true);gl.disable(gl.BLEND);
}

let climateTarget={...climate},lastWeather=-1;

let audio=null,audioFailed=false,lastAudio=-10;
function buildAudio(){
 if(audio||audioFailed)return;
 let C=window.AudioContext||window.webkitAudioContext;if(!C){audioFailed=true;return;}
 try{let ctx=new C(),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);let tracks=[],rate=16000,seconds=8,len=rate*seconds;
 for(let kind=0;kind<5;kind++){let b=ctx.createBuffer(1,len,rate),a=b.getChannelData(0),state=(0x6ac71+kind*84329)|0,lo=0,slow=0,phase=0;
 for(let i=0;i<len;i++){let t=i/rate;state=(Math.imul(state,1664525)+1013904223)|0;let white=(state>>>0)/2147483648-1;lo+=.045*(white-lo);slow+=.004*(white-slow);let sample=0;
 if(kind===0){sample=(lo*.9+slow*2.3)*(.65+.30*Math.sin(t*Math.PI*.5)+.05*Math.sin(t*2.1));}
 if(kind===1){let wave=.42+.58*(.5+.5*Math.sin(t*Math.PI*.5-1));sample=(lo*.8+white*.075+slow*2)*wave;}
 if(kind===2){let q=(t+.13)%2.4;let chirp=q% .21;let env=(q<.85?1:0)*Math.sin(Math.PI*Math.min(1,chirp/.21))**2;phase+=2*Math.PI*(2100+570*Math.sin(q*7)+300*Math.sin(chirp*33))/rate;sample=Math.sin(phase)*env*.13;}
 if(kind===3){let env=.5+.5*Math.sin(t*Math.PI*2*2.5);sample=(Math.sin(t*2*Math.PI*1430)+.38*Math.sin(t*2*Math.PI*1930))*env*.045+white*.008;}
 if(kind===4){let q=(t+.07)% .43;let env=Math.sin(Math.PI*Math.min(1,q/.16))**2*(q<.16?1:0);sample=(Math.sin(t*2*Math.PI*2810)+.3*Math.sin(t*2*Math.PI*3270))*env*.10;}
 let edge=Math.min(1,t/.07,(seconds-t)/.07);a[i]=sample*Math.max(0,edge);
 }let source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();source.buffer=b;source.loop=true;gain.gain.value=0;filter.type=kind===2||kind===3||kind===4?'highpass':'lowpass';filter.frequency.value=[520,980,1250,750,1600][kind];source.connect(filter);filter.connect(gain);gain.connect(master);source.start(0,kind*.53);tracks.push({source,gain,filter});}
 audio={ctx,master,tracks,bytes:len*4*tracks.length};}
 catch(e){audioFailed=true;console.warn('Ambient audio unavailable',e);}
}
function startAmbience(){buildAudio();if(audio)audio.ctx.resume().catch(()=>{});}
function quietAmbience(){if(audio){let t=audio.ctx.currentTime;audio.master.gain.cancelScheduledValues(t);audio.master.gain.setTargetAtTime(0,t,.12);}}
function updateAmbience(air,day){if(!audio||time-lastAudio<.22)return;lastAudio=time;let {ctx,master,tracks}=audio,t=ctx.currentTime,volume=Number($('ambience').value)/100;
 let s=air.sound,targets=[s[0]*(.42+.58*climate.wind),s[1]*(.78+.22*climate.wind),s[2]*day,s[3]*day,s[4]*(1-day)];
 for(let i=0;i<targets.length;i++)targets[i]=W.mix(targets[i],i===1?.68:i===0?.19:0,immersion);
 tracks[1].filter.frequency.setTargetAtTime(W.mix(980,225,immersion),t,.19);
 master.gain.setTargetAtTime(active&&!document.hidden?volume*.85:0,t,.25);for(let i=0;i<tracks.length;i++)tracks[i].gain.gain.setTargetAtTime(W.clamp(targets[i]),t,.6);
 tracks[0].filter.frequency.setTargetAtTime(W.mix(240+climate.wind*820,140,immersion),t,.38);
}

let air=W.atmosphere(player.x,player.z),airTarget=air,lastAir=-10;
function updateAir(){if(time-lastAir>.65){lastAir=time;airTarget=W.atmosphere(player.x,player.z);}let k=1-Math.exp(-dtGlobal*.65);air.name=airTarget.name;for(let key of ['range','mist','height','base','water','temp','wet'])air[key]=W.mix(air[key],airTarget[key],k);for(let key of ['tint','sound'])for(let j=0;j<air[key].length;j++)air[key][j]=W.mix(air[key][j],airTarget[key][j],k);}
function setAir(p,moon,eye,day){let dawn=1-W.S(.05,.62,Math.abs(day-.40)*1.8);let fogMist=air.mist*(1+climate.fog*1.4+dawn*.45);p.u('airTint',air.tint);p.u('moonDir',moon);p.u('mistParams',[fogMist,air.height,air.base]);p.u('underwater',immersion);}
function render(){
 if(time-lastWeather>.5){lastWeather=time;climateTarget=W.weather(player.x,player.z,time)}
 for(let k in climate)climate[k]=W.mix(climate[k],climateTarget[k],1-Math.exp(-dtGlobal*.65));
 updateAir();
 const fog=quality.fog*air.range*(1-climate.fog*.57);
 compass(player.yaw);
 if(active&&!$('hud').classList.contains('hidden'))minimap.update(player.x,player.z,player.yaw,seed);
 avatar.update(player,active?dtGlobal:0,nearHeight);
 const f=[-Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch)];
 const eye=cameraView.camera(player,f,dtGlobal);
 updatePickup(eye,f);
 const sea=waterAt(eye[0],eye[2],time);
 immersion=sea.depth>.025?W.S(-.045,.085,sea.level-eye[1]):0;
 const r=norm(cross(f,[0,1,0])),u=cross(r,f),aspect=gl.drawingBufferWidth/gl.drawingBufferHeight,fov=cameraView.fov()*Math.PI/180;
 const vp=matMul(perspective(fov,aspect,.12,1600),view(eye,f,r,u)),{sun,moon,day}=sunState();
 updateAmbience(air,day);drawShadow(sun);
 aa.begin();
 gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
 gl.clearColor(.2,.35,.4,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
 let p=progs.sky;p.use();setAir(p,moon,eye,day);p.u('right',r);p.u('up',u);p.u('forward',f);p.u('aspect',aspect);p.u('tanFov',Math.tan(fov/2));
 p.u('eye',eye);p.u('sun',sun);p.u('time',time);p.u('day',day);
 p.u('cloudiness',climate.cloud);p.u('snow',climate.snow);
 gl.bindVertexArray(emptyVAO);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);let visibleChunks=[...chunks.values()].filter(c=>visible(c,eye,f));
 p=progs.world;p.use();p.i('groundGrid',4);setAir(p,moon,eye,day);p.u('vp',vp);bindShadows(p);
 p.u('eye',eye);p.u('sun',sun);p.u('day',day);p.u('time',time);p.u('fogDist',fog);p.u('focalPixels',gl.drawingBufferHeight/(2*Math.tan(fov/2)));
 p.u('cloudiness',climate.cloud);
 p.u('feet',[player.x,player.y-1.7,player.z]);
 p.u('bootL',avatar.socket('footL'));p.u('bootR',avatar.socket('footR'));
 meadow.prepare(p,chunks,eye,quality.grass,groundRevision);
 p.i('instanced',0);p.u('wind',0);for(let c of visibleChunks)drawTerrain(c.terrain);
 cameraFrustum.update(vp);
 propsRenderer.draw(p,visibleChunks,cameraFrustum,eye,climate.wind,quality.plants,false);
 meadow.draw(p,eye,cameraFrustum,quality.grass,climate.wind);
 if(cameraView.visible())avatar.draw(p);
 if(immersion<1)birds.draw(vp,eye,day,sun);
 aquatic.draw(vp,eye,day,cameraFrustum);
 p=progs.water;p.use();bindShadows(p);setAir(p,moon,eye,day);p.u('vp',vp);
 p.u('eye',eye);p.u('sun',sun);p.u('day',day);p.u('time',time);p.u('fogDist',fog);
 p.u('cloudiness',climate.cloud);
 p.i('wakeOn',wake.active(time)?1:0);p.u('rings[0]',wake.rings);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
 for(let c of visibleChunks.slice().sort((a,b)=>Math.hypot(b.cx*SIZE+64-eye[0],b.cz*SIZE+64-eye[2])-Math.hypot(a.cx*SIZE+64-eye[0],a.cz*SIZE+64-eye[2])))if(c.water)drawTerrain(c.water);
 gl.depthMask(true);gl.disable(gl.BLEND);drawWildlife(vp,eye,day,fov);
 if(immersion<.5&&progs.weather&&climate.snow>.025){gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);p=progs.weather;p.use();p.u('time',time);p.u('snow',climate.snow);p.u('aspect',aspect);
 gl.bindVertexArray(emptyVAO);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND)
 }
 // A separate depth pass keeps the hand visible near walls and during zoom.
 if(!cameraView.third()){
  p=progs.world;p.use();p.i('shadowOn',0);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
  p.u('vp',matMul(perspective(1.28,aspect,.035,4),view(eye,f,r,u)));
  avatar.draw(p,new Float32Array([...r,0,...u,0,...mul(f,-1),0,...eye,1]),aspect);
 }
 aa.finish();gl.bindVertexArray(null);
}
function hud(){let f=W.fields(player.x,player.z),b=W.biome(f,player.x,player.z);$('biome').textContent=W.biomes[b][0];$('coords').textContent=`${Math.round(player.x)} E  /  ${Math.round(-player.z)} N  ·  ${player.swim?(player.depth>0?player.depth.toFixed(1)+" m deep":"Swimming"):Math.round(f.h)+" m elevation"} · ${climate.snow>.14?'Snow':climate.cloud>.55?'Cloudy':'Fair'} · ${air.name}`;$('distance').textContent=travel<1000?`${Math.round(travel)} m`:`${(travel/1000).toFixed(2)} km`;$('clock').textContent=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(hour%1*60)).padStart(2,'0')}
function memoryStats(){
 const targets=gl.drawingBufferWidth*gl.drawingBufferHeight*8+aa.bytes()+shadow.size**2*8;
 const terrain=[...chunks.values()].reduce((sum,c)=>sum+c.terrain.bytes+(c.water?.bytes||0),0);
 const models=meshBuffers.reduce((sum,m)=>sum+m.bytes,0)+avatar.bytes+birds.bytes+aquatic.bytes;
 const buffers=terrain+models+meadow.stats().instanceBytes+propsRenderer.stats().bufferBytes;
 const maps=groundAtlas.bytes+meadow.fixedBytes;
 return {targets,buffers,maps,estimatedBytes:targets+buffers+maps,budget:plan?.budget};
}
const profile=createProfile(gl,$('profile'),memoryStats);
let raf=0;function tick(now){raf=0;if(document.hidden)return;let elapsed=now-last;if(!active&&ready&&elapsed<32){raf=requestAnimationFrame(tick);return}let dt=Math.min(.05,elapsed/1000);last=now;dtGlobal=dt;time+=dt;frame++;profile.start(now);upload();movement(dt);render();profile.end();statFrames++;if(now-statTime>1000){$('fps').textContent=`${Math.round(statFrames*1000/(now-statTime))} FPS · ${chunks.size} regions`;statTime=now;statFrames=0;hud()}raf=requestAnimationFrame(tick)}document.addEventListener('visibilitychange',()=>{if(document.hidden){if(audio)audio.ctx.suspend().catch(()=>{});if(raf)cancelAnimationFrame(raf);raf=0;if(active||inventoryOpen)pause();
 profile.reset();aa.release();setupShadow(0);meadow.clear();propsRenderer.trim();
 }else{resize();last=performance.now();statTime=last;statFrames=0;pump();if(!raf)raf=requestAnimationFrame(tick);}});
window.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('error').hidden=false;$('error').textContent='The graphics context was lost. Reload the page or use a lower graphics preset.'});workerPool();W.setSeed(seed);resetPos();resize();stream(true);raf=requestAnimationFrame(tick);
// Read-only debug stats for testing, no game state changes.
window.verdantStats=()=>({shadows:{active:shadow.active,tile:shadow.size,bytes:shadow.size**2*8},minimap:minimap.stats(),inventory:{mushrooms:collection.count('mushroom'),items:collection.count(),berriesEaten:collection.eaten(),slots:collection.slots.map(s=>s&&({...s})),removed:collection.removed()},ready,active,seed,water:{swim:player.swim,wading:player.wading,depth:player.depth,immersion,...aquatic.stats()},memory:memoryStats(),birds:birds.count(),camera:cameraView.third()?'third':'first',avatar:{weapon:avatar.weapon(),attacking:avatar.attacking(),outfit:avatar.outfit,visible:cameraView.visible(),pose:avatar.state(),triangles:avatar.triangles},regions:chunks.size,wanted:wanted.size,cascades:[...chunks.values()].reduce((s,c)=>s+c.cascades,0),instances:[...chunks.values()].reduce((s,c)=>s+c.props.reduce((s,m)=>s+m.instances,0),0),hour,atmosphere:air.name,audioBytes:audio?.bytes||0,renderScale:gl.drawingBufferWidth/Math.max(1,innerWidth*(devicePixelRatio||1)),resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],antiAliasing:aa.mode(),queuedResults:results.length,sharedMeshBytes:meshBuffers.reduce((s,m)=>s+m.bytes,0),meadow:meadow.stats(),props:propsRenderer.stats(),geometryBytes:propsRenderer.stats().bufferBytes+meadow.stats().instanceBytes+[...chunks.values()].reduce((s,c)=>s+(c.hydro?.byteLength||0)+(c.ground?.bytes||0)+c.colliders.byteLength+c.terrain.bytes+(c.water?.bytes||0)+c.props.reduce((s,m)=>s+m.bytes,0),0),position:[player.x,player.y,player.z],biome:W.biomes[W.biome(W.fields(player.x,player.z),player.x,player.z)][0]});
