// The surface is sampled on the very same 48-cell triangles as the shore.
// Keep wave terms in sync with Shaders.swell. Heights are metres.
function waveHeight(x,z,t,level,depth,temp){
 if(temp<=.20||depth<=0)return 0;
 return (level>.2?.42:1)*W.S(0,2,depth)*W.S(.20,.27,temp)*
  (.102*Math.sin(.335*x+.193*z-1.43*t)+.054*Math.sin(-.186*x+.471*z-1.81*t)+
   .027*Math.sin(.67*x-.316*z-2.09*t));
}

function waterAt(x,z,t){
 const cx=Math.floor(x/128),cz=Math.floor(z/128),ch=chunks.get(key(cx,cz));
 const floor=nearHeight(x,z);
 if(ch?.lod===0&&!ch.hydro)return {floor,level:floor,depth:0,ice:false};
 if(!ch?.hydro){
  const f=W.fields(x,z),level=f.water+.035+waveHeight(x,z,t,f.water,f.water-floor,f.temp);
  return {floor,level,depth:Math.max(0,level-floor),ice:f.temp<=.20&&level>floor};
 }
 const u=(x-128*cx)*.375,v=(z-128*cz)*.375,i=Math.floor(u),j=Math.floor(v);
 const top=u-i+v-j<=1,s=top?1:-1,a=top?u-i:1-u+i,b=top?v-j:1-v+j;
 const k=j*49+i+(top?0:50),map=ch.hydro;
 let level=0,temp=0;
 for(let n=0;n<3;n++){
  const id=k+(n===0?0:n===1?s:49*s),weight=n===0?1-a-b:n===1?a:b;
  const base=map[id*2],heat=map[id*2+1];
  const h=ch.ground.samples[id*4];
  level+=weight*(base+.035+waveHeight(cx*128+id%49*8/3,cz*128+Math.floor(id/49)*8/3,t,base,base-h,heat));
  temp+=weight*heat;
 }
 const depth=Math.max(0,level-floor);
 return {level,floor,depth,ice:temp<=.20&&depth>0};
}

// A damped surface spring keeps a swimmer afloat. Vertical controls have
// terminal speeds and lose thrust as the head approaches the surface.
function waterMotion(p,sample,dt,keys,step){
 const {floor,level,ice,depth}=sample;
 const feet=p.y-1.7,oldSwim=p.swim;
 const wet=!ice&&depth>.035&&feet<level;
 p.swim=wet&&depth>(oldSwim?1.22:1.41)&&feet<level-.48;
 p.depth=wet?level-p.y:0;
 p.wading=wet&&!p.swim;
 const space=keys.has('Space');
 if(p.swim){
  const target=level+.36+.14*Math.min(1,Math.hypot(p.vx,p.vz)/3);
  const dive=keys.has('KeyQ')&&!space&&depth>1.65;
  const desired=dive?-2.9:W.clamp((target-p.y)*3.7,-3.5,space?4.1:1.12);
  p.vy+=(desired-p.vy)*(1-Math.exp(-dt*(dive?5:7.8)));
  p.y+=p.vy*dt;
  const bottom=floor+1.7;
  if(p.y<bottom){p.y=bottom;p.vy=Math.max(p.vy,0)}
  p.ground=false;
  p.depth=level-p.y;
 }else{
  const ground=(ice?Math.max(level,floor):floor)+1.7;
  if(space&&!p.heldJump&&p.ground){p.vy=6.5-(wet?2.1:0);p.ground=false}
  p.vy-=dt*18;
  p.y+=p.vy*dt;
  const stepDown=p.ground&&p.vy<=0?Math.min(.36,step*1.25+.008):0;
  if(p.y<=ground+stepDown){p.y=ground;p.vy=0;p.ground=true}else p.ground=false;
 }
 p.heldJump=space;
}

function makeWake(){
 const rings=new Float32Array(24),spray={center:[0,0,0],start:-10,strength:0};
 let cursor=0,last=-10,wet=false;
 function clear(){rings.fill(0);spray.start=-10;cursor=0;last=-10;wet=false}
 function update(p,sample,t,impact){
  const contact=!sample.ice&&sample.depth>.05&&p.y-1.7<sample.level&&p.y>sample.level-.32;
  const speed=Math.hypot(p.vx,p.vz);
  if(contact&&(!wet||speed>.4&&t-last>.24||p.swim&&t-last>.83)){
   const strength=!wet?W.clamp(.48+impact*.09,.48,1.45):W.clamp(.17+speed*.105,.14,.74);
   if(strength>.25&&t-spray.start>.36){
    spray.center=[p.x,sample.level,p.z];spray.start=t; spray.strength=strength;
   }
   rings.set([p.x,p.z,t,strength],cursor);
   cursor=(cursor+4)%rings.length;last=t;
  }
  wet=contact;
 }
 return {clear,update,rings,spray,active:t=>t-last<1.65};
}
