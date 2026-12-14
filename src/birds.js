// A shared three-dimensional kite, in metres. +Z is the direction of
// travel. The second wing hinge flexes behind the shoulder on each stroke.
function birdMesh(){
 const vertices=[];
 const ink=0x202335,slate=0x394257,rust=0xb7653d,honey=0xe2aa64,cream=0xf5e6ca;
 function tri(a,b,c,color,wing=0){
  for(const p of [a,b,c])vertices.push(...p,(color>>16)/255,((color>>8)&255)/255,(color&255)/255,wing);
 }
 function quad(a,b,c,d,color,wing=0){tri(a,b,c,color,wing);tri(a,c,d,color,wing)}
 function body(rows){
  let last;
  for(const [z,y,w,h,back,belly] of rows){
   const ring=[];
   for(let k=0;k<8;k++){
    const a=k*Math.PI/4;
    ring.push([w*Math.sin(a),y+h*Math.cos(a),z]);
   }
   if(last)for(let k=0;k<8;k++)quad(last[k],ring[k],ring[(k+1)%8],last[(k+1)%8],k>=2&&k<6?belly:back);
   last=ring;
  }
 }
 body([[-.36,0,.012,.014,ink,ink],[-.17,.008,.085,.075,slate,rust],
  [.045,0,.115,.108,rust,honey],[.174,.022,.083,.082,slate,cream],
  [.24,.061,.074,.075,cream,cream],[.305,.056,.049,.042,cream,cream],
  [.382,.038,0,0,ink,honey]]);
 for(const s of [-1,1]){
  const a=[s*.055,.022,.114],b=[s*.071,.012,-.185],
   c=[s*.46,.045,.112],d=[s*.43,.018,-.22],e=[s*.69,.024,.048],f=[s*.66,.008,-.2];
  quad(a,b,d,c,rust,1);quad(c,d,f,e,slate,1);
  quad(a,c,[s*.48,.016,0],[s*.07,-.008,.027],honey,1);
  quad([s*.17,.015,-.076],[s*.45,.018,-.134],[s*.63,.02,-.113],[s*.42,.026,-.024],cream,1);
  for(let k=0;k<6;k++){
   const z=.05-.044*k,l=.99-.011*k*k;
   quad([s*.58,.018,z],[s*l,0,z-.12-.015*k],[s*(l-.032),0,z-.162-.014*k],
    [s*.58,.02,z-.064],k%2?ink:slate,1);
  }
  tri([s*.045,0,-.18],[s*.184,.014,-.51],[0,.026,-.384],rust,2);
  tri([s*.045,0,-.18],[s*.184,.014,-.51],[s*.13,0,-.26],ink,2);
  tri([s*.069,.066,.206],[s*.071,.073,.269],[s*.067,.045,.273],ink);
 }
 return new Float32Array(vertices);
}

Shaders.birdVS=`#version 300 es
precision highp float;
layout(location=0)in vec3 p;
layout(location=1)in vec3 color;
layout(location=2)in float part;
uniform mat4 vp;
uniform vec3 anchor,eye,sun;
uniform float variant,time,daylight;
out vec3 plumage;
out float haze;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 float i=float(gl_InstanceID),seed=variant*6.283185;
 float lane=ceil(i*.5),side=mod(i,2.)*2.-1.;
 float rate=.265+.055*sin(seed);
 float orbit=time*rate+seed-lane*.219;
 float r=20.+lane*side*2.3+1.7*sin(.64*time+i+seed);
 vec3 pos=anchor+vec3(r*cos(orbit),2.3*sin(orbit*2.+i*.3)+side*lane*.68,r*.84*sin(orbit));
 float glide=smoothstep(-.3,.48,sin(time*1.12+seed+i*.57));
 float phase=time*(14.8+.32*sin(i*3.))+i*3.+seed;
 float stroke=(1.-glide)*(.72*sin(phase)-.13)+.14;
 vec3 v=p;
 if(part==1.){
  float s=sign(p.x);
  float elbow=min(.43,abs(p.x)-.055);
  float tip=max(0.,abs(p.x)-.485);
  vec2 inner=turn(stroke)*vec2(elbow,0.);
  float flex=stroke-.16+(1.-glide)*.44*sin(phase-1.4);
  vec2 outer=turn(flex)*vec2(tip,p.y);
  v.xy=vec2(s*(.055+inner.x+outer.x),inner.y+outer.y);
  v.z+=tip*.092*cos(phase)*(1.-glide);
 }else if(part==2.)v.y+=.044*sin(orbit*4.+i);
 v*=.86+.19*cos(i*5.+seed);
 float bank=.28+.18*sin(orbit*2.+i*.35);
 v.xy=turn(bank)*v.xy;
 v.yz=turn(-.21*cos(orbit*2.+i*.3))*v.yz;
 v.xz=turn(atan(sin(orbit),.84*cos(orbit)))*v.xz;
 pos+=v;
 pos.y+=.076*cos(phase)*(1.-glide);
 gl_Position=vp*vec4(pos,1.);
 plumage=color*(.43+.49*daylight)*(.84+.16*sun.y);
 haze=smoothstep(14.,106.,distance(eye,pos));
}`;
Shaders.birdFS=`#version 300 es
precision highp float;
in vec3 plumage;
in float haze;
uniform float fade;
out vec4 frag;
void main(){frag=vec4(mix(plumage,vec3(.51,.64,.75),haze*.54),fade);}
`;
function createBirds(gl,program){
 const vao=gl.createVertexArray(),data=birdMesh();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12);
 }
 gl.bindVertexArray(null);
 let region='',flocks=[],visible=0;
 function draw(vp,eye,day,sun){
  visible=0;
  if(!program||day<.06)return;
  const cx=Math.floor(eye[0]/64),cz=Math.floor(eye[2]/64),id=[cx,cz,seed].join('/');
  if(id!==region){
   region=id;flocks=[];
   for(let j=cz-2;j<=cz+2;j++)for(let i=cx-2;i<=cx+2;i++){
    if(W.hash(i,j,1303)>.48)continue;
    const x=(i+.2+.6*W.hash(i,j,1301))*64,z=(j+.2+.6*W.hash(i,j,1302))*64;
    const field=W.fields(x,z),v=W.hash(i,j,1902);
    let y=Math.max(field.h,field.water);
    for(let k=0;k<8;k++){
     const a=k*Math.PI/4;
     y=Math.max(y,W.height(x+24*Math.cos(a),z+20*Math.sin(a)));
    }
    flocks.push({p:[x,y+12+v*8,z],v,n:3+2*Math.floor(3*v)});
   }
  }
  const p=program;
  p.use();p.u('vp',vp);p.u('time',time);p.u('eye',eye);p.u('sun',sun);p.u('daylight',day);
  gl.bindVertexArray(vao);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
  for(const flock of flocks){
   const dist=Math.hypot(...sub(eye,flock.p));
   const fade=(1-W.S(82,118,dist))*W.S(.06,.34,day);
   if(fade<.01||!cameraFrustum.intersects(...flock.p,32))continue;
   p.u('anchor',flock.p);p.u('variant',flock.v);p.u('fade',fade);
   const n=quality===qualitys.low?3:flock.n;
   gl.drawArraysInstanced(gl.TRIANGLES,0,data.length/7,n);visible+=n;
  }
  gl.disable(gl.BLEND);
 }
 return {draw,bytes:data.byteLength,count:()=>visible};
}
