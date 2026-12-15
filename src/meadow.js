// Ground cover lives in a small ring around the player. All roots stay in world
// space. A tile is built once on entry and discarded when it leaves the ring.
function createMeadow(gl, W, hidden=()=>false) {
 const tileSize=8, mapSize=256, span=64, tiles=new Map();
 const petals=[];
 const map=new Uint8Array(mapSize*mapSize*2);
 let origin=[0,0,1/span], mapKey='', lastGrid='', drawn=0, bytes=0;
 function texture(unit,repeat){
  gl.activeTexture(gl.TEXTURE0+unit);
  const t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,repeat?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return t;
 }
 // A tile of tapered brush marks, stone chips and scattered petals. Separate
 // channels let the shader apply each motif only to the appropriate surface.
 const paint=texture(1,true);
 function paintTile(){
  const canvas=document.createElement('canvas'),n=512;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#800000';ctx.fillRect(0,0,n,n);
  let state=501;
  const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  function mark(x,y,w,h,angle,color){
   ctx.fillStyle=color;
   const a=Math.cos(angle),b=Math.sin(angle),r=w+h;
   for(let u=-n;u<=n;u+=n)for(let v=-n;v<=n;v+=n){
    if(x+u< -r||x+u>n+r||y+v< -r||y+v>n+r)continue;
    ctx.setTransform(a,b,-b,a,x+u,y+v);
    ctx.beginPath();ctx.moveTo(-w*.54,h*.1);ctx.lineTo(-w*.17,-h*.49);
    ctx.lineTo(w*.16,-h*.38);ctx.lineTo(w*.57,-h*.04);
    ctx.lineTo(w*.08,h*.52);ctx.lineTo(-w*.28,h*.39);ctx.fill();
   }
  }
  for(let k=0;k<335;k++){
   let x=random()*n,y=random()*n,a=Math.sin(x/n*6.283+y/n*6.283)*.78+.45,light=random();
   for(let i=0;i<9;i++){
    let w=(i<3?22:7)*(random()+.48),h=w*(.18+random()*.33);
    let tone=Math.floor(54+light*114+random()*34);
    mark(x+random()*30,y+random()*25,w,h,a+random()*.52,'rgb('+tone+',0,0)');
   }
  }
  for(let i=0;i<150;i++){
   let x=random()*n,y=random()*n;
   for(let k=0;k<4;k++){
    let s=2+random()*5,a=random()*6.28;
    mark(x+random()*14,y+random()*12,s,s*.66,a,'rgb(90,0,220)');
   }
  }
  for(let i=0;i<390;i++){
   let s=2+random()*4;
   mark(random()*n,random()*n,s,s*.61,random()*6.28,'rgb(130,255,0)');
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  // Preserve brush strokes at a grazing angle without undersampling them.
  const af=gl.getExtension('EXT_texture_filter_anisotropic');
  if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,
   Math.min(4,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 }
 paintTile();
 const contact=texture(2,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,mapSize,mapSize,0,gl.RG,gl.UNSIGNED_BYTE,null);
 gl.activeTexture(gl.TEXTURE0);

 // The nearest stems, rocks and canopies leave soft imprints even on Low,
 // which has no dynamic shadow map. Green stores blossom fall under cherries.
 function stamp(x,z,r,channel,opacity){
  const m=mapSize/span;
  x=(x-origin[0])*m-.5;z=(z-origin[1])*m-.5;r*=m;
  const inv=1/(r*r);
  for(let j=Math.max(0,Math.ceil(z-r));j<=Math.min(mapSize-1,z+r);j++)
   for(let i=Math.max(0,Math.ceil(x-r));i<=Math.min(mapSize-1,x+r);i++){
    const f=1-((i-x)**2+(j-z)**2)*inv;
    if(f>0){
     const k=(j*mapSize+i)*2+channel;
     map[k]=Math.max(map[k],Math.round(opacity*f*f));
    }
   }
 }
 function updateMap(chunks,cx,cz,revision){
  const near=[];
  for(const ch of chunks.values()){
   if(ch.ground&&Math.abs(ch.cx*128+64-cx)<96&&Math.abs(ch.cz*128+64-cz)<96)near.push(ch);
  }
  const key=cx+','+cz+':'+revision+':'+near.map(c=>c.cx+','+c.cz).join('/');
  if(mapKey===key)return;
  mapKey=key;origin=[cx-span/2,cz-span/2,1/span];map.fill(0);petals.length=0;
  for(const ch of near){
   const s=ch.ground.stamps;
   for(let i=0;i<s.length;i+=5){
    const x=s[i],z=s[i+1],r=s[i+2],type=s[i+3];
    if((type===14||type===51)&&hidden(type,x,z))continue;
    if(Math.abs(x-cx)>40||Math.abs(z-cz)>40)continue;
    stamp(x,z,r,0,r>.7?245:134);
    if(type===2){
     stamp(x,z,3.45*r,1,255);
     if(Math.abs(x-cx)<21&&Math.abs(z-cz)<21)
      petals.push({p:[x,s[i+4]+.12,z],v:W.hash(Math.floor(x),Math.floor(z),810)});
    }
   }
  }
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,contact);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,mapSize,mapSize,gl.RG,gl.UNSIGNED_BYTE,map);
  gl.activeTexture(gl.TEXTURE0);
 }
 // Seven folded blades, with a wide foot and a swept, fine tip. The same
 // indexed fan is reused for every tuft. Positions are local metres.
 const shape=[],indices=[];
 for(let i=0;i<7;i++){
  const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),r=.025+i*.015;
  const h=[.32,.24,.35,.25,.19,.28,.21][i],w=.021+(i%3)*.006;
  function point(t,side){
   const spread=r+(.05+i*.019)*t*t,half=side*w*(1-.55*t);
   shape.push(dx*spread-dz*half,h*t-.027,dz*spread+dx*half,t,.82+(i%4)*.077);
  }
  const v=shape.length/5;
  point(0,-1);point(0,1);point(.56,-1);point(.56,1);point(1,0);
  indices.push(v,v+1,v+2,v+2,v+1,v+3,v+2,v+3,v+4);
 }
 // The second band only needs four triangles per tuft, with no bend joints.
 const nearCount=indices.length;
 for(let i=0;i<7;i++)indices.push(i*5,i*5+1,i*5+4);
 const blades=gl.createBuffer(),ib=gl.createBuffer(),vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,blades);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(shape),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(i,i===0?3:2,gl.FLOAT,false,20,i*12);
  gl.enableVertexAttribArray(i+3);gl.vertexAttribDivisor(i+3,1);
 }
 gl.bindVertexArray(null);

 // A 128 m chunk has 48 cells, so every 8 m tile spans exactly three.
 // Interpolate the same diagonal as the terrain's index buffer.
 function build(ch,tx,tz,steps,outer){
  const {samples}=ch.ground,out=new ArrayBuffer(steps*steps*16),data=new DataView(out);
  let count=0,minY=Infinity,maxY=-Infinity;
  const startX=(tx-ch.cx*16)*3,startZ=(tz-ch.cz*16)*3;
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
   const ix=tx*steps+i,iz=tz*steps+j;
   const dx=(i+.06+.88*W.hash(ix,iz,881))/steps,dz=(j+.06+.88*W.hash(ix,iz,882))/steps;
   const u=dx*3,v=dz*3,l=Math.floor(u),m=Math.floor(v),fu=u-l,fv=v-m;
   const a=(startZ+m)*49+startX+l;
   const top=fu+fv<=1,k=top?a:a+50,s=top?1:-1,x=top?fu:1-fu,z=top?fv:1-fv;
   function sample(o){
    const n=k*4+o;
    return samples[n]*(1-x-z)+samples[n+s*4]*x+samples[n+s*196]*z;
   }
   const cover=sample(1),growth=sample(2);
   if(cover<.20||W.hash(ix,iz,883)>cover*W.S(.09,.55,growth))continue;
   const b=count++*16,h=sample(0);
   minY=Math.min(minY,h);maxY=Math.max(maxY,h);
   data.setFloat32(b,(tx+dx)*tileSize,true);data.setFloat32(b+4,h,true);
   data.setFloat32(b+8,(tz+dz)*tileSize,true);
   data.setUint8(b+12,W.hash(ix,iz,884)*256);
   data.setUint8(b+13,255*(.32+.68*growth)*(.5+.5*W.hash(ix,iz,885)));
   data.setUint8(b+14,W.hash(ix,iz,886)*256);
   data.setUint8(b+15,255*sample(3));
  }
  const buffer=count?gl.createBuffer():null;
  if(buffer){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(out,0,count*16),gl.STATIC_DRAW);
   bytes+=count*16;
  }
  return {buffer,count,tx,tz,outer,midY:count?(minY+maxY)*.5:0,
          radius:count?Math.hypot(4,4,(maxY-minY)*.5)+1:0};
 }
 function release(tile){
  if(tile.buffer)gl.deleteBuffer(tile.buffer);
  bytes-=tile.count*16;
 }
 function clear(){
  tiles.forEach(release);tiles.clear();mapKey='';lastGrid='';
 }
 function retain(d){
  if(d.lod!==0)return null;
  const view=new DataView(d.verts.buffer,d.verts.byteOffset),samples=new Float32Array(49*49*4);
  for(let i=0;i<49*49;i++){
   samples[4*i]=view.getFloat32(i*20+4,true);
   samples[4*i+1]=d.verts[i*20+19]/255;
   samples[4*i+2]=Math.max(0,view.getInt8(i*20+15)/127);
   samples[4*i+3]=W.S(-25,23,d.verts[i*20+16]-d.verts[i*20+17]);
  }
  return {samples,stamps:d.stamps,bytes:samples.byteLength+d.stamps.byteLength};
 }
 function prepare(p,chunks,eye,range,revision){
  const cx=Math.round(eye[0]/8),cz=Math.round(eye[2]/8);
  const grid=cx+','+cz+':'+range+':'+revision;
  if(lastGrid===grid)return;
  lastGrid=grid;
  const n=Math.ceil((range+4)/8),extent=n+2;
  updateMap(chunks,cx*8,cz*8,revision);
  for(const [key,t] of tiles){
   const limit=t.outer?extent:n;
   if(t.tx<cx-limit||t.tx>=cx+limit||t.tz<cz-limit||t.tz>=cz+limit){
    release(t);tiles.delete(key);
   }
  }
  for(const outer of [false,true]){
   const count=outer?extent:n;
   const steps=outer?(range<16?6:10):(range<16?19:range>23?36:30);
   for(let j=cz-count;j<cz+count;j++)for(let i=cx-count;i<cx+count;i++){
    const key=i+','+j+','+outer;
    if(tiles.has(key))continue;
    const ch=chunks.get(Math.floor(i/16)+','+Math.floor(j/16));
    if(ch?.ground)tiles.set(key,build(ch,i,j,steps,outer));
   }
  }
  p.u('contactUV',origin);p.u('grassRange',range);
  p.i('paint',1);p.i('contacts',2);
 }
 function draw(p,eye,frustum,range,wind){
  p.u('wind',wind);gl.bindVertexArray(vao);drawn=0;
  for(const outer of [false,true]){
   p.i('instanced',outer?3:2);
   const limit=range+(outer?22:6);
   for(const t of tiles.values()){
    if(t.outer!==outer||!t.count)continue;
    const x=t.tx*8+4,z=t.tz*8+4;
    const d2=(x-eye[0])**2+(z-eye[2])**2;
    if(d2>limit*limit)continue;
    if(!frustum.intersects(x,t.midY,z,t.radius))continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,t.buffer);
    gl.vertexAttribPointer(3,3,gl.FLOAT,false,16,0);
    gl.vertexAttribPointer(4,4,gl.UNSIGNED_BYTE,true,16,12);
    // Once blades start fading, keep each tip and drop the bend joint.
    const simple=outer||d2>(range*.57+3)**2;
    gl.drawElementsInstanced(gl.TRIANGLES,outer?12:simple?21:nearCount,gl.UNSIGNED_SHORT,simple?nearCount*2:0,t.count);
    drawn+=t.count;
   }
  }
  gl.bindVertexArray(null);
 }
 const fixedBytes=map.byteLength+Math.floor(512*512*4/3)*4+shape.length*4+indices.length*2;
 return {prepare,draw,retain,clear,petals,fixedBytes,stats:()=>({tiles:tiles.size,tufts:drawn,instanceBytes:bytes})};
}
