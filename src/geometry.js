/* Mesh library. Interleaved position / normal / vertex colour, generated locally. */
(function(g){'use strict';const PI=Math.PI,T=2*PI;const rgb=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
class Mesh{constructor(coarse=false){this.coarse=coarse;this.a=[]} tri(a,b,c,col,shade=1){let u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;n=n.map(x=>x/l);let cc=col.map(v=>Math.max(0,Math.min(1,v*shade)));for(let p of [a,b,c])this.a.push(...p,...n,...cc)} quad(a,b,c,d,col,shade=1){this.tri(a,b,c,col,shade);this.tri(a,c,d,col,shade)} tube(a,b,r0,r1,col,n=7){if(this.coarse)n=3;let dir=b.map((v,i)=>v-a[i]),l=Math.hypot(...dir)||1;dir=dir.map(v=>v/l);let u=Math.abs(dir[1])>.95?[1,0,0]:[-dir[2],0,dir[0]],ul=Math.hypot(...u)||1;u=u.map(v=>v/ul);let v=[dir[1]*u[2]-dir[2]*u[1],dir[2]*u[0]-dir[0]*u[2],dir[0]*u[1]-dir[1]*u[0]];let p=(o,r,i)=>o.map((x,j)=>x+r*(Math.cos(i*T/n)*u[j]+Math.sin(i*T/n)*v[j]));for(let i=0;i<n;i++){this.quad(p(a,r0,i),p(a,r0,i+1),p(b,r1,i+1),p(b,r1,i),col,.9+.12*Math.sin(i*2.3));if(!this.coarse&&r1>0.0001)this.tri(b,p(b,r1,i),p(b,r1,i+1),col)} } blob(center,scale,col,seed=0,n=8,m=4){if(this.coarse){n=5;m=2}let p=(i,j)=>{i%=n;let t=i*T/n,phi=j*PI/m,rr=1+.13*Math.sin(i*9.17+j*4.29+seed);return [center[0]+Math.cos(t)*Math.sin(phi)*scale[0]*rr,center[1]+Math.cos(phi)*scale[1],center[2]+Math.sin(t)*Math.sin(phi)*scale[2]*rr]};for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1),sh=.83+.22*(.5+.5*Math.sin(i*12.4+j*7.3+seed));if(j!==0)this.tri(a,b,d,col,sh);if(j!==m-1)this.tri(b,c,d,col,sh)}} finish(){return new Float32Array(this.a)}}
let brown=rgb('#70513d'), bark=rgb('#8e6c4e'),green=rgb('#76a154'),pine=rgb('#527e5d');function tree(type,coarse=false){
 const m=new Mesh(coarse);
 if(type==='pine'){
  m.tube([0,0,0],[.18,6.2,0],.23,.038,brown);
  for(let k=0;k<5;k++){
   const y=1.15+k*.99,r=1.72-k*.28;
   const crown=rgb(['#244b48','#305d51','#39705a','#51855e','#74a666'][k]);
   m.tube([.034*k,y,0],[.18,y+2.42,0],r,.018,crown,8);
   if(!coarse)for(let j=0;j<6;j++){
    const a=j*T/6+2.4*k,x=Math.cos(a),z=Math.sin(a),reach=r*(.88+.31*Math.sin(a*7.1));
    const tip=[x*reach,y-.26-.17*Math.cos(a*4),z*reach];
    m.tube([.034*k,y+1.22,0],tip,r*.34,.025,crown,5);
   }
  }
  return m.finish();
 }
if(type==='palm'){let last=[0,0,0];for(let i=1;i<=6;i++){let p=[Math.sin(i*.23)*.83,i*.83,0];m.tube(last,p,.19-i*.009,.18-i*.009,bark,8);last=p}for(let j=0;j<9;j++){let a=j*T/9,prev=last;for(let k=1;k<=5;k++){let d=k*.54,p=[last[0]+Math.cos(a)*d,last[1]+Math.sin(k*.65)*.65-k*.12,last[2]+Math.sin(a)*d];let w=Math.sin(k*PI/6)*.29,side=[Math.sin(a)*w,0,-Math.cos(a)*w];m.tri(prev,p.map((x,i)=>x+side[i]),p.map((x,i)=>x-side[i]),rgb('#729c49'));prev=p}}return m.finish()}if(type==='bamboo'){for(let k=0;k<6;k++){let x=Math.sin(k*2.4)*.5,z=Math.cos(k*2.4)*.5,h=4.5+(k%3)*.7;m.tube([x,0,z],[x+.25,h,z],.07,.035,rgb('#a0af57'),5);for(let j=2;j<6;j++){let a=j*2.5+k;let p=[x,j*.75,z],q=[x+Math.cos(a)*.8,j*.75+.5,z+Math.sin(a)*.8];m.tube(p,q,.025,.005,green,4);m.blob(q,[.47,.13,.28],green,k+j,5,2)}}return m.finish()}if(type==='cactus'){m.tube([0,0,0],[0,2.6,0],.27,.22,rgb('#678b54'),9);for(let j=0;j<2;j++){let s=j?1:-1;m.tube([0,.9+j*.5,0],[s*.55,1.1+j*.5,0],.17,.16,green,7);m.tube([s*.55,1.1+j*.5,0],[s*.55,1.9+j*.5,0],.16,.14,green,7)}return m.finish()}return broadleaf(type,m)}
// Broadleaf silhouettes: flared foot, offset trunk, rising elbows and
// flattened pads of leaves. Keep small detail at the end of the mesh so
// distant instances and the shadow pass can use just the primary shapes.
const crownCounts={};
function broadleaf(type,m){
 const cherry=type==='cherry',h=type==='jungle'?7:type==='acacia'?4.65:cherry?5.1:4.8;
 const wood=rgb(cherry?'#684147':'#745040'),litWood=rgb(cherry?'#945b52':'#956949');
 const palette={
  cherry:['#cf6586','#fc8eaa','#ffcebd'],oak:['#245e55','#56a369','#b7ce66'],
  autumn:['#b63e2f','#eb702d','#ffd462'],jungle:['#155449','#30864b','#82bf57'],
  acacia:['#61723b','#a0a840','#d6c55a']
 }[type].map(rgb);
 const fork=[.21,h*.45,.13],elbow=[-.11,h*.24,-.06],top=[-.37,h,-.18];
 m.tube([0,-.20,0],elbow,.38,.235,wood,8);
 m.tube([elbow[0]-.035,elbow[1]-.14,elbow[2]-.022],
         [fork[0]+.03,fork[1]+.10,fork[2]+.016],.245,.186,wood,7);
 m.tube([fork[0]+.02,fork[1]-.13,fork[2]+.01],top,.19,.044,litWood,6);
 const pads=[];
 for(let j=0;j<5;j++){
  const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a);
  const d=(type==='acacia'?2.3:cherry?1.82:1.37)*(1-.075*j);
  const base=[fork[0]-.11*j,fork[1]+j*.46,fork[2]-.055*j];
  const knee=[base[0]+dx*d*.57,base[1]+.51,dz*d*.54];
  const tip=[base[0]+dx*d,h*(.70+.065*j),dz*d];
  if(m.coarse)m.tube(base,tip,.14,.04,wood);
  else{
  m.tube(base,knee,.145-j*.013,.09-j*.007,wood,5);
  m.tube([knee[0]-.035*dx,knee[1]-.066,knee[2]-.035*dz],tip,.095-j*.007,.025,litWood,5);
  }
  pads.push(tip);
 }
 pads.push([top[0],h+.15,top[2]]);
 const ry=type==='acacia'?.54:cherry?.82:1.04;
 function pad(p,w,y,j,shade){
  const start=m.a.length;
  m.blob(p,[w,y,w*.89],palette[1],j*17,shade?5:8,shade?2:3);
  for(let k=start;k<m.a.length;k+=9){
   let t=Math.max(0,Math.min(1,.48+.36*(m.a[k+1]-p[1])/y+.13*Math.sin(j*1.3)+(shade?.12:0)));
   let l=t>.5?1:0;
   for(let c=0;c<3;c++)m.a[k+6+c]=palette[l][c]+(palette[l+1][c]-palette[l][c])*(t*2-l);
  }
 }
 pads.forEach((p,j)=>pad(p,1.48+(j%3)*.10,ry,j,false));
 if(m.coarse)return m.finish();
 crownCounts[type]=m.a.length/9;
 for(let j=0;j<6;j++){
  const a=j*2.4,x=Math.cos(a),z=Math.sin(a);
  m.tube([-.05,.48,.02],[x*(.67+j*.055),-.08,z*.77],.18,.045,wood,5);
 }
 pads.forEach((p,j)=>{
  for(let i=0;i<6;i++){
   const a=i*1.047+j*2.08,dx=Math.cos(a),dz=Math.sin(a);
   const q=[p[0]+dx*1.28,p[1]+ry*(.1+.38*Math.sin(i*9+j)),p[2]+dz*1.17];
   pad(q,.54+i*.025,ry*.53,i+7*j,true);
   // Short overlapping sprays break up the polygon edges in silhouette.
   for(let k=0;k<4;k++){
    const x=q[0]+.23*dx+dz*(k-1.5)*.19,y=q[1]+.18*Math.sin(i+k*4),z=q[2]+.23*dz-dx*(k-1.5)*.19;
    const d=.38+.10*Math.cos(k+j);
    m.tri([x-dz*.15,y,z+dx*.15],[x+dz*.13,y+.1,z-dx*.13],
          [x+dx*d,y-.13-.06*(k%2),z+dz*d],palette[k%2+1],.92);
   }
  }
 });
 return m.finish();
}

