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
 let third=true,distance=3.05,zoom=3.05,show=true;
 const updateHUD=()=>document.body.classList.toggle('third',third);
 updateHUD();
 function toggle(){third=!third;updateHUD()}
 function scroll(d){if(third)zoom=W.clamp(zoom+Math.sign(d)*.28,2.04,5.3)}
 function camera(p,f,dt){
  const first=[p.x,p.y+(active?Math.sin(travel*1.5)*Math.min(speed*.004,.035):0),p.z];
  if(!third){show=false;return first}
  const focus=[p.x,p.y-(p.swim?.04:.48),p.z];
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
  return show?sub(focus,mul(f,distance)):first;
 }
 return {camera,toggle,scroll,third:()=>third,visible:()=>show};
}
