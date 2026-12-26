// Bearing increases clockwise. Repeat the scale past north in both directions
// so wrapping the angle never exposes the ends of the tape.
function bearing(yaw){return ((-yaw*180/Math.PI)%360+360)%360}
function createCompass(tape,label){
 const names=['N','NE','E','SE','S','SW','W','NW'];
 const scale=3.4;
 for(let d=-90;d<=450;d+=5){
  const tick=document.createElement('i');
  tick.style.left=d*scale+'px';
  if(d%45===0){
   tick.className=d%90?'intercardinal':d%360?'cardinal':'cardinal north';
   tick.textContent=names[((d+360)%360)/45];
  }else if(d%15===0)tick.className='long';
  tape.append(tick);
 }
 let last;
 return yaw=>{
  const deg=bearing(yaw);
  if(deg===last)return;
  tape.style.transform='translate3d('+(-deg*scale)+'px,0,0)';
  const degrees=Math.round(deg)%360;
  if(degrees!==Math.round(last)%360)label.textContent=String(degrees).padStart(3,'0')+'°';
  last=deg;
 };
}

function nearHeight(x,z){
 const cx=Math.floor(x/128),cz=Math.floor(z/128),s=chunks.get(key(cx,cz))?.ground?.samples;
 if(!s)return W.height(x,z);
 const u=(x-cx*128)*.375,v=(z-cz*128)*.375;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 const top=a+b<=1,k=4*(j*49+i+(top?0:50)),t=top?4:-4;
 return s[k]+(s[k+t]-s[k])*(top?a:1-a)+(s[k+t*49]-s[k])*(top?b:1-b);
}
function createView(){
 let focusDrop=.48,third=true,distance=3.05,zoom=3.05,show=true;
 let fov=75,desiredFov=75;
 const updateHUD=()=>document.body.classList.toggle('third',third);
 updateHUD();
 function toggle(){third=!third;updateHUD()}
 function scroll(d){if(third)zoom=W.clamp(zoom+Math.sign(d)*.28,2.04,5.3)}
 function touchZoom(delta){
  if(third)scroll(delta);
  else desiredFov=W.clamp(desiredFov+delta*6,39,93);
 }
 function camera(p,f,dt){
  fov=W.mix(fov,desiredFov,1-Math.exp(-dt*14));
  const first=[p.x,p.y+(active?Math.sin(travel*1.5)*Math.min(speed*.004,.035):0),p.z];
  if(!third){show=false;return first}
  focusDrop=W.mix(focusDrop,p.swim?.14:.48,1-Math.exp(-dt*10));
  const focus=[p.x,p.y-focusDrop,p.z];
  // Stop the boom before terrain, trunks, boulders and pillars. Ease back
  // to the preferred distance once the camera clears the obstruction.
  let limit=zoom;
  for(let d=.32;d<=zoom+.15;d+=.15){
   const x=p.x-f[0]*d,y=focus[1]-f[1]*d,z=p.z-f[2]*d;
   if(y<nearHeight(x,z)+.22||collision(x,z,y-.14,.28)){
    limit=Math.max(0,d-.24);break;
   }
  }
  distance=Math.min(limit,distance+(limit-distance)*(1-Math.exp(-dt*8)));
  show=distance>(show?.78:.94);
  if(!show)return first;
  const eye=sub(focus,mul(f,distance));
  if(p.swim){
   const sea=waterAt(eye[0],eye[2],time);
   if(sea.depth>.2){
    const above=Math.max(eye[1],sea.level+.19);
    const below=Math.max(sea.floor+.22,Math.min(eye[1],sea.level-.22));
    eye[1]=W.mix(above,below,W.S(-.09,.52,p.depth));
   }
  }
  return eye;
 }
 return {camera,toggle,scroll,touchZoom,fov:()=>third?75:fov,third:()=>third,visible:()=>show};
}

// Opt in only. Never wait on a timer query in the render loop.
function createProfile(gl,out,memory){
 let enabled=false,ext,query,pending=false,gpu=null,last=0,started=0;
 const intervals=[];
 function toggle(){
  enabled=!enabled;out.hidden=!enabled;last=0;intervals.length=0;gpu=null;
  if(enabled){
   out.textContent='Sampling frames…';
   ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   if(ext)query=gl.createQuery();
  }else if(query){gl.deleteQuery(query);query=null;pending=false}
 }
 function start(now){
  if(!enabled)return;
  if(last&&now>last)intervals.push(now-last);
  if(!last)started=now;
  last=now;
  if(query&&pending&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
   gpu=gl.getParameter(ext.GPU_DISJOINT_EXT)?null:gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
   pending=false;
  }
  if(query&&!pending)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
 }
 function end(){
  if(!enabled)return;
  if(query&&!pending){gl.endQuery(ext.TIME_ELAPSED_EXT);pending=true}
  if(last-started<1000||!intervals.length)return;
  intervals.sort((a,b)=>a-b);
  const m=memory(),mb=n=>(n/1048576).toFixed(1);
  const pct=q=>intervals[Math.ceil(q*intervals.length)-1].toFixed(1);
  out.textContent='Frame  '+pct(.5)+' ms  ·  p95 '+pct(.95)+' ms\nGPU  '+(gpu===null?'timer unavailable':gpu.toFixed(1)+' ms')+
   '\nGraphics est.  '+mb(m.estimatedBytes)+' / '+mb(m.budget)+' MiB\nTargets  '+mb(m.targets)+' MiB  ·  '+aa.mode();
  started=last;intervals.length=0;
 }
 return {start,end,toggle,reset(){last=0;intervals.length=0}};
}