function fern(){
 const m=new Mesh();
 for(let i=0;i<8;i++){
  const a=i*2.4,x=Math.cos(a),z=Math.sin(a),l=.43+(i%3)*.13,h=.39+(i%4)*.103;
  const point=(t,d=0)=>[x*l*t-z*d,h*(1.86*t-1.13*t*t),z*l*t+x*d];
  for(let k=0;k<6;k++){
   const t=k/6,u=(k+1)/6,w=(1-t)*.135+.015;
   const c=rgb(i%2?'#47a663':'#88be48');
   m.quad(point(t,-.014),point(t,.014),point(u,.01),point(u,-.01),c,.76+.29*u);
   if(k)for(let side of [-1,1]){
    const a=point(t),b=point(t+.06,side*w*.84),tip=point(t+.20,side*w),d=point(u);
    b[1]+=.028;tip[1]-=.023;
    m.quad(a,b,tip,d,c,.69+.45*t);
   }
  }
 }
 return m.finish();
}

function wildflowers(){
 const m=new Mesh(),green=rgb('#5f9c46');
 for(let i=0;i<4;i++){
  const a=i*2.4,x=Math.cos(a)*.24,z=Math.sin(a)*.24,h=[.47,.33,.53,.39][i];
  const q=[x,h,z],c=rgb(['#fff2d1','#ffd056','#fff8dd','#ff916b'][i]);
  m.tube([x*.57,0,z*.57],q,.011,.008,green,3);
  for(let j=0;j<6;j++){
   const b=j*T/6+i,dx=Math.cos(b),dz=Math.sin(b);
   function petal(d,s,y){return [x+dx*d-dz*s,h+y+dx*d*.40,z+dz*d+dx*s]}
   m.quad(q,petal(.061,-.028,.017),petal(.087,.003,.025),petal(.058,.028,.017),c);
   m.tri([x,h+.033,z],petal(.033,-.02,.012),petal(.033,.02,.012),rgb('#ffad27'));
  }
  for(let j=0;j<3;j++){
   const y=.12+j*.053,dx=Math.cos(a+2.4*j),dz=Math.sin(a+2.4*j);
   m.tri([x*.72,y,z*.72],[x*.72+dx*.195,y+.082,z*.72+dz*.195],
     [x*.72+dx*.122-dz*.065,y+.027,z*.72+dz*.122+dx*.065],green);
  }
 }
 return m.finish();
}
function grass(type){if(type==='flower')return wildflowers();let m=new Mesh(),col=type==='reeds'?rgb('#a4a766'):rgb('#a3bb65');for(let i=0;i<(type==='reeds'?5:6);i++){let a=i*2.399,r=.1+(i%3)*.09,x=Math.cos(a)*r,z=Math.sin(a)*r,h=(type==='reeds'?1.1:.43)*(.65+(i%4)*.16),w=type==='reeds'?.035:.045;let p=[x,0,z],q=[x+Math.cos(a)*h*.4,h,z+Math.sin(a)*h*.4],s=[Math.sin(a)*w,0,-Math.cos(a)*w];m.tri(p.map((v,k)=>v+s[k]),p.map((v,k)=>v-s[k]),q,col,.85+(i%3)*.09); }return m.finish()}
function rock(){let m=new Mesh();m.blob([0,.35,0],[.85,.63,.7],rgb('#9b9c90'),7,7,3);return m.finish()}function shrub(){let m=new Mesh();for(let i=0;i<4;i++){let a=i*2.4;m.blob([Math.cos(a)*.35,.35+(i%2)*.16,Math.sin(a)*.35],[.5,.48,.5],rgb('#729c57'),i,6,3)}return m.finish()}function mushroom(){let m=new Mesh();m.tube([0,0,0],[0,.3,0],.07,.06,rgb('#e2cc9f'),6);m.blob([0,.32,0],[.23,.12,.23],rgb('#c96d43'),2,8,3);return m.finish()}function crystal(){let m=new Mesh();for(let j=0;j<4;j++){let a=j*2.4,p=[Math.cos(a)*.22,0,Math.sin(a)*.22],q=[p[0]*1.8,.5+(j%3)*.3,p[2]*1.8];m.tube(p,q,.12,.06,rgb('#7fb6b8'),5);m.tube(q,[q[0],q[1]+.22,q[2]],.06,0,rgb('#afdadd'),5)}return m.finish()}
// Regional landmark and ecosystem meshes. Dimensions are in metres; base at ground.
function reefPlant(coral){
 const m=new Mesh();
 if(coral){
  // Antler tips and lavender tube sponges grow from a single rock.
  m.blob([0,.035,0],[.57,.24,.45],rgb('#48556c'),17,7,3);
  for(let i=-2;i<=2;i++){
   const h=1.09-.096*i*i+.12*Math.sin(i*4),x=i*.31,z=.14*Math.sin(i*2);
   const joint=[x*.83,h*.61,z],tip=[x,h,z+.05];
   m.tube([x*.22,.09,0],joint,.105,.07,rgb('#c83f56'),5);
   m.tube(joint,tip,.076,.042,rgb('#ff7054'),5);
   for(let side of [-1,1]){
    const b=[x+side*.132,h-.055,z+side*.09];
    m.tube(joint,b,.052,.044,rgb('#ff8252'),4);
    m.tube(b,[b[0]+side*.024,h+.1,b[2]],.046,.019,rgb('#ffce80'),4);
   }
   m.tube(tip,[x,h+.17,z],.045,.022,rgb('#ffe29c'),4);
  }
  for(let i=0;i<4;i++){
   const x=.18*i-.36,y=.28+i%3*.102;
   m.tube([x,.01,.22],[x*1.23,y,.37],.054,.11,rgb('#ab74bf'),6);
   m.tube([x*1.23,y,.37],[x*1.23,y+.005,.37],.08,.079,rgb('#482755'),6);
  }
 }else{
  const colors=['#09535a','#138271','#31965f','#74bb5e','#b9dc66'].map(rgb);
  for(let i=0;i<11;i++){
   const a=i*2.4,h=1.77-.095*i,reach=.24+i*.064;
   let l=[0,-.065,0],r=l;
   for(let j=1;j<=5;j++){
    const t=j/5,u=a+.52*Math.sin(t*5+i),w=.117*Math.sin(t*PI*.98);
    const x=Math.cos(a)*reach*t,z=Math.sin(a)*reach*t,y=h*t+.08*Math.sin(5*t);
    const left=[x-w*Math.sin(u),y,z+w*Math.cos(u)],right=[2*x-left[0],y,2*z-left[2]];
    if(j===1)m.tri(l,left,right,colors[0]);
    else m.quad(l,left,right,r,colors[j-1],.84+.09*(i%3));
    l=left;r=right;
   }
  }
 }
 return m.finish();
}
function extra(name,coarse=false){
 if(name==='coral'||name==='kelp')return reefPlant(name==='coral');
 if(name==="fern")return fern();let m=new Mesh(coarse),r=rgb;const tube=(a,b,w,v,c,n=7)=>m.tube(a,b,w,v,r(c),n),blob=(p,s,c,seed=0,n=8,k=4)=>m.blob(p,s,r(c),seed,n,k);


if(['windpine','balancedrock','shelfgrove','shellbank'].includes(name)){
 if(name==='windpine'){let prev=[0,0,0];for(let i=1;i<=7;i++){let t=i/7,p=[2.2*t*t,5.7*t,.32*t];tube(prev,p,.36*(1-t)+.065,.36*(1-t)+.045,'#79624b',8);prev=p}for(let i=0;i<6;i++){let t=i/6,y=2.4+t*3,x=.4+t*1.65,p=[x,y,.2],q=[x+1.4+t*.9,y+.25,(i%2?1:-1)*.65];tube(p,q,.13,.035,'#8b7052',6);blob(q,[1.25+t*.18,.47+(i%2)*.12,.84],i%2?'#63865b':'#4e7351',i,8,4)}blob([2.5,5.8,.35],[1.15,.7,.9],'#709060',4,8,4)}
 if(name==='balancedrock'){blob([0,.56,0],[1.4,.85,1.2],'#b48b6e',12,9,4);tube([0,.35,0],[.18,2.7,.08],.75,.34,'#b79072',7);blob([.18,2.9,.08],[1.27,.73,1.04],'#cda785',17,9,4);for(let i=0;i<3;i++)blob([.12+i*.27,.3,-.75],[.35,.33,.3],'#9c8c7d',i,7,3)}
 if(name==='shelfgrove'){for(let i=0;i<5;i++){let a=i*2.4,x=Math.cos(a)*.76,z=Math.sin(a)*.76,h=.68+(i%3)*.48,w=.27+(i%3)*.11;tube([x,0,z],[x+.09,h,z],.09,.055,'#e0c7a3',7);blob([x+.09,h,z],[w*1.8,.17+w*.14,w*1.7],i%2?'#c6814f':'#c6ab78',i,9,4);blob([x+.09,h-.09,z],[w*1.4,.075,w*1.4],'#ead6ad',i,8,3);for(let j=0;j<4;j++)blob([x+.09+Math.cos(j*1.57)*w*.75,h+.14,z+Math.sin(j*1.57)*w*.75],[.045,.025,.045],'#f4e4cd',j,5,3)}}
 if(name==='shellbank'){for(let i=0;i<12;i++){let a=i*2.399,x=Math.cos(a)*(.2+i*.06),z=Math.sin(a)*(.2+i*.06),w=.07+(i%3)*.045,c=r(i%3===0?'#f2d8b1':i%3===1?'#d3a691':'#b7b9ad');let center=[x,.025,z];for(let j=0;j<8;j++){let aa=a+j*.32,bb=aa+.32,p=[x+Math.cos(aa)*w,.035+Math.sin(j/8*PI)*w*.49,z+Math.sin(aa)*w],q=[x+Math.cos(bb)*w,.035+Math.sin((j+1)/8*PI)*w*.49,z+Math.sin(bb)*w];m.tri(center,p,q,c,.86+.14*Math.sin(j*.7)**2)}}}
 return m.finish();
}
if(['lupin','cattail','fungalwood','mossstone','icecluster'].includes(name)){
 if(name==='lupin'){for(let i=0;i<7;i++){let a=i*2.4,x=Math.cos(a)*.23,z=Math.sin(a)*.23,h=.55+(i%4)*.15;tube([x,0,z],[x,h,z],.018,.009,'#588342',5);if(coarse){blob([x,h-.13,z],[.085,.17,.085],i%2?'#907aca':'#da8caa',i);continue}for(let j=0;j<6;j++){let y=h-.29+j*.048;blob([x,y,z],[.085-j*.008,.046,.085-j*.008],i%3===0?(j<3?'#c878b1':'#efb9e0'):i%3===1?(j<3?'#787fc9':'#aab8f0'):(j<3?'#9e85d1':'#d8c2f4'),j+i,6,3)}for(let j=0;j<3;j++){let a2=j*2.4+i;m.tri([x,.17,z],[x+Math.cos(a2)*.25,.28,z+Math.sin(a2)*.25],[x+Math.cos(a2+.6)*.2,.19,z+Math.sin(a2+.6)*.2],r('#78a64e'))}}}
 if(name==='cattail'){for(let i=0;i<8;i++){let a=i*2.4,x=Math.cos(a)*.28,z=Math.sin(a)*.28,h=.85+(i%4)*.18;tube([x,0,z],[x+.08,h,z],.018,.013,i%2?'#718a47':'#8b9c58',5);tube([x+.08,h-.22,z],[x+.08,h,z],.052,.035,'#765033',7);for(let j=0;j<2;j++){let side=j?1:-1;m.tri([x,0,z],[x+side*.12,.42,z+.10],[x+side*.40,h*.8,z+.20],r(j?'#718f4b':'#a5b664'))}}}
 if(name==='fungalwood'){tube([-1.5,.34,0],[1.5,.30,.12],.34,.27,'#73503a',9);blob([1.49,.30,.12],[.045,.27,.27],'#d0a87b',4,9,4);for(let i=0;i<9;i++){let x=-1.25+i*.29,z=(i%2?1:-1)*.30;blob([x,.36+(i%3)*.10,z],[.16+(i%3)*.035,.045+(i%2)*.015,.15+(i%2)*.035],i%3?'#cb8c56':'#e7d5b2',i,7,3)}for(let i=0;i<4;i++)blob([-1+i*.57,.57,.06],[.35,.11,.24],'#75954c',i,7,3)}
 if(name==='mossstone'){for(let i=0;i<3;i++){let x=(i-1)*.65,z=Math.sin(i*3)*.4;blob([x,.45+i*.09,z],[.72,.71,.67],'#87918a',i*9,8,4);blob([x,.95+i*.09,z],[.57+(i%2)*.05,.16,.53],i%2?'#83a658':'#63874e',i*4,8,3)}}
 if(name==='icecluster'){for(let i=0;i<6;i++){let a=i*2.4,x=Math.cos(a)*.55,z=Math.sin(a)*.55,h=.7+(i%4)*.43;tube([x,0,z],[x+.12,h*.72,z], .22,.15,i%2?'#b5d9eb':'#91bed8',5);tube([x+.12,h*.72,z],[x+.25,h,z],.15,0,i%2?'#dfedf4':'#c4e4ee',5)}}
 return m.finish();
}
if(name==='redwood'||name==='birch'||name==='aspen'||name==='willow'||name==='juniper'||name==='joshua'||name==='cypress'||name==='deadwood'){let giant=name==='redwood',h=giant?19:name==='cypress'?9:name==='joshua'?4:name==='juniper'?3.6:7,wide=giant?.9:name==='birch'?.19:.33,bc=name==='birch'||name==='aspen'?'#d4d2bd':giant?'#87583d':'#79644c',lc=name==='aspen'?'#d6b852':name==='birch'?'#a3bb64':name==='willow'?'#7da65b':name==='joshua'?'#9caa61':name==='cypress'?'#497c62':'#567d4c';tube([0,0,0],[.18,h,0],wide,.055,bc,giant?10:7);for(let j=0;j<(giant?10:6);j++){let a=j*2.399,yy=h*(.45+j/(giant?17:11)),d=(giant?3.1:name==='willow'?2.5:1.4)*(1-j/(giant?15:10)),p=[Math.cos(a)*d,yy+.7,Math.sin(a)*d];tube([0,yy-.65,0],p,wide*.45,.025,bc,5);if(name!=='deadwood'){blob(p,[d*.85,giant?1.9:name==='cypress'?1.65:.9,d*.73],lc,j,7,4);if(name==='willow')for(let k=0;k<4;k++){let q=[p[0]+Math.cos(k*1.6)*.65,p[1]-1.4,p[2]+Math.sin(k*1.6)*.65];tube(p,q,.07,.012,lc,4)}}}if(name!=='deadwood')blob([.18,h,0],[giant?2.3:1.1,giant?2.7:1.5,giant?2.3:1.1],lc,14);if(name==='birch')for(let k=0;k<9;k++)tube([-.08,k*.65+.2,0],[.1,k*.65+.24,0],.20-k*.011,.18-k*.011,'#59574f',6);return m.finish()}
if(name==='agave'||name==='lavender'||name==='sunflower'||name==='lily'||name==='heather'||name==='moss'){let col={fern:'#6b9f53',agave:'#769b83',lavender:'#a88acb',sunflower:'#ebc04d',lily:'#8fb568',heather:'#ad7fa3',moss:'#83985a'}[name];if(name==='moss'){blob([0,.12,0],[.75,.18,.6],col,5,7,3);return m.finish()}for(let i=0;i<7;i++){let a=i*2.399,dx=Math.cos(a),dz=Math.sin(a),len=.45+(i%3)*.19;if(name==='agave'){let prev=[0,.02,0];for(let j=1;j<=5;j++){let t=j/5,p=[dx*len*t,.65*Math.sin(t*1.8),dz*len*t],w=(1-t)*.15+.012;let left=[p[0]-dz*w,p[1]-.02,p[2]+dx*w],right=[p[0]+dz*w,p[1]-.02,p[2]-dx*w];m.tri(prev,left,right,r(col),.9+j*.025);prev=p}}else if(name==='lily'){let p=[dx*len,.035,dz*len];for(let k=0;k<7;k++)m.tri(p,[p[0]+Math.cos(k*T/8)*.27,.035,p[2]+Math.sin(k*T/8)*.27],[p[0]+Math.cos((k+1)*T/8)*.27,.035,p[2]+Math.sin((k+1)*T/8)*.27],r(col));if(i%3===0)blob([p[0],.12,p[2]],[.1,.07,.1],'#e8a5bf',i,6,3)}else{let p=[dx*.17,.55+(i%3)*.19,dz*.17];tube([0,0,0],p,.025,.015,'#62844d',5);blob(p,[name==='sunflower'?.22:.09,name==='lavender'?.22:.08,name==='sunflower'?.22:.09],col,i,7,3);if(name==='sunflower')blob([p[0],p[1]+.05,p[2]],[.10,.04,.10],'#80633e',i,6,3)}}return m.finish()}
if(name==='arch'){let c='#b67f5c';for(let i=0;i<12;i++){let a=i*PI/12,b=(i+1)*PI/12,p=[Math.cos(a)*5,Math.sin(a)*5,0],q=[Math.cos(b)*5,Math.sin(b)*5,0];tube(p,q,1.15+Math.sin(i*1.3)*.25,1.1,c,7)}return m.finish()}
if(name==='basalt'||name==='karst'||name==='hoodoo'||name==='ice'||name==='boulder'||name==='crystalspire'||name==='driftwood'||name==='fallenlog'||name==='termite'||name==='stalagmite'){let col={basalt:'#5f6064',karst:'#b4b9a6',hoodoo:'#bd7955',ice:'#a9d0dc',boulder:'#969c96',crystalspire:'#7ea9c6',driftwood:'#a28c70',fallenlog:'#74583e',termite:'#b48a57',stalagmite:'#a4a69a'}[name];if(name==='driftwood'||name==='fallenlog'){tube([-1.6,.28,0],[1.9,.40,.15],.32,.23,col,8);for(let j=0;j<3;j++)tube([j-1,.35,.1],[j-1.2,.75,(j%2?1:-1)*.5],.10,.035,col,5);return m.finish()}if(name==='boulder'){blob([0,.8,0],[1.7,1.25,1.45],col,2,9,4);blob([.4,1.3,.2],[1.15,.55,.9],'#8a9a76',4,7,3);return m.finish()}let h=name==='karst'?9:name==='hoodoo'?5.8:name==='ice'?4.5:name==='termite'?1.6:name==='crystalspire'?4:3.7;for(let i=0;i<(name==='hoodoo'?1:5);i++){let a=i*2.399,x=Math.cos(a)*(i?1.1:0),z=Math.sin(a)*(i?1.1:0),hh=h*(i?.35+.12*(i%3):1),w=name==='hoodoo'?.8:name==='termite'?.4:.58;tube([x,0,z],[x+.12,hh*.65,z],w,w*.8,col,name==='basalt'?6:7);tube([x+.12,hh*.65,z],[x+.22,hh,z],w*.8,name==='basalt'?w*.8:.02,col,6);if(name==='hoodoo')blob([x,hh*.85,z],[1.35,.55,1.15],'#a76349',4,8,3)}return m.finish()}
return m.finish()}
const names=['oak','pine','cherry','autumn','jungle','palm','acacia','bamboo','cactus','rock','shrub','grass','flower','reeds','mushroom','crystal','redwood','birch','aspen','willow','juniper','joshua','cypress','deadwood','fern','agave','lavender','sunflower','lily','coral','kelp','heather','moss','arch','basalt','karst','hoodoo','ice','boulder','crystalspire','driftwood','fallenlog','termite','stalagmite','lupin','cattail','fungalwood','mossstone','icecluster','windpine','balancedrock','shelfgrove','shellbank'];
function library(){return names.map((n,i)=>i>=16?extra(n):n==='rock'?rock():n==='shrub'?shrub():n==='mushroom'?mushroom():n==='crystal'?crystal():['grass','flower','reeds'].includes(n)?grass(n):tree(n))}
// Keep branch endpoints and canopy centres identical across detail levels.
function distant(i){
 const name=names[i];
 if(i<=6)return tree(name,true);
 if((i>=16&&i<=22)||[26,27,31,44,45,46,47,49,51].includes(i))return extra(name,true);
 if(i===12||i===24){
  const m=new Mesh();
  for(let k=0;k<(i===12?4:8);k++){
   const a=k*2.4,x=Math.cos(a)*.24,z=Math.sin(a)*.24;
   const q=[x,i===12?[.47,.33,.53,.39][k]:.4,z];
   m.tri([0,0,0],q,[x-z*.5,q[1]-.15,z+x*.5],green);
   if(i===12)m.tri([x-.08,q[1],z], [x+.08,q[1]+.04,z], [x,q[1]+.05,z+.09],rgb('#ffdf97'));
  }
  return m.finish();
 }
 return null;
}
g.Geometry={names,library,crownCounts,distant};})(typeof self!=='undefined'?self:globalThis);
