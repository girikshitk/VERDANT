// Normalized world-space planes for either the camera or the shadow camera.
// Testing a sphere instead of only its root keeps edge-crossing plants visible.
function makeFrustum(){
 const planes=new Float32Array(24);
 function update(m){
  let i=0;
  for(let axis=0;axis<3;axis++)for(let sign=-1;sign<=1;sign+=2){
   const x=m[3]+sign*m[axis],y=m[7]+sign*m[axis+4],z=m[11]+sign*m[axis+8];
   const length=Math.hypot(x,y,z)||1;
   planes[i++]=x/length;planes[i++]=y/length;planes[i++]=z/length;
   planes[i++]=(m[15]+sign*m[axis+12])/length;
  }
 }
 function intersects(x,y,z,radius){
  for(let i=0;i<24;i+=4)
   if(planes[i]*x+planes[i+1]*y+planes[i+2]*z+planes[i+3]<-radius)return false;
  return true;
 }
 return {update,intersects};
}

// Keep the packed transforms in the chunk. Read positions as floats but copy
// raw words, preserving every half-float bit in the scale, yaw and tint.
function instanceData(a,type){
 const words=new Uint32Array(a.buffer,a.byteOffset,a.byteLength/4);
 const xyz=new Float32Array(a.buffer,a.byteOffset,words.length);
 const halves=new Uint16Array(a.buffer,a.byteOffset,words.length*2);
 let max=0;
 for(let j=6;j<halves.length;j+=10)max=Math.max(max,halves[j],halves[j+1]);
 const scale=(1+(max&1023)/1024)*2**((max>>10)-15);
 return {type,xyz,words,scale,instances:words.length/5,bytes:a.byteLength};
}

function meshRadius(a){
 let max=0;
 for(let i=0;i<a.length;i+=9)max=Math.max(max,a[i]**2+a[i+1]**2+a[i+2]**2);
 return Math.sqrt(max)+.65; // allow for maximum gust displacement
}

// One staging array per model and detail level. Reuse them across frames
// and across camera passes, so cost scales with visible plants.
function createPropRenderer(gl,models,attrs){
 const groups=[];
 function group(model,count,type){
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);attrs(model.b);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  const sizes=[3,2,1,1],offsets=[0,12,16,18];
  for(let i=0;i<4;i++){
   gl.enableVertexAttribArray(i+3);
   gl.vertexAttribPointer(i+3,sizes[i],i===0?gl.FLOAT:gl.HALF_FLOAT,false,20,offsets[i]);
   gl.vertexAttribDivisor(i+3,1);
  }
  gl.bindVertexArray(null);
  const small=(type>=11&&type<=14)||(type>=24&&type<=32)||type===44||type===45;
  const tree=type<9||(type>=16&&type<=23)||type===49;
  const casts=type<11||(type>=16&&type<=23)||(type>=33&&!small&&type!==52);
  const g={vao,buffer,count,small,casts,wind:small?.34:tree?.10:0,
           words:new Uint32Array(320),used:0,bytes:0};
  groups.push(g);
  return g;
 }
 const batches=models.map((model,i)=>{
  const full=group(model,model.count,i);
  const core=Geometry.crownCounts[Geometry.names[i]];
  return {full,far:core?group(model,core,i):full};
 });
 function append(g,src,i){
  const offset=g.used;
  if(offset===g.words.length){
   const more=new Uint32Array(offset*2);
   more.set(g.words);g.words=more;
  }
  for(let k=0;k<5;k++)g.words[offset+k]=src[i+k];
  g.used+=5;
 }
 let submitted=0;
 function draw(p,chunks,frustum,eye,wind,range,shadowPass){
  for(const g of groups)g.used=0;
  for(const c of chunks){
   for(const m of c.props){
    const {full,far}=batches[m.type];
    if(shadowPass&&!full.casts)continue;
    const radius=models[m.type].radius*m.scale;
    for(let i=0;i<m.words.length;i+=5){
     const x=m.xyz[i],y=m.xyz[i+1],z=m.xyz[i+2];
     const d2=(x-eye[0])**2+(z-eye[2])**2;
     if(full.small&&d2>=range*range)continue;
     if(!frustum.intersects(x,y,z,radius))continue;
     const detail=!shadowPass&&c.lod===0&&d2<100*100;
     append(detail?full:far,m.words,i);
    }
   }
  }
  p.i('instanced',1);
  let total=0;
  for(const g of groups){
   if(!g.used)continue;
   gl.bindVertexArray(g.vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
   gl.bufferData(gl.ARRAY_BUFFER,g.words,gl.STREAM_DRAW,0,g.used);
   g.bytes=g.used*4;
   p.u('wind',wind*g.wind);
   p.u('plantRange',g.small?range:0);
   gl.drawArraysInstanced(gl.TRIANGLES,0,g.count,g.used/5);
   total+=g.used/5;
  }
  if(!shadowPass)submitted=total;
 }
 function stats(){
  return {submitted,stagingBytes:groups.reduce((s,g)=>s+g.words.byteLength,0),
   bufferBytes:groups.reduce((s,g)=>s+g.bytes,0)};
 }
 return {draw,stats};
}
