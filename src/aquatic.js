// Local +Z faces forward. The last component selects scales, fins or markings.
function swimmerMesh(ray){
 const data=[];
 function tri(a,b,c,shade,part=0){
  for(const p of [a,b,c])data.push(...p,shade,part);
 }
 function quad(a,b,c,d,shade,part){
  tri(a,b,c,shade,part);tri(a,c,d,shade,part);
 }
 if(ray){
  for(const s of [-1,1]){
   const nose=[0,.02,.54],tail=[0,0,-.4],back=[0,.13,.05],belly=[0,-.085,.12];
   const front=[s*.34,.014,.29],side=[s*.89,.04,-.18],rear=[s*.31,0,-.23];
   tri(nose,back,front,1.2);tri(back,front,rear,1);tri(back,rear,tail,.85);
   tri(front,side,rear,.83);tri(nose,front,belly,.72,2);
   tri(front,rear,belly,.76,2);tri(belly,rear,tail,.72,2);
   tri([s*.12,.043,.4],[s*.21,.01,.36],[s*.23,.06,.61],.96);
   tri([s*.16,.078,.19],[s*.23,.065,.12],[s*.22,.056,.24],.93,2);
   tri([s*.34,.023,.07],[s*.41,.026,.11],[s*.4,.026,.015],.87,2);
   tri([s*.055,.018,-.32],[0,.02,-1.28],[0,-.03,-.31],.67);
  }
 }else{
  let last;
  for(const [z,h,w] of [[-.22,.025,.019],[-.085,.104,.054],[-.04,.116,.064],[.09,.104,.055],[.14,.089,.043],[.24,.016,.014]]){
   const ring=[[0,h,z],[w,.012,z],[0,-h*.86,z],[-w,.012,z]];
   if(last)for(let i=0;i<4;i++){
    const j=(i+1)%4;
    quad(last[i],last[j],ring[j],ring[i],i===0||i===3?1.08:.76,z===-.04||z===.14?2:0);
   }
   last=ring;
  }
  for(const s of [-1,1]){
   tri([0,0,-.19],[0,s*.109,-.354],[0,0,-.303],1.05,1);
   tri([s*.05,0,.08],[s*.056,0,-.033],[s*.142,-.06,-.055],.94,1);
   quad([s*.044,.012,.136],[s*.042,.039,.147],[s*.036,.026,.18],[s*.037,.006,.17],.15,3);
  }
  tri([0,.085,.096],[0,.158,-.094],[0,.064,-.15],.98,1);
 }
 return new Float32Array(data);
}

Shaders.fishVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec2 paint;
uniform mat4 vp;
uniform vec3 anchor,eye;
uniform float time,phase,day;
uniform int kind;
out vec3 color;
void main(){
 float id=float(gl_InstanceID),seed=phase*6.283+id*1.61;
 bool ray=kind==1;
 float angle=phase*31.+time*(ray?.49:.58+.23*phase)+id*.38;
 float radius=ray?1.26:1.33+.42*sin(seed+time*.58);
 vec2 radial=vec2(cos(angle),sin(angle));
 vec3 center=anchor+vec3(radial.x*radius,.24*sin(seed+time*1.17),radial.y*radius);
 vec3 q=pos;
 if(ray){
  q.y+=pow(abs(q.x),1.6)*.46*sin(3.1*time+phase+abs(q.x)*2.);
  q.x+=.16*sin(time*3.+q.z*4.)*max(0.,-q.z);
 }else{
  q.x+=sin(time*10.+seed+q.z*7.)*(.012+.13*max(-q.z,0.));
  q*=.86+.21*cos(seed);
 }
 q*=1.-smoothstep(15.,22.,distance(eye,anchor));
 vec3 p=center+vec3(radial.x*q.x-radial.y*q.z,q.y,radial.y*q.x+radial.x*q.z);
 vec3 scales=ray?vec3(.12,.24,.39):phase<.34?vec3(1.,.34,.052):
             phase<.67?vec3(.055,.53,.86):vec3(1.,.73,.087);
 if(paint.y==1.)scales=vec3(1.,.61,.065);
 if(paint.y==2.)scales=vec3(.92,1.,.95);
 if(paint.y==3.)scales=vec3(.02);
 float light=.91+.16*sin(p.x*4.+p.z*3.+time*2.);
 color=scales*light*paint.x*(.18+.82*day);
 float d=distance(eye,p);
 color=mix(color,vec3(.05,.39,.46)*(.19+.81*day),1.-exp(-.083*d));
 gl_Position=vp*vec4(p,1.);
}`;
Shaders.fishFS=`#version 300 es
precision highp float;
in vec3 color;
out vec4 frag;
void main(){frag=vec4(color,1.);}`;

// The entire orbit fits inside the nine vertices around an 8 m grid point.
// Check their extremes once when streaming, allowing for the wave trough.
function habitats(cx,cz,sample){
 const groups=[];
 for(let z=cz-3;z<=cz+3;z++)for(let x=cx-3;x<=cx+3;x++){
  const phase=W.hash(x,z,444);
  if(phase>.74)continue;
  const X=x*8,Z=z*8;
  let high=-Infinity,low=Infinity;
  for(let j=-1;j<=1&&low-high>=1.28;j++)for(let i=-1;i<=1;i++){
   const sea=sample(X+i*8/3,Z+j*8/3,0);
   low=Math.min(low,sea.ice?-Infinity:sea.level-.38);
   high=Math.max(high,sea.floor);
   if(low-high<1.28)break;
  }
  if(low-high<1.28)continue;
  const ray=low<.2&&low-high>2.8&&W.hash(x,z,445)<.22;
  const y=low-.62-Math.min(3,low-high-1.28)*W.hash(x,z,446);
  groups.push({anchor:[X,y,Z],phase:phase/.74,ray,count:ray?1:5+Math.floor(phase*4)});
 }
 return groups;
}

function createAquatic(gl,p){
 let bytes=0,fish=0,rays=0,groups=[],last='';
 function model(ray){
  const vao=gl.createVertexArray(),data=swimmerMesh(ray);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3-i,gl.FLOAT,false,20,12*i);
  }
  gl.bindVertexArray(null);bytes+=data.byteLength;
  return {vao,size:data.length/5};
 }
 const models=p?[model(false),model(true)]:[];
 function draw(vp,eye,day,frustum){
  if(!p)return;
  const x=Math.round(eye[0]/8),z=Math.round(eye[2]/8);
  const stamp=x+','+z+','+groundRevision+','+epoch;
  if(last!==stamp){
   groups=habitats(x,z,waterAt);last=stamp;
  }
  fish=rays=0;
  for(const g of groups){
   const [a,b,c]=g.anchor;
   if((a-eye[0])**2+(b-eye[1])**2+(c-eye[2])**2>=22*22||!frustum.intersects(a,b,c,2.7))continue;
   if(!fish&&!rays){p.use();p.u('vp',vp);p.u('eye',eye);p.u('day',day);p.u('time',time)}
   if(g.ray)rays++;else fish+=g.count;
   const model=models[+g.ray];
   p.u('anchor',g.anchor);p.u('phase',g.phase);p.i('kind',+g.ray);
   gl.bindVertexArray(model.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,model.size,g.count);
  }
 }
 return {draw,bytes,stats:()=>({fish,rays})};
}
