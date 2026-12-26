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
  const details=[];
  let section,detail=0;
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
     details.push(detail);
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
  // Oriented tapered pieces, using the same bind-space normals as the coat.
  function taper(bone,color,a,b,r,t=r,n=8){
   const axis=norm(sub(b,a)),right=norm(cross(axis,Math.abs(axis[2])<.92?[0,0,1]:[0,1,0]));
   const front=cross(axis,right);
   loft(bone,color,[[0,r,r],[1,t,t]],n,(p,x,z,j)=>{
    for(let i=0;i<3;i++)p[i]=(j?b:a)[i]+(j?t:r)*(x*right[i]-z*front[i]);
   });
  }
  const gold=0xffcf72,jade=0x47e8cd,ink=0x152433,hide=0x95512e;
  const canvas=0x147774,yoke=0x153447,lining=0x75c4a4,scarf=0xff602b,brass=0xf4b954;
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
   detail=2;
   // Two folded, striped tails. Offset them from the pack and shoulder strap.
   for(const s of [-1,1]){
    const tip=s>0?.01:-.094,h=s>0?1.205:1.275;
    loft('chest',scarf,[
     [h,.002,.006,tip-.025,.204],[h+.042,.041,.012,tip,.211,'chest',0,0xe5431b],
     [h+.057,.045,.012,tip+.004,.214,'chest',0,gold],
     [h+.071,.046,.013,tip+.009,.216,'chest',0,gold],
     [h+.078,.046,.014,tip+.012,.216],[1.416,.054,.018,.065+.054*s,.205],
     [1.475,.041,.017,.096+.035*s,.18,'chest',0,0xc83a24],[1.536,.022,.015,.074,.15]
    ],10,(p,x,z,j)=>{p[1]+=.021*x;p[2]+=.008*Math.cos(5*x+j);});
   }
   detail=0;
   loft('chest',0xffa141,[[1.531,.169,.152],[1.54,.159,.146]],20,
     (p,x,z)=>{p[1]-=.043*Math.max(-z,0)+.019*x;});
   // Piped seams and a compass brooch on the front of the collar.
   part('mantle');
   loft('chest',lining,[[1.398,.233,.162],[1.408,.237,.162]],20,
     (p,x,z)=>{p[1]+=.055*Math.abs(x);});
   for(const s of [-1,1]){
    taper('chest',brass,[0,1.455,-.159],[s*.078,1.498,-.139],.006,.004);
   }
   oval('chest',ink,0,1.451,-.158,.036,.04,.012);
   oval('chest',gold,0,1.451,-.168,.033,.034,.009,8);
   oval('chest',jade,0,1.451,-.177,.018,.022,.007,6);
   loft('hips',lining,[[.962,.21,.148],[.973,.211,.149]],20);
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
   // Rolled edges, leather tabs, brass studs and a sea-glass potion flask.
   for(const s of [-1,1]){
    const x=.107+s*.067;
    loft('hips',boot,[[.951,.014,.009,x,.19],[1.024,.015,.012,x,.202],[1.107,.014,.009,x,.187]],8);
    oval('hips',gold,x,1.031,.214,.01,.01,.005,8);
    oval('hips',leather,s*.108,1.04,-.12,.015,.048,.016);
   }
   oval('hips',brass,-.117,1.053,.129,.037,.044,.018);
   loft('hips',0x16445b,[[.895,.028,.027,-.14,.148],[.913,.055,.045,-.14,.148],
     [.969,.058,.053,-.14,.148,'hips',0,0x1e9a9a],[.993,.042,.044,-.14,.148,'hips',0,jade],
     [1.01,.023,.023,-.14,.148],[1.041,.023,.023,-.14,.148]],10);
   for(const [y,r,c] of [[.917,.057,leather],[.966,.06,boot],[1.021,.03,brass],[1.04,.02,hide]])
    loft('hips',c,[[y,r,r,-.14,.148],[y+.013,r,r,-.14,.148]],10);
   oval('hips',gold,-.14,.973,.206,.014,.014,.006,6);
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
   oval('head',0xffedd3,s*.041,1.69,-.116,.022,.011,.007);
   oval('head',hair,s*.04,1.691,-.121,.012,.012,.005);
   oval('head',0x18817b,s*.04,1.689,-.125,.008,.008,.003);
   oval('head',0xffffed,s*.04-.003,1.694,-.128,.003,.003,.002,6);
   taper('head',hair,[s*.017,1.699,-.124],[s*.067,1.701,-.106],.002,.004);
   taper('head',hair,[s*.016,1.71,-.121],[s*.051,1.717,-.112],.005,.007);
   taper('head',hair,[s*.051,1.717,-.112],[s*.074,1.711,-.098],.007,.001);
   for(let i=0;i<3;i++)oval('head',warm,s*(.045+.009*i),1.67+.004*(i%2),-.116+.004*i,.0025,.0025,.0025,6);
   oval('head',brass,s*.105,1.651,-.009,.008,.009,.009,8);
   if(s<0)oval('head',jade,-.106,1.634,-.009,.006,.015,.007,6);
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
  // Overlapping swept locks break the silhouette at the temples and nape.
  for(let i=0;i<=12;i++){
   const a=(i-6)*.306,s=Math.sin(a),c=Math.cos(a);
   const h=1.61+.064*Math.abs(s)+.018*Math.cos(i*4);
   loft('head',[0x392731,0x4b2d2b,0x31212c][i%3],[
    [h,.002,.002,.117*s-.014,.122*c],[h+.061,.032,.029,.101*s,.108*c],
    [1.779,.037,.041,.091*s-.003,.104*c],
    [1.836+.011*Math.sin(i*5),.026,.022,.063*s-.021,.062*c],
    [1.858,.002,.002,.011*s-.026,.02*c]
   ],8);
  }
  for(const s of [-1,1]){
   loft('head',0x3a242a,[[1.663,.002,.002,s*.102,-.05],[1.742,.028,.036,s*.097,-.066],
    [1.812,.027,.04,s*.082,-.058],[1.85,.003,.006,s*.04,-.032]],8);
  }
  taper('head',0x194b51,[0,1.786,.096],[0,1.824,.153],.048,.043);
  taper('head',brass,[0,1.8,.119],[0,1.808,.13],.048);
  for(let i=-2;i<=2;i++){
   const x=i*.024;
   loft('head',i%2?0x4b2d2b:0x32212b,[[1.77,.004,.004,x,.165],[1.816,.032,.044,x,.167],
    [1.86,.029,.041,x,.152],[1.888-.008*Math.abs(i),.003,.003,x*.7,.14]],8);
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
    // Reinforced knees, bound gaiters and heels.
    oval(shin,yoke,x,.49,-.077,.064,.077,.026);
    oval(shin,0x395466,x,.495,-.093,.052,.061,.021,8);
    for(const h of [.28,.335])loft(shin,boot,[[h,.077,.089,x,.017],[h+.022,.083,.091,x,.017]],14);
    loft(shin,brass,[[.287,.081,.092,x,.017],[.295,.082,.092,x,.017]],14);
    oval(foot,hide,x,.087,.051,.059,.047,.026);
    for(let j=0;j<3;j++)taper(foot,0xcb9561,[x-.042,.081+j*.011,-.15+j*.033],[x+.042,.081+j*.011,-.15+j*.033],.006);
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
    // Layered shoulder caps, chevrons and fitted leather bracers.
    loft(arm,s>0?0x245263:leather,[[1.385,.093,.103,s*.243],[1.405,.099,.109,s*.24,0,arm,0,s<0?brass:lining],
     [1.415,.102,.112,s*.238],[1.471,.101,.11,s*.23],[1.515,.084,.093,s*.217],
     [1.54,.039,.053,s*.205,0,'chest',.3],[1.546,.004,.004,s*.201,0,'chest',.6]],14,
     (p,a,z,j)=>{p[1]-=.029*a*s*(1-j/6);});
    oval(arm,brass,s*.33,1.445,0,.012,.032,.035,8);
    oval(arm,yoke,s*.34,1.445,0,.008,.021,.025,8);
    oval(arm,lining,s*.347,1.445,0,.005,.016,.016,4);
    loft(arm,lining,[[1.326,.087,.093,s*.25],[1.342,.088,.094,s*.249]],14,
      (p,x,z)=>{p[1]-=.034*Math.max(0,s*x);});
    loft(forearm,boot,[[.897,.04,.046,s*.301,-.044],[.926,.052,.056,s*.297,-.036],
     [1.046,.064,.069,s*.284,-.008],[1.068,.06,.067,s*.28,-.005,forearm,0,hide]],12);
    for(let i=0;i<3;i++){
     const h=.917+i*.062,r=.05+.008*i;
     loft(forearm,i===1?leather:brass,[[h,r,r+.006,s*(.297-.006*i),-.036+.014*i],
       [h+.012,r+.001,r+.007,s*(.297-.006*i),-.033+.014*i]],12);
    }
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
   if(trail){
    loft(hand,0x322737,[[.791,.028,.047,s*.306,-.053],[.831,.033,.05,s*.305,-.051],
     [.89,.037,.043,s*.301,-.044,forearm,.65]],12);
    oval(hand,hide,s*.332,.846,-.048,.01,.03,.034,8);
    oval(hand,brass,s*.342,.846,-.048,.005,.013,.014,6);
   }
   detail=s>0?1:0;
   for(let i=0;i<4;i++){
    const z=-.084+i*.021;
    loft(hand,skin,Array.from({length:10},(_,j)=>{
     const t=j/9,r=j===0?.006:.0104;
     return [.728+.082*t,r,.0104,s*(.307-.018*(1-t)**3),z+.004*(1-t)];
    }),8);
   }
   detail=0;
   oval(hand,skin,s*.284,.826,-.094,.017,.033,.017);
  }
  // The thumb side of the closed right fist points down -Z in bind space.
  // Both weapons share the hand joint. Only the equipped index range is drawn.
  function shaft(color,rows,n=10){
   loft('handR',color,rows,n,p=>{const [x,y,z]=p;p[0]=.277+x;p[1]=.804+z;p[2]=-.056-y;});
  }
  part('sword');
  shaft(boot,[[-.16,.002,.002],[-.147,.029,.029],[-.1,.024,.024],[.126,.021,.021]]);
  for(let j=0;j<8;j++){
   const d=-.139+j*.034;
   shaft(j===0||j===7?gold:hide,[[d,.027,.027],[d+.01,.027,.027]]);
  }
  shaft(brass,[[.091,.028,.035],[.107,.035,.167],[.129,.034,.164],[.137,.024,.063]],8);
  shaft(ink,[[.107,.032,.042],[.143,.038,.071],[.204,.026,.048]],6);
  shaft(0xd8f7ff,[[.159,.018,.058],[.207,.017,.068],[.828,.009,.043],[.977,.001,.001]],4);
  shaft(0x5386a1,[[.175,.022,.025],[.27,.019,.035],[.8,.012,.019],[.91,.006,.001]],4);
  for(const s of [-1,1]){
   oval('handR',jade,.277+s*.037,.804,-.197,.011,.028,.029,6);
   taper('handR',brass,[.277,.804+s*.13,-.17],[.277,.804+s*.186,-.221],.027,.004);
  }
  part('wand');
  shaft(0x514067,[[-.124,.002,.002],[-.095,.03,.03],[.05,.023,.023],[.32,.014,.014],[.404,.034,.034]],9);
  for(const d of [-.096,.086,.285,.32,.386])shaft(gold,[[d,.029,.029],[d+.015,.027,.027]]);
  for(const s of [-1,1]){
   taper('handR',brass,[.277,.804,-.442],[.277+s*.067,.804,-.536],.024,.014);
   taper('handR',gold,[.277+s*.067,.804,-.536],[.277+s*.039,.804,-.603],.014,.002);
  }
  detail=4;
  shaft(0x9b67fa,[[.413,.002,.002],[.483,.049,.049],[.518,.038,.038,0,0,'handR',0,0x70fbff],[.589,.001,.001]],6);
  detail=3;
  part('spark');
  // Interrupted arcs and orbiting shards are emitted only during a cast.
  for(let i=0;i<36;i++){
   if(i%6===0)continue;
   const point=k=>[.277+.117*Math.cos(k*Math.PI/18),.804+.117*Math.sin(k*Math.PI/18),-.596];
   taper('handR',i%12<6?0x55ccff:0x9956ff,point(i),point(i+1),.003,.003,5);
  }
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,r=i%2?.084:.143;
   oval('handR',i%2?0xa157ff:0x41edff,.277+r*Math.cos(a),.804+r*Math.sin(a),-.571-i*.003,.008,.008,.026,5);
  }
  return {details:new Uint8Array(details),vertices:new Float32Array(vertices),indices:new Uint16Array(indices),parts};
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
 // Phase boundaries are fractions of each action's duration. Overlapping
 // smooth ramps blend the loaded, contact and follow-through poses to rest.
 const clips={
  fist:[.49,.26,.47,.69],
  sword:[.80,.34,.55,.76],
  wand:[.94,.47,.62,.79]
 };
 function rig(){
  const palette=new Float32Array(joints.length*16),bones={};
  for(const [i,key] of joints.entries())bones[key]=palette.subarray(i*16,i*16+16);
  let facing,phase,stroke,pace,run,air,swim,clock,turn,wade,dive,vertical,under;
  let swimTarget,wasGrounded,lastVy,lead,landing;
  let weapon='fist',elapsed=-1,queued=false,load=0,hit=0,finish=0,energy=0;
  function cancel(){
   elapsed=-1;queued=false;load=hit=finish=energy=0;
  }
  function wield(next){
   if(!Object.hasOwn(clips,next))return;
   if(next!==weapon){cancel();weapon=next;}
  }
  function attack(){
   if(elapsed<0)elapsed=0;
   else if(elapsed>clips[weapon][0]-.15)queued=true;
  }
  function advance(dt){
   if(elapsed<0)return;
   const [duration,draw,impact,follow]=clips[weapon];
   elapsed+=dt;
   if(elapsed>=duration){
    if(!queued){cancel();return;}
    elapsed-=duration;queued=false;
   }
   const t=elapsed/duration,fire=W.S(draw,impact,t),carry=W.S(impact,follow,t);
   load=W.S(0,draw,t)*(1-fire);
   hit=fire*(1-carry);
   finish=carry*(1-W.S(follow,1,t));
   if(weapon==='sword'&&t>=draw&&t<follow){
    // Pass through contact at peak speed along a single smooth arc.
    const u=W.S(draw,follow,t);
    load=(1-u)*(1-2*u);hit=4*u*(1-u);finish=u*(2*u-1);
   }
   energy=load+hit+finish;
  }
  function reset(yaw){
   cancel();
   facing=yaw;lead=1;wasGrounded=true;
   swimTarget=phase=stroke=pace=run=air=swim=clock=turn=wade=dive=vertical=under=lastVy=landing=0;
  }
  reset(0);
  function bend(key,parent,x,y,z,rx,ry=0,rz=0){
   bones[key].set(matMul(bones[parent],pivot(rotation(rx,ry,rz),x,y,z)));
  }
  function socket(name){
   const [joint,x,y,z]=sockets[name],m=bones[joint].slice();
   for(let i=0;i<3;i++)m[12+i]+=m[i]*x+m[4+i]*y+m[8+i]*z;
   return m;
  }
  function update(p,dt,height){
   const {sin,cos,acos,atan2,hypot,exp}=Math,{S,mix,clamp}=W;
   const ease=rate=>1-exp(-dt*rate);
   const speed=hypot(p.vx,p.vz),vy=p.vy||0;
   clock+=dt;advance(dt);
   const punch=weapon==='fist',slash=weapon==='sword',cast=weapon==='wand';
   let heading=0;
   const aiming=elapsed>=0&&Number.isFinite(p.yaw);
   if(speed>.06||aiming){
    const diff=(aiming?p.yaw:atan2(-p.vx,-p.vz))-facing;
    heading=atan2(sin(diff),cos(diff));
    facing+=clamp(heading*ease(aiming?23:16-7*swim),-16*dt,16*dt);
   }
   turn=mix(turn,clamp(heading*1.6,-1,1),ease(10));
   const moving=Math.min(1,speed/2.25);
   pace=mix(pace,moving,ease(moving>pace?14:10));
   run=mix(run,S(5.1,8.5,speed),ease(10));
   wade=mix(wade,p.wading?S(.08,1.22,1.7+p.depth):0,ease(10));
   // Ease both ends of the transition when the water reaches chest height.
   swimTarget=mix(swimTarget,p.swim?1:0,ease(15));
   swim=mix(swim,swimTarget,ease(15));
   under=mix(under,p.swim?S(-.24,.48,p.depth||0):0,ease(9));
   vertical=mix(vertical,p.swim?clamp(vy/2.9,-1,1):0,ease(6));
   dive=mix(dive,p.swim?S(.32,2.4,-vy):0,ease(7));
   air=mix(air,!p.ground&&!p.swim?1:0,ease(p.ground?26:15));
   const flight=air*(1-swim),land=(1-air)*(1-swim);
   // At mid-stance the ankle travels backwards at the player's ground speed.
   // Ease into a final half step when braking rather than freezing mid-swing.
   const cadence=10.8+2.85*run-2.35*wade;
   phase+=dt*cadence*Math.max(Math.min(1,speed/3.6),pace*.52)*land;
   stroke+=dt*(3.35+1.44*pace+.83*S(3.15,4.3,speed)-.88*under);
   if(wasGrounded&&!p.ground)lead=sin(phase)>0?-1:1;
   if(!wasGrounded&&p.ground)landing=S(1.5,6.2,-lastVy)*(1-swim);
   lastVy=vy;wasGrounded=p.ground;
   const compression=landing*landing*(1-landing)*6.75;
   landing=Math.max(0,landing-dt/.31);
   const rise=p.ground?0:S(-4.2,5.2,vy),tuck=p.ground?0:1-S(1.1,5.6,Math.abs(vy));
   if(p.ground&&!p.swim&&speed<.025&&pace<.012){pace=run=turn=air=swim=swimTarget=0;}
   const stride=pace*land,idleStill=p.ground&&!p.swim&&speed<.025&&pace<.012&&air<.012;const breath=idleStill?0:sin(clock*2.16)*S(.012,.10,pace+air+swim),weight=0;
   const bank=sin(phase)*stride,drive=pace*(1+.38*run);
   // While diving, tip into the descent even without horizontal input.
   const glide=Math.max(pace,dive);
   const pitch=glide*(1.33+.19*under-.53*vertical)+.14*(1-glide);
   const roll=.31*pace*(1-under)*sin(stroke+.45);
   const lean=land*(.10*drive+.13*run+.24*compression)+flight*(.12+.24*tuck)+swim*pitch;
   const tilt=.42*lean*(1-swim)+swim*(pitch-.14*glide);
   const bob=.005*breath-.019*(1-pace)-stride*(.044+.05*run+(.04+.035*run)*cos(2*phase))
     -.14*compression-.032*flight+swim*(.064*glide+.032*sin(stroke*2));
   const shift=.027*stride*cos(phase);
   const y=p.y-1.7,hip=.951;
   // Turn in world space, then pitch in character space on every heading.
   const root=matMul(rotation(0,facing,0),rotation(-tilt,0,.021*weight+.11*turn*pace));
   bones.hips.set(pivot(root,0,hip,0,p.x+shift*cos(facing),y+bob,p.z-shift*sin(facing)));
   const driveTwist=slash?-.64*load+.19*hit+.83*finish:
     punch?-.44*load+.34*hit+.16*finish:-.48*load+.17*hit+.13*finish;
   const twist=(.18*bank+swim*roll)*(1-energy)+driveTwist;
   const intent=.085*load-.18*hit-.1*finish;
   bend('spine','hips',0,1.01,0,(tilt-lean)*.55+intent*.56,twist*.45,.024*weight-.028*bank);
   bend('chest','spine',0,1.26,0,(tilt-lean)*.45+intent*.44+.016*breath,twist*.55,.026*turn);
   const look=lean*(.81-.36*under)-intent;
   bend('neck','chest',0,1.52,0,look*.46,-.38*twist+.16*turn);
   bend('head','neck',0,1.643,0,look*.54+.015*breath,-.46*twist+.27*turn,-.055*turn);
   for(const [s,side] of [[-1,'L'],[1,'R']]){
    const step=phase+(s<0?Math.PI:0),x=s*.104,front=-sin(step),swing=Math.max(0,-cos(step));
    const trailing=S(-.15,.86,-front);
    const forward=(.46+.13*run-.16*wade)*front*pace+.059*s*(1-pace);
    const footX=p.x+(x+shift)*cos(facing)-forward*sin(facing);
    const footZ=p.z-(x+shift)*sin(facing)-forward*cos(facing);
    const floor=land>.01?height(footX,footZ):y;
    const toeY=land>.01?height(footX-.18*sin(facing),footZ-.18*cos(facing)):floor;
    const grade=clamp(atan2(toeY-floor,.18),-.48,.48);
    // Heel strike, planted sole, toe push and a bent-knee recovery.
    const toe=pace*(.18*S(.42,.96,front)-(.67+.34*run)*trailing);
    const lift=clamp(floor-y,-.24,.23)+pace*swing*(.20+.15*run+.13*wade+.12*trailing)
      +Math.max(-.178*toe,.05*toe);
    const down=hip+bob-.084-lift,reach=Math.min(.8668,hypot(down,forward));
    const knee=acos(clamp((reach*reach-.446**2-.421**2)/(2*.446*.421),-1,1));
    const thigh=atan2(forward,down)+atan2(.421*sin(knee),.446+.421*cos(knee));
    const leading=s===lead?1:0;
    const jumpThigh=.26+(leading-.5)*(.32+.97*rise)+.48*tuck;
    const jumpKnee=.29+.48*rise+.55*tuck+.46*(1-leading)*rise;
    const kick=2*stroke+(s<0?Math.PI:0),scull=stroke+(s<0?Math.PI:0);
    const fin=mix(.32+.30*cos(scull),-pitch+.14+.22*cos(kick),glide);
    const fold=mix(.81+.27*sin(scull),.22+.19*sin(kick-.73),glide);
    const thighX=land*thigh+flight*jumpThigh+swim*fin;
    const shinX=-land*knee-flight*jumpKnee-swim*fold;
    bend('thigh'+side,'hips',x,hip,0,thighX+tilt,0,s*(.024+.15*swim*(1-glide)));
    bend('shin'+side,'thigh'+side,x,.505,0,shinX);
    const ankle=land*(toe+grade*(1-swing))-flight*(.2+.57*rise)-swim*(.76+glide*(pitch-.36)+.085*sin(kick));
    bend('foot'+side,'shin'+side,x,.084,0,ankle-thighX-shinX,s*.09);

    // Opposite arm leads the stride. Elbows fold toward the chest on the drive.
    const pump=sin(step-.14)*pace;
    let arm=land*(-.17-.2*run+pump*(.62+.36*run)+s*.096*(1-pace)-.37*compression)
      +flight*(.41+(1-2*leading)*.62*rise-.56*tuck);
    let elbow=land*(.21+.39*pace+.64*run+.22*pump)+flight*(.34+.55*rise);
    let spread=land*(.035+.052*pace+.022*breath+.24*wade+.27*compression)+flight*(.38+.67*(1-rise));
    let sweep=0;
    if(swim>.001){
     // Reach, catch, pull and recover. On descent the arms sweep together,
     // with a long forward glide. At rest the hands scull to either side.
     const reach=.5+.5*cos(scull),recovery=Math.max(0,-sin(scull));
     const extension=S(-.83,.46,cos(stroke));
     const crawl=3.03*reach-.13,breast=.53+2.46*extension;
     const draw=1-extension;
     arm+=swim*mix(.52+.39*cos(scull),mix(crawl,breast,under),glide);
     elbow+=swim*mix(.75+.24*sin(scull),mix(.16+.92*sin(scull)**2,.13+1.16*draw,under),glide);
     spread+=swim*mix(.89+.19*sin(scull),mix(.12+1.14*recovery+.17*(1-reach),.055+.82*draw,under),glide);
     sweep=swim*glide*mix(-.92*recovery,.42*draw*sin(stroke),under);
    }
    let wrist=.036-.13*pump+.21*swim*sin(scull),yaw=0,rollHand=-s*.08;
    if(s>0&&!punch){
     // Carry the point forward, clear of the leg on the backswing.
     const carry=1-swim;
     arm=mix(arm,-.12+.19*pump,carry);
     elbow=mix(elbow,slash?.59:.79,carry);
     wrist=mix(wrist,slash?-.91:.24,carry);
     yaw=(slash?-.65:-.48)*carry;spread+=.16*carry;
    }
    if(energy>0){
     const pose=(base,a,b,c)=>base*(1-energy)+load*a+hit*b+finish*c;
     if(s<0){
      arm=pose(arm,.64,-.39,.02);
      elbow=pose(elbow,1.04,.87,1.17);
      spread=pose(spread,.17,cast?.85:.39,.25);
      sweep=pose(sweep,.28,-.37,-.18);
     }else if(punch){
      arm=pose(arm,-.47,1.45,.52);
      elbow=pose(elbow,1.85,.11,1.48);
      spread=pose(spread,.66,.045,.22);
      sweep=pose(sweep,.16,.06,.23);
      wrist=pose(wrist,.1,.04,.15);
      rollHand=pose(rollHand,-.26,-.51,-.22);
     }else if(slash){
      arm=pose(arm,1.37,1.38,.56);
      elbow=pose(elbow,1.03,.24,.65);
      spread=pose(spread,.99,.07,-.45);
      sweep=pose(sweep,-.43,.07,.38);
      wrist=pose(wrist,-.52,-1.36,-1.63);
      yaw=pose(yaw,-.77,-.13,.71);
      rollHand=pose(rollHand,-.48,-.79,-1.02);
     }else{
      arm=pose(arm,.48,1.35,1.09);
      elbow=pose(elbow,1.47,.29,.84);
      spread=pose(spread,.82,.23,.35);
      sweep=pose(sweep,-.1,-.07,.09);
      wrist=pose(wrist,-.18,-1.62,-1.77);
      yaw=pose(yaw,.06,-.09,-.23);
     }
    }
    bend('arm'+side,'chest',s*.214,1.453,0,arm,s*sweep,s*spread);
    bend('forearm'+side,'arm'+side,s*.269,1.161,.008,elbow);
    bend('hand'+side,'forearm'+side,s*.301,.89,-.044,wrist,yaw,rollHand);
   }
  }
  // First-person view uses the same mesh, grip and action clock. Position
  // the wrist in camera space so the elbow stays below the field of view.
  const first=new Float32Array(palette.length);
  // Shoulder vertices share chest weights with the third-person mesh.
  // In the hand-only pass the whole sleeve follows the camera-space arm.
  const armOffsets=['chest','armR','forearmR'].map(name=>joints.indexOf(name)*16);
  const handOffset=joints.indexOf('handR')*16;
  function firstPerson(camera,aspect){
   const {sin,cos}=Math;
   const slash=weapon==='sword',punch=weapon==='fist';
   const width=Math.min(1,aspect);
   const x=width*(.236+.075*load-.174*hit-(slash?.53:.10)*finish+.008*pace*sin(phase));
   const y=-.202-.016*pace*cos(2*phase)+(slash?.18:punch?-.04:.094)*load+
    (punch?.164:.09)*hit-(slash?.052:0)*finish;
   const z=-.46+.08*load-(punch?.33:.21)*hit-.067*finish;
   const pitch=punch?2.21-.32*hit:(slash?.82:.68)+.47*load-.54*hit-.8*finish;
   const angle=width*(punch?0:.22-.39*load-.14*hit+(slash?.51:0)*finish);
   const h=pivot(rotation(pitch,angle,slash?-.37-.78*hit:-.14),.277,.804,-.056,x-.277,y-.804,z+.056);
   const wrist=matMul(h,pivot(rotation(0,0,0),0,0,0,.301,.89,-.044));
   const a=pivot(rotation(2.42-.36*hit,.14,-.38+.15*load-.38*finish),.301,.89,-.044,wrist[12]-.301,wrist[13]-.89,wrist[14]+.044);
   const arm=matMul(camera,a);
   for(const offset of armOffsets)first.set(arm,offset);
   first.set(matMul(camera,h),handOffset);
   return first;
  }
  function gesture(){
   return [weapon==='fist'?W.S(0,.7,energy):1,weapon==='wand'&&elapsed>=0?elapsed/clips.wand[0]:0,pace];
  }
  return {palette,reset,update,socket,attack,wield,firstPerson,gesture,
   weapon:()=>weapon,attacking:()=>elapsed>=0,state:()=>swim>.5?'swim':air>.5?'jump':run>.5?'sprint':pace>.1?'walk':'idle'};
 }
 function create(gl){
  const pose=rig(),vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [i,id] of [0,1,2,7].entries()){
   gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,48,i*12);
  }
  const detailBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,detailBuffer);gl.enableVertexAttribArray(8);
  gl.vertexAttribPointer(8,1,gl.UNSIGNED_BYTE,false,1,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
  gl.bindVertexArray(null);
  const model={...pose,draw,equip};
  function equip(name){
   const data=build(name==='trail');
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
   gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ARRAY_BUFFER,detailBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.details,gl.STATIC_DRAW);
   gl.bindVertexArray(null);
   model.outfit=name;model.bytes=data.vertices.byteLength+data.indices.byteLength+data.details.byteLength;
   model.triangles=data.indices.length/3;model.parts=data.parts;
  }
  function draw(p,camera=null,aspect=1){
   const parts=model.parts,weapon=pose.weapon(),gesture=pose.gesture();
   p.i('instanced',4);p.u('bones[0]',camera?pose.firstPerson(camera,aspect):pose.palette);
   if(camera)gesture[0]=1;
   p.u('gesture',gesture);
   const start=camera?(parts.sleeveR||parts.armR).first:0;
   gl.bindVertexArray(vao);
   gl.drawElements(gl.TRIANGLES,parts.sword.first-start,gl.UNSIGNED_SHORT,start*2);
   if(weapon!=='fist'){
    const range=parts[weapon],sparks=gesture[1]>.01?parts.spark.count:0;
    gl.drawElements(gl.TRIANGLES,range.count+sparks,gl.UNSIGNED_SHORT,range.first*2);
   }
  }
  return model;
 }
 return {create,rig,build,joints,sockets};
})();
