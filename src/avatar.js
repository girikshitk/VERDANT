// Bind space is in metres, Y up, forward -Z. Clothing can use this same
// palette and two joint weights. Sockets are defined in the neutral pose.
const Avatar=(()=>{
 const joints=['hips','spine','chest','neck','head'];
 for(const side of ['L','R'])for(const part of ['thigh','shin','foot','arm','forearm','hand'])joints.push(part+side);
 const sockets={back:['chest',0,1.39,.133],head:['head',0,1.845,0],waist:['hips',0,1.02,0]};
 for(const [s,side] of [[-1,'L'],[1,'R']]){
  sockets['hand'+side]=['hand'+side,s*.305,.805,-.057];
  sockets['foot'+side]=['foot'+side,s*.104,.065,-.05];
  sockets['shoulder'+side]=['arm'+side,s*.225,1.5,0];
 }
 const rgb=hex=>[16,8,0].map(k=>((hex>>k)&255)/255);
 function build(trail=false){
  const skin=0xc77d55,light=0xcf845b,warm=0xb86e4a,shade=0x9b5339;
  const hair=0x291e23,cloth=0x153445,band=0x0e2130,trim=0x51b6aa;
  const vertices=[],indices=[],parts={};
  let section;
  function part(name){section=parts[name]={first:indices.length,count:0}}
  // Lower to upper elliptical contours. Adjacent rings share vertices
  // and a blended normal, while colour breaks use independent contours.
  function loft(bone,color,rows,n=16,shape=null){
   const base=vertices.length/12,points=[];
   for(const [j,[y,rx,rz,cx=0,cz=0]] of rows.entries()){
    const ring=[];
    for(let i=0;i<n;i++){
     const a=i*Math.PI*2/n,x=Math.sin(a),z=-Math.cos(a);
     const p=[cx+rx*x,y,cz+rz*z];
     if(shape)shape(p,x,z,j);
     ring.push(p);
    }
    points.push(ring);
   }
   for(let j=0;j<rows.length;j++){
    const [,,,,,other=bone,blend=0,tone=color]=rows[j];
    const a=joints.indexOf(bone),b=joints.indexOf(other);
    if(a<0||b<0)throw Error('Unknown avatar joint');
    const col=rgb(tone);
    for(let i=0;i<n;i++){
     const next=(i+1)%n,prev=(i+n-1)%n,ring=points[j];
     const across=sub(ring[next],ring[prev]);
     const up=sub(points[Math.min(j+1,rows.length-1)][i],points[Math.max(0,j-1)][i]);
     const normal=norm(cross(up,across));
     vertices.push(...ring[i],...normal,...col,a,b,blend);
     if(j){
      const v=base+j*n+i,w=base+j*n+next;
      indices.push(v-n,v,w-n,w-n,v,w);section.count+=6;
     }
    }
   }
  }
  function oval(bone,c,x,y,z,w,h,d,n=10){
   const rows=[-1,-.72,0,.72,1].map(t=>[y+t*h,w*Math.sqrt(1.001-t*t),d*Math.sqrt(1.001-t*t),x,z]);
   loft(bone,c,rows,n);
  }
  const canvas=0x1e6768,yoke=0x143841,lining=0x75c4a4,scarf=0xf07538,brass=0xf4b954;
  const leather=0x76422e,pants=0x303846,boot=0x4b302b;
  if(trail){
   part('jacket');
   loft('spine',canvas,[
    [.95,.204,.145,0,0,'hips',1,yoke],[.985,.209,.146,0,0,'hips',1],
    [1.06,.182,.129,0,0,'hips',.75],[1.12,.184,.134,0,0,'hips',.4],
    [1.19,.176,.126],[1.29,.208,.145,0,0,'chest',.58],
    [1.384,.229,.161,0,0,'chest',1],[1.422,.237,.156,0,0,'chest',1,yoke],
    [1.49,.247,.138,0,0,'chest',1,yoke],[1.536,.172,.112,0,0,'chest',1,yoke],
    [1.56,.071,.073,0,0,'chest',1,yoke]
   ],20,(p,x,z,j)=>{if(j===6||j===7)p[1]+=.046*Math.abs(x)});
   loft('hips',boot,[[1.008,.204,.149],[1.069,.194,.143]],20);
   oval('hips',brass,0,1.04,-.146,.044,.029,.009,8);
   // Folded scarf with an off-centre knot and two pointed ends.
   part('scarf');
   loft('chest',scarf,[[1.49,.135,.136],[1.53,.169,.151],[1.554,.13,.128,0,0,'neck',.2,0xb93b22],
    [1.588,.121,.12,0,0,'neck',.34],[1.604,.086,.093,0,0,'neck',.44,0xffad55]],
    16,(p,x,z,j)=>{p[1]-=.056*Math.max(-z,0)*(1-j*.22)+.019*x});
   oval('chest',0xd64c23,.074,1.53,.129,.06,.048,.05);
   for(const s of [-1,1])loft('chest',s<0?scarf:0xff9c46,[
    [1.314+s*.044,.003,.005,.124+s*.07,.203],[1.41,.047,.012,.112+s*.044,.183],
    [1.515,.025,.018,.084,.155]],7);
   part('satchel');
   for(const s of [-1,1]){
    loft('spine',leather,[
     [1.055,.035,.015,.157,.085*s,'hips',.7],[1.172,.033,.012,.077,.127*s],
     [1.29,.032,.012,-.008,.148*s,'chest',.57],[1.399,.034,.013,-.083,.152*s,'chest',1],
     [1.485,.036,.016,-.144,.116*s,'chest',1],[1.544,.034,.015,-.16,.055*s,'chest',1]
    ],8);
   }
   // Squared leather field pouch on the belt, with flap and clasp.
   loft('hips',leather,[[.925,.097,.044,.107,.139],[.944,.114,.062,.107,.139],
    [1.078,.112,.064,.107,.139],[1.115,.089,.05,.107,.139]],8);
   loft('hips',0xa66337,[[1.01,.101,.064,.107,.146],[1.073,.119,.073,.107,.146],
    [1.112,.109,.061,.107,.137],[1.12,.07,.045,.107,.137]],8);
   oval('hips',brass,.107,1.024,.212,.016,.016,.008,8);
  }else{
  part('torso');
  loft('spine',skin,[
   [.94,.154,.105,0,0,'hips',1],[1.04,.162,.111,0,0,'hips',.78],
   [1.117,.151,.106,0,0,'hips',.25],[1.19,.156,.109,0,0],
   [1.27,.18,.123,0,0,'chest',.44],[1.345,.208,.138,0,-.002,'chest',.86],
   [1.412,.218,.147,0,.001,'chest',1],[1.474,.224,.127,0,.006,'chest',1],
   [1.504,.212,.11,0,.009,'chest',1],[1.535,.13,.087,0,.012,'chest',1],
   [1.564,.073,.068,0,.011,'chest',1]
  ],24,(p,x,z,j)=>{
   if(z<0&&j>=5&&j<=7)p[2]+=.014*Math.exp(-x*x*28);
   if(z>0&&j>=2&&j<=8)p[2]-=.012*Math.exp(-x*x*33);
  });
  }
  part('neck');
  loft('neck',warm,[[1.485,.087,.076,0,.02,'chest',1],[1.55,.071,.07,0,.009,'chest',.35],
   [1.607,.063,.069,0,-.002],[1.68,.077,.07,0,-.018,'head',1]]);
  part('head');
  loft('head',light,[
   [1.586,.024,.037,0,-.077],[1.601,.061,.067,0,-.052],[1.632,.085,.086,0,-.029],
   [1.689,.099,.107,0,-.016],[1.718,.097,.108,0,-.011],[1.76,.102,.111,0,-.007],
   [1.808,.083,.091],[1.836,.025,.034]
  ],20,(p,x,z,j)=>{if(z<0&&j<6)p[2]-=.027*x*x*(-z)});
  loft('head',skin,[[1.653,.014,.009,0,-.121],[1.662,.018,.017,0,-.128],[1.708,.009,.006,0,-.115]],8);
  oval('head',0x864230,0,1.633,-.119,.032,.003,.003);
  for(let s of [-1,1]){
   oval('head',skin,s*.099,1.675,-.006,.016,.032,.019);
   oval('head',shade,s*.11,1.676,-.011,.006,.018,.01);
   oval('head',0xeac6a1,s*.041,1.691,-.116,.02,.007,.005);
   oval('head',hair,s*.04,1.692,-.121,.007,.008,.003);
   oval('head',hair,s*.042,1.707,-.116,.029,.005,.005);
  }
  part('hair');
  // Taper at the nape and lift the swept fringe above the forehead.
  loft('head',hair,[[1.646,.1,.106,0,0],[1.693,.106,.119,0,0],[1.753,.113,.125,0,-.002],
    [1.809,.11,.121,-.008,-.008],[1.843,.075,.094,-.019,-.015],[1.858,.002,.002,-.024,-.016]],20,
   (p,x,z,j)=>{if(j<3)p[1]+=(1-j*.36)*(.022+.074*Math.max(-z,0)-.032*Math.max(z,0)+x*.009);
    if(j>2)p[1]+=.005*Math.cos(x*10+z*7)});
  for(let i=0;i<6;i++){
   const x=-.084+i*.031,y=1.779+.021*Math.cos(i*.81),z=-.088-Math.cos((i-2.5)*.48)*.028;
   loft('head',i%2?0x35252a:0x302329,[[y-.038,.002,.002,x-.018,z-.006],
    [y,.03,.021,x,z],[y+.038,.032,.036,x+.009,z+.03],[y+.047,.006,.01,x+.021,z+.04]],8);
  }
  if(trail){
   part('trousers');
   loft('hips',pants,[[.835,.16,.099],[.895,.19,.133],[.99,.19,.137],[1.035,.173,.115]]);
  }else{
  part('underwear');
  loft('hips',cloth,[[.844,.152,.088,0,.008],[.89,.183,.123,0,.007],[.952,.192,.131,0,.006],
   [1.028,.169,.118,0,0,'spine',.19]],24);
  loft('hips',band,[[1.012,.175,.121,0,0,'spine',.14],[1.049,.167,.117,0,0,'spine',.23]],24);
  loft('hips',trim,[[1.039,.171,.1195,0,0,'spine',.2],[1.045,.17,.119,0,0,'spine',.22]],24);
  }
  for(const [s,side] of [[-1,'L'],[1,'R']]){
   const thigh='thigh'+side,shin='shin'+side,foot='foot'+side;
   const arm='arm'+side,forearm='forearm'+side,hand='hand'+side;
   if(trail){
    const x=s*.104;
    part('trousers'+side);
    loft(thigh,pants,[
     [.16,.051,.057,x,0,shin,1],[.239,.067,.075,x,.012,shin,1],
     [.292,.064,.073,x,.019,shin,1],[.353,.08,.084,x,.018,shin,1],
     [.451,.067,.073,x,.004,shin,.95,yoke],[.505,.071,.079,x,-.012,shin,.51],
     [.57,.079,.087,x,-.007,shin,.07],[.637,.091,.09,x],[.748,.101,.108,x],
     [.833,.107,.126,x,0,'hips',.23],[.919,.106,.13,s*.093,.004,'hips',.75],
     [.98,.085,.11,s*.09,.005,'hips',1]
    ],14);
    loft(thigh,0x222938,[[.656,.096,.099,x],[.694,.102,.107,x]],14);
    part('boot'+side);
    loft(foot,boot,[[.002,.06,.131,x,-.072],[.032,.069,.146,x,-.072,foot,0,0x24202a],
     [.05,.067,.144,x,-.072],[.087,.063,.134,x,-.066],[.126,.055,.069,x,-.006,shin,.65],
     [.19,.064,.065,x,0,shin,1],[.221,.068,.071,x,.003,shin,1,leather]],14);
    loft(shin,leather,[[.188,.067,.07,x],[.22,.074,.076,x,.005],[.236,.07,.075,x,.007]],12);
    oval(shin,brass,x+s*.07,.209,0,.008,.012,.02,8);
    part('sleeve'+side);
    loft(arm,canvas,[
     [.886,.034,.043,s*.301,-.044,forearm,1,boot],[.973,.054,.056,s*.293,-.024,forearm,1,leather],
     [.986,.055,.059,s*.291,-.02,forearm,1,brass],[.99,.05,.056,s*.29,-.02,forearm,1,light],
     [1.102,.056,.06,s*.277,.006,forearm,.96,skin],[1.115,.069,.078,s*.275,.007,forearm,.93,lining],
     [1.163,.069,.074,s*.268,.006,forearm,.5,lining],[1.18,.071,.078,s*.267,0,forearm,.24],
     [1.29,.079,.085,s*.255,0],[1.394,.085,.089,s*.243,0],
     [1.421,.092,.105,s*.235,0,arm,0,yoke],[1.475,.092,.104,s*.225,0,arm,0,yoke],
     [1.52,.069,.072,s*.208,0,'chest',.41,yoke],[1.534,.004,.005,s*.19,0,'chest',.87,yoke]
    ],14);
   }else{
   part('shorts'+side);
   loft(thigh,cloth,[[.753,.095,.104,s*.104],[.819,.102,.117,s*.101,0,'hips',.12],
    [.896,.103,.125,s*.094,.006,'hips',.68],[.965,.092,.113,s*.09,.007,'hips',1]],16);
   loft(thigh,band,[[.753,.096,.106,s*.104],[.773,.099,.11,s*.103]],16);
   loft(thigh,trim,[[.765,.099,.11,s*.103],[.769,.1,.111,s*.103]],16);
   part('leg'+side);
   const x=s*.104;
   loft(thigh,skin,[
    [.052,.036,.04,x,.003,shin,1],[.113,.038,.043,x,0,shin,1],
    [.184,.042,.048,x,.011,shin,1],[.307,.062,.072,x,.023,shin,1],
    [.385,.063,.066,x,.019,shin,1],[.452,.052,.057,x,.002,shin,.94],
    [.505,.059,.067,x,-.012,shin,.51],[.555,.061,.067,x,-.009,shin,.08],
    [.622,.078,.078,x,0],[.71,.088,.093,x,0],[.8,.092,.101,x,.005]
   ]);
   part('foot'+side);
   loft(foot,warm,[[.006,.046,.113,x,-.06],[.018,.051,.129,x,-.064],[.045,.05,.127,x,-.065],
    [.067,.043,.077,x,-.024],[.101,.037,.048,x,-.006,shin,.63],[.127,.035,.038,x,0,shin,1]],14);
   for(let i=0;i<5;i++)oval(foot,skin,x+s*(i*.018-.034),.029,-.184+.005*i,.011,.018,.021-i*.001,8);
   part('arm'+side);
   loft(arm,light,[
    [.885,.032,.033,s*.301,-.044,forearm,1],[.945,.035,.041,s*.296,-.032,forearm,1],
    [1.052,.054,.058,s*.28,-.007,forearm,1],[1.117,.052,.057,s*.273,.004,forearm,.9],
    [1.161,.048,.053,s*.269,.008,forearm,.5],[1.206,.052,.061,s*.266,.006,forearm,.08],
    [1.304,.068,.078,s*.253,0],[1.374,.067,.074,s*.241,.001],
    [1.436,.083,.089,s*.23,.002],[1.485,.08,.08,s*.217,.002,'chest',.14],
    [1.519,.047,.055,s*.205,.007,'chest',.56],[1.527,.002,.002,s*.19,.008,'chest',.85]
   ],14);
   }
   part('hand'+side);
   loft(hand,skin,[[.792,.022,.041,s*.306,-.053],[.838,.027,.047,s*.305,-.05],
    [.877,.029,.036,s*.302,-.045,forearm,.27],[.909,.032,.035,s*.299,-.04,forearm,1]],12);
   for(let i=0;i<4;i++){
    const z=-.084+i*.021;
    loft(hand,skin,[[.728+Math.abs(1-i)*.009,.006,.007,s*.288,z+.006],[.76,.01,.01,s*.304,z+.003],
     [.81,.011,.011,s*.307,z]],8);
   }
   oval(hand,skin,s*.289,.827,-.094,.016,.04,.015);
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),parts};
 }
 // A palette entry transforms bind-space positions directly to world space.
 function rotation(x,y,z){
  const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
  return new Float32Array([c*e,d*b*e+a*f,-d*a*e+b*f,0,-c*f,-d*b*f+a*e,d*a*f+b*e,0,d,-c*b,c*a,0,0,0,0,1]);
 }
 function pivot(m,x,y,z,dx=0,dy=0,dz=0){
  m[12]=dx+x-m[0]*x-m[4]*y-m[8]*z;
  m[13]=dy+y-m[1]*x-m[5]*y-m[9]*z;
  m[14]=dz+z-m[2]*x-m[6]*y-m[10]*z;
  return m;
 }
 function rig(){
  const palette=new Float32Array(joints.length*16),bones={};
  for(const [i,key] of joints.entries())bones[key]=palette.subarray(i*16,i*16+16);
  let facing=0,phase=0,pace=0,run=0,air=0,swim=0,clock=0;
  function reset(yaw){facing=yaw;phase=pace=run=air=swim=clock=0}
  function bend(key,parent,x,y,z,rx,ry=0,rz=0){
   bones[key].set(matMul(bones[parent],pivot(rotation(rx,ry,rz),x,y,z)));
  }
  function socket(name){
   const [joint,x,y,z]=sockets[name],m=bones[joint].slice();
   for(let i=0;i<3;i++)m[12+i]+=m[i]*x+m[4+i]*y+m[8+i]*z;
   return m;
  }
  function update(p,dt,height){
   const {sin,cos,acos,atan2,hypot,exp}=Math;
   const ease=1-exp(-dt*13),speed=hypot(p.vx,p.vz);
   clock+=dt;
   if(speed>.05){
    const diff=atan2(-p.vx,-p.vz)-facing;
    facing+=atan2(sin(diff),cos(diff))*(1-exp(-dt*16));
   }
   pace+=(Math.min(1,speed/2.3)-pace)*ease;
   run+=(W.S(5.1,8.5,speed)-run)*ease;
   swim+=((p.swim?1:0)-swim)*ease;
   air+=((!p.ground&&!p.swim?1:0)-air)*(1-exp(-dt*18));
   phase+=dt*(Math.min(1,speed/3)*(9.9+run*3.75)*(1-swim)+swim*(3.1+1.75*pace));
   const stride=pace*(1-air)*(1-swim),breath=sin(clock*2.16),wave=cos(phase);
   const bank=wave*stride,lean=.075*stride+.22*run+1.10*swim*pace;
   const idle=1-Math.min(1,pace+air+swim);
   const bob=.005*breath-.018*idle-stride*(.051+.035*cos(2*phase))-.058*air-.033*run+swim*(.16*pace+.032*sin(phase*2));
   const rest=idle*(.015+.014*sin(clock*1.09));
   const y=p.y-1.7,hip=.951,tilt=.68*swim*pace;
   bones.hips.set(pivot(rotation(-tilt,facing,0),0,hip,0,p.x,y+bob,p.z));
   bend('spine','hips',0,1.01,0,-lean*.6+tilt,-bank*.10+rest,.026*bank+rest);
   bend('chest','spine',0,1.26,0,-lean*.4+.012*breath,-bank*.11+.19*swim*pace*wave,.016*bank);
   bend('neck','chest',0,1.52,0,lean*.4,.046*sin(clock*.91)*(1-pace));
   bend('head','neck',0,1.643,0,lean*.48+.014*breath,-rest+.044*sin(clock*.91)*(1-pace));
   for(const [s,side] of [[-1,'L'],[1,'R']]){
    const step=phase+(s<0?Math.PI:0),swing=Math.max(0,-sin(step)),x=s*.104;
    // Two-link leg IK keeps the planted sole on the local rendered triangle.
    const forward=(.32+.13*run)*cos(step)*stride+.061*s*(1-pace);
    const floor=height(p.x+x*cos(facing)-forward*sin(facing),p.z-x*sin(facing)-forward*cos(facing));
    const lift=W.clamp(floor-y,-.18,.18)*(1-air)*(1-swim)+stride*swing*(.16+.18*run);
    const down=hip+bob-.084-lift,reach=Math.min(.8668,hypot(down,forward));
    const knee=acos(W.clamp((reach*reach-.446**2-.421**2)/(2*.446*.421),-1,1));
    const thigh=atan2(forward,down)+atan2(.421*sin(knee),.446+.421*cos(knee));
    const airborne=air+swim;
    const thighX=thigh*(1-airborne)+air*(.5+s*.39)+swim*(.12-1.22*pace+.24*cos(step+phase));
    const shinX=-knee*(1-airborne)-air*(.84-s*.22)-swim*(.54-.28*pace+.21*sin(step+phase));
    bend('thigh'+side,'hips',x,hip,0,thighX+tilt,0,s*(.024+.05*swim));
    bend('shin'+side,'thigh'+side,x,.505,0,shinX);
    bend('foot'+side,'shin'+side,x,.084,0,-thighX-shinX-.48*stride*swing-.54*air-.9*swim,s*.1);
    const armSwing=-s*wave*stride*(.59+.37*run)+s*idle*(.09+.026*sin(clock*1.53));
    // Scull at rest, then extend one arm while the other pulls back.
    const stroke=swim*(.36+.8*pace+(.38+1.12*pace)*cos(step));
    bend('arm'+side,'chest',s*.214,1.453,0,armSwing-.14-.31*run+.23*air+stroke,0,
     s*(.018+.018*breath+.41*air+swim*(.98-.35*pace+.49*sin(step))));
    bend('forearm'+side,'arm'+side,s*.269,1.161,.008,.14+.28*stride+.82*run+.4*air+swim*(.48-.34*cos(step)));
    bend('hand'+side,'forearm'+side,s*.301,.89,-.044,.02,0,-s*.08);
   }
  }
  return {palette,reset,update,socket,state:()=>swim>.5?'swim':air>.5?'jump':run>.5?'sprint':pace>.1?'walk':'idle'};
 }
 function create(gl){
  const pose=rig(),vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [i,id] of [0,1,2,7].entries()){
   gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,48,i*12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  gl.bindVertexArray(null);
  const model={...pose,draw,equip};
  function equip(name){
   const data=build(name==='trail');
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
   gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
   gl.bindVertexArray(null);
   model.outfit=name;model.bytes=data.vertices.byteLength+data.indices.byteLength;
   model.triangles=data.indices.length/3;model.parts=data.parts;
  }
  function draw(p){
   p.i('instanced',4);p.u('bones[0]',pose.palette);
   gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,model.triangles*3,gl.UNSIGNED_SHORT,0);
  }
  return model;
 }
 return {create,rig,build,joints,sockets};
})();
