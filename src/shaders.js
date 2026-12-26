/* WebGL2 shaders: GPU-driven wind, terrain microdetail, aerial perspective and water. */
const Shaders={};
Shaders.common=`precision highp float;
precision highp int;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.;a*=.5;}return s;}
uniform vec3 airTint,moonDir,mistParams;
uniform float underwater;
float twilightAmount(vec3 sun){return 1.-smoothstep(.025,.34,abs(sun.y));}
vec3 fogColor(vec3 ray,vec3 sun,float day){float g=pow(max(dot(ray,sun),0.),6.);float tw=twilightAmount(sun);vec3 night=vec3(.032,.061,.113)*mix(vec3(1.),airTint,.28);vec3 light=mix(mix(airTint,vec3(.68,.82,.96),.41),vec3(.99,.64,.36),g*.42*tw);vec3 horizon=mix(night,light,day);horizon=mix(horizon,vec3(.98,.47,.32),tw*(.15+.64*g));return horizon;}
float airFog(vec3 eyePos,vec3 pos,float fogRange){float d=length(pos-eyePos);float scale=max(1.,mistParams.y);float ha=clamp((eyePos.y-mistParams.z)/scale,-1.5,8.);float hb=clamp((pos.y-mistParams.z)/scale,-1.5,8.);float dh=hb-ha;float avg=abs(dh)<.01?exp(-ha):(exp(-ha)-exp(-hb))/dh;float optical=pow(d/max(40.,fogRange),1.36)+max(avg,0.)*mistParams.x*d;return 1.-exp(-min(optical,12.));}
vec3 airColor(vec3 eyePos,vec3 pos,vec3 sun,float day){return mix(fogColor(normalize(pos-eyePos),sun,day),mix(vec3(.012,.18,.25),vec3(.095,.59,.62),smoothstep(-.85,.85,normalize(pos-eyePos).y))*(.19+.81*day),underwater);}
float sceneFog(vec3 eyePos,vec3 pos,float fogRange){return mix(airFog(eyePos,pos,fogRange),1.-exp(-length(pos-eyePos)*.115),underwater);}
vec3 finishColor(vec3 c){c=max(c,vec3(0.));c=c/(1.+max(c-vec3(.72),vec3(0.))*.58);return pow(clamp(c,0.,1.),vec3(.90));}
`;
Shaders.swell=`float swell(vec2 p,float t,float level,float depth,float temp){
 return (level>.2?.42:1.)*smoothstep(0.,2.,depth)*smoothstep(.20,.27,temp)*
  (.102*sin(.335*p.x+.193*p.y-1.43*t)+.054*sin(-.186*p.x+.471*p.y-1.81*t)+
   .027*sin(.67*p.x-.316*p.y-2.09*t));
}`;
Shaders.worldVS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0)in vec3 p;
layout(location=1)in vec4 n;
layout(location=2)in vec4 col;
layout(location=3)in vec3 ip;
layout(location=4)in vec4 scale;
layout(location=5)in float yaw;
layout(location=6)in float tint;
layout(location=7)in vec3 joint;
layout(location=8)in float avatarDetail;
uniform vec3 gesture;
uniform mat4 bones[17];
uniform mat4 vp,lightVP;
uniform int instanced,tree;
uniform float time,wind,grassRange,focalPixels,plantRange;
uniform vec3 eye;
centroid out vec3 vWorld,vNormal,vColor;
centroid out vec2 vField;
centroid out float vHeight;
centroid out vec4 vShadow;
uniform highp sampler2D groundGrid;
uniform vec3 footing,feet;
uniform int aquatic;
${Shaders.swell}
// Match the worker's triangle diagonal, including the upper half-cell.
// Return elevation and the two partial derivatives in world units.
vec3 groundAt(vec2 pos,float fallback){
 vec2 tile=floor(pos/128.);
 ivec2 origin=ivec2(mod(tile,16.))*50;
 int cells=int(texelFetch(groundGrid,origin,0).r);
 if(cells==0)return vec3(fallback,0.,0.);
 vec2 grid=(pos-tile*128.)*(float(cells)/128.);
 ivec2 cell=clamp(ivec2(grid),ivec2(0),ivec2(cells-1));
 vec2 uv=grid-vec2(cell);
 int stepDir=1;
 if(uv.x+uv.y>1.){
  cell+=ivec2(1);uv=1.-uv;stepDir=-1;
 }
 ivec2 k=origin+cell+ivec2(0,1);
 float h=texelFetch(groundGrid,k,0).r;
 vec2 delta=vec2(texelFetch(groundGrid,k+ivec2(stepDir,0),0).r,
                 texelFetch(groundGrid,k+ivec2(0,stepDir),0).r)-h;
 return vec3(h+dot(delta,uv),delta*(float(cells*stepDir)/128.));
}
void main(){
 vec3 q=p,nn=n.xyz;
 vColor=col.rgb;vHeight=p.y;vField=vec2(col.a,n.w);
 if(instanced==4){
  mat4 skin=bones[int(joint.x)]*(1.-joint.z)+bones[int(joint.y)]*joint.z;
  // Match secondary motion in the colour and shadow passes.
  vField.x=0.;
  if(avatarDetail==1.){
   // Roll the four fingers around the grip, keeping the knuckles anchored.
   float t=clamp((.81-p.y)/.082,0.,1.),a=4.55*t;
   vec2 axis=vec2(cos(a),-sin(a));
   float radius=.034+p.x-.307+.018*t*t*t;
   q.xy=mix(p.xy,vec2(.277,.804)+radius*axis,gesture.x);
   nn.xy=mix(nn.xy,mat2(axis,vec2(-axis.y,axis.x))*nn.xy,gesture.x);
  }else if(avatarDetail==2.){
   float tail=clamp((1.52-p.y)*3.2,0.,1.);
   q.xz+=gesture.z*tail*vec2(.043*sin(time*8.-tail*3.),tail*(.15+.039*sin(time*13.-tail*4.)));
  }else if(avatarDetail==3.){
   vec3 center=vec3(.277,.804,-.59);
   float t=gesture.y,release=smoothstep(.48,.93,t);
   float a=t*4.6,cs=cos(a),sn=sin(a);
   float pulse=smoothstep(.08,.45,t)*(1.-smoothstep(.8,1.,t));
   q.xy=center.xy+mat2(cs,sn,-sn,cs)*(p.xy-center.xy)*pulse*(.74+release*2.6);
   q.z=center.z+(p.z-center.z)*pulse-release*.48;
   vField.x=1.;
  }else if(avatarDetail==4.)vField.x=.42+.62*sin(gesture.y*3.14159);
  q=(skin*vec4(q,1.)).xyz;
  nn=normalize(mat3(skin)*nn);
 }else if(instanced>=2){
  float t=n.x,angle=scale.x*6.28318,cs=cos(angle),sn=sin(angle);
  float dist=length(eye.xz-ip.xz);
  float fade=1.-smoothstep(grassRange*.57,grassRange*(.86+.14*scale.z),dist);
  if(instanced==3){
   fade=smoothstep(grassRange*.41,grassRange*.77,dist)*
        (1.-smoothstep(grassRange*.93,grassRange+10.+scale.z*6.,dist));
  }
  float gust=sin(dot(ip.xz,vec2(.73,.44))-time*2.3)+.42*sin(ip.z*1.64-time*3.6);
  float sweep=(.047+gust*wind*.11)*t*t;
  q.xz=mat2(cs,-sn,sn,cs)*p.xz*(.66+.46*scale.y)+vec2(sweep,sweep*.42);
  q.y=p.y*(.30+scale.y*1.32)-abs(sweep)*.14;
  if(instanced==3){q.xz*=2.25;q.y*=1.12;}
  // Narrow blades cannot carry the same contrast as a full-sized leaf.
  // Estimate the projected width in pixels before applying the tip glint.
  float pixels=(instanced==3?.094:.042)*focalPixels*fade/max(length(ip-eye),.1);
  float detail=smoothstep(.24,2.3,pixels);
  // Part the meadow locally under the player's stride.
  vec2 away=ip.xz-feet.xz;
  float press=(1.-smoothstep(.08,.47,length(away)))*(1.-smoothstep(.13,.47,abs(ip.y-feet.y)));
  q.y*=1.-press*.82;
  q.xz+=away*t*press*.71;
  q*=fade;
  if(t<.5)q.y+=(groundAt(ip.xz+q.xz,ip.y).x-ip.y)*(1.-t);
  q+=ip;
  nn=normalize(vec3(q.x-ip.x+.08, .46, q.z-ip.z));
  vHeight=t;
  vColor=mix(vec3(.14,.37,.25),vec3(.37,.66,.31),smoothstep(.0,.8,t));
  vColor=mix(vColor,vec3(.81,.91,.47),t*t*(.27+.41*scale.z));
  vColor*=n.y*(.83+.30*scale.z);
  vColor=mix(vColor,vColor*vec3(1.51,.93,.73)+vec3(.12,.03,.01),scale.w);
  vColor=mix(vColor,vec3(.98,.82,.39),smoothstep(.86,1.,scale.z)*t*t*.74);
  vec3 average=mix(vec3(.38,.625,.30),vec3(.66,.605,.21),scale.w);
  vColor=mix(average,vColor,.32+.68*detail);
  nn=mix(vec3(0.,1.,0.),nn,.25+.75*detail);
  vField=vec2(detail,scale.y);
 }else if(instanced==1){
  float s=sin(yaw),c=cos(yaw);
  mat2 r=mat2(c,-s,s,c);
  // Vary the actual branch spread, taper, twist and lean in bind space.
  // The packed yaw and tint are stable across seed replay, LOD and shadows.
  if(tree==1){
   vec3 shape=fract(vec3(yaw,tint,yaw+tint)*vec3(3.71,19.37,7.13))-.5;
   float crown=smoothstep(.2,5.8,p.y);
   vec2 spread=1.+crown*(shape.xy*.58+shape.z*(crown-.5)*.62);
   float twist=crown*shape.z*.94;
   mat2 spin=mat2(cos(twist),-sin(twist),sin(twist),cos(twist));
   q.xz=spin*(p.xz*spread)+shape.yx*.39*max(p.y,0.)*crown;
   q.y+=dot(p.xz,shape.xz)*.38*crown;
   nn.xz=spin*(nn.xz/spread);
   vColor*=1.+vec3(shape.y*.18,shape.x*.05,-shape.y*.11)*crown;
  }
  q.xz=r*(q.xz*scale.x);q.y*=scale.y;nn.xz=r*nn.xz;
  nn=normalize(nn/vec3(scale.x,scale.y,scale.x));
  if(footing.x>0.){
   if(footing.y>0.){
    vec2 slope=groundAt(ip.xz,ip.y).yz;
    vec2 lean=-footing.y*slope*inversesqrt(1.+dot(slope,slope));
    q.xz+=lean*q.y;
    nn.y-=dot(lean,nn.xz);
   }
   // Fit each contact vertex independently, including outlying pillars.
   // The shadow and color passes share this transform.
   float weight=1.-smoothstep(0.,footing.x,p.y);
   if(weight>0.){
    vec3 ground=groundAt(ip.xz+q.xz,ip.y);
    q.y+=weight*(ground.x-ip.y);
    nn.xz-=nn.y*ground.yz*weight;
   }
   q.y-=footing.z*scale.y;
   nn=normalize(nn);
  }
  if(aquatic==2&&tint<.92)vColor=mix(vColor,vColor.bgr,.67);
  if(aquatic==1){
   q.y+=swell(ip.xz,time,ip.y,.58,.4);
  }else if(aquatic==3){
   float flow=sin(time*1.32+ip.z*.71+p.y*1.18)+.45*cos(time*.82+ip.x+p.y*1.5);
   q.xz+=vec2(.13,.058)*flow*max(p.y,0.)*scale.y;
  }
  float gust=.68+.32*sin(time*.47+ip.x*.026+ip.z*.031);
  float bend=min(max(p.y,0.)*max(p.y,0.)*.075,1.45)*scale.y;
  float sway=sin(time*1.35+ip.x*.13+ip.z*.11)+.28*sin(time*2.7+ip.z*.12);
  q.x+=sway*wind*gust*bend;q.z+=sin(time*1.08+ip.x*.17)*wind*gust*bend*.42;
  // Only small plants use a draw limit. Ease them down before CPU culling.
  if(plantRange>0.)q*=1.-smoothstep(.66*plantRange,plantRange,length(eye.xz-ip.xz));
  q+=ip;vColor*=tint;
 }
 vWorld=q;vNormal=nn;vShadow=lightVP*vec4(q,1.);gl_Position=vp*vec4(q,1.);
}`;
// Both tiles are orthographic, with the same depth and independent grid
// snaps. Keep taps within each tile by ending the blend before its border.
Shaders.sunShadows=`
centroid in vec4 vShadow;
uniform int shadowOn;
uniform highp sampler2DShadow shadowTex;
uniform vec3 detailUV,shadowScale;

float tap(vec2 pixel,float z){
 return textureLod(shadowTex,vec3(pixel*vec2(.5,1.)*shadowScale.z,z),0.);
}
// Combine adjacent taps into hardware bilinear comparisons. Weights depend
// on subtexel position so the footprint moves continuously with the sun.
float filterSun(vec2 uv,float depth,bool detail){
 vec2 pixel=uv/shadowScale.z;
 vec2 center=floor(pixel+.5);
 vec2 f=pixel+.5-center;
 center-=.5;
 if(!detail){
  center.x+=1./shadowScale.z;
  float z=depth-.22*shadowScale.y*shadowScale.z;
  vec2 a=3.-2.*f,b=1.+2.*f;
  vec2 u=center+(2.-f)/a-1.,v=center+f/b+1.;
  return (a.x*a.y*tap(u,z)+b.x*a.y*tap(vec2(v.x,u.y),z)
         +a.x*b.y*tap(vec2(u.x,v.y),z)+b.x*b.y*tap(v,z))/16.;
 }
 float z=depth-.35*shadowScale.x*shadowScale.z;
 vec2 a=4.-3.*f,b=1.+3.*f;
 vec2 u=center+(3.-2.*f)/a-2.,v=center+(3.+f)/7.,w=center+f/b+2.;
 return (a.y*(a.x*tap(u,z)+7.*tap(vec2(v.x,u.y),z)+b.x*tap(vec2(w.x,u.y),z))
       +7.*(a.x*tap(vec2(u.x,v.y),z)+7.*tap(v,z)+b.x*tap(vec2(w.x,v.y),z))
       +b.y*(a.x*tap(vec2(u.x,w.y),z)+7.*tap(vec2(v.x,w.y),z)+b.x*tap(w,z)))/144.;
}
float sunlight(){
 if(shadowOn==0)return 1.;
 vec3 q=vShadow.xyz*.5;
 float edge=max(abs(q.x),abs(q.y));
 if(edge>=.485||abs(q.z)>=.5)return 1.;
 vec2 nearUV=q.xy*detailUV.z+detailUV.xy;
 float outer=smoothstep(.35,.48,max(abs(nearUV.x),abs(nearUV.y)));
 float detail=1.,wide=1.;
 if(outer<1.)detail=filterSun(nearUV+.5,q.z+.5,true);
 if(outer>0.)wide=filterSun(q.xy+.5,q.z+.5,false);
 float strength=smoothstep(.005,.105,sun.y)*(1.-smoothstep(.39,.485,edge));
 return mix(1.,mix(detail,wide,outer),strength);
}`;
Shaders.worldFS=`#version 300 es
${Shaders.common}
centroid in vec3 vWorld,vNormal,vColor;
centroid in vec2 vField;
centroid in float vHeight;
uniform vec3 eye,sun,contactUV,feet;
uniform mat4 bootL,bootR;
uniform float day,fogDist,cloudiness,time;
uniform int instanced;
${Shaders.sunShadows}
uniform sampler2D paint,contacts;
out vec4 frag;

// Thin, boot-aligned contact lobes detach naturally as each foot lifts.
float sole(mat4 boot){
 vec3 p=(vWorld-boot[3].xyz)*mat3(boot);
 p.y+=.06;
 p*=vec3(7.4,7.2,4.75);
 return 1.-smoothstep(.04,1.3,dot(p,p));
}
vec3 ground(inout vec3 n,float dist,vec2 imprint){
 vec2 p=vWorld.xz;
 vec3 brush=texture(paint,p*.125).rgb;
 vec3 wash=texture(paint,mat2(.072,.052,-.052,.072)*p).rgb;
 // The same mip chain projects onto both cliff faces without stretching.
 vec3 weights=n*n;weights*=weights;weights/=max(dot(weights,vec3(1.)),.001);
 float cliff=weights.x*texture(paint,vWorld.zy*vec2(.21,.39)).r+
             weights.z*texture(paint,vWorld.xy*vec2(.21,.39)).r+weights.y*brush.r;
 float marks=(cliff-.5)*.38+(wash.r-.5)*.24;
 float broad=noise(p*.094);
 float field=vField.y+marks*.68+.18*(broad-.5);
 float soil=1.-smoothstep(.08,.27,field+marks*.45);
 float cover=vField.x;
 vec3 turf=vColor*mix(vec3(.61,.84,1.05),vec3(1.12,1.06,.79),smoothstep(.36,.57,field));
 turf+=vec3(.093,.065,.01)*smoothstep(.65,.76,field);
 vec3 earth=mix(vec3(.38,.245,.195),vec3(.72,.57,.345),smoothstep(.23,.74,broad+marks));
 turf=mix(turf,earth,soil*.91);
 vec3 c=mix(vColor,turf,cover);
 c*=1.+marks*(.51+.48*cover);
 c*=mix(1.,.91,cover*smoothstep(12.,32.,dist));

 // Warm dry flats and pale snow pick up different wind-carved ridges.
 float snow=smoothstep(.57,.8,min(vColor.b,vColor.g))*smoothstep(.44,.71,vColor.r);
 float sand=smoothstep(.105,.31,vColor.r-vColor.b)*(1.-cover)*(1.-snow);
 float phase=dot(p,vec2(6.4,13.7))+sin(p.x*2.3+p.y)*1.8+broad*15.;
 float fine=1.-smoothstep(.42,2.4,fwidth(phase));
 float ripple=(sin(phase)+.24*sin(phase*2.))*.5;
 vec3 snowColor=mix(vec3(.56,.70,.83),vec3(.98,.99,1.),smoothstep(.06,.82,broad+marks*.65));
 c=mix(c,snowColor+vec3(.038)*ripple*fine,snow*.91);
 c*=1.+sand*(.134*ripple*fine+.16*(broad-.5));

 // Offset the exposed rock boundary by the brush pattern. Filter thin seams.
 float bare=(1.-cover)*(1.-sand)*(1.-snow);
 float rock=max(smoothstep(.14,.49,1.-n.y+marks*.31),bare*(1.-smoothstep(.34,.63,vColor.g))*.83);
 float strata=vWorld.y*3.8+dot(p,vec2(.32,-.16))+broad*4.+cliff*.69;
 float layer=sin(strata);
 float seam=1.-smoothstep(-1.,-.66,layer);
 float strataFade=1.-smoothstep(.45,2.,fwidth(strata));
 vec3 stone=mix(vec3(.26,.29,.36),vec3(.69,.61,.51),smoothstep(.16,.83,broad+marks));
 stone=mix(stone,stone*vColor*1.78,.46)*(.96+(.11*layer-.16*seam)*strataFade);
 c=mix(c,stone,rock);
 // Sand and darker gravel collect in alternating beds below the waterline.
 float wetBed=smoothstep(.0,.1,-vField.y);
 float shelf=smoothstep(.26,.67,wash.r*.45+broad*.55+marks*.62)*smoothstep(.68,.93,n.y);
 vec3 bed=mix(vec3(.18,.34,.36),vec3(.91,.75,.51),shelf);
 c=mix(c,bed*(1.+marks*.46+ripple*.1*fine),wetBed*.91);
 float chips=smoothstep(.14,.69,brush.b)*(.36+.58*soil)*(1.-smoothstep(7.,23.,dist));
 c=mix(c,mix(c*.61,vec3(.87,.76,.58),smoothstep(.42,.59,wash.r)),chips*(1.-snow));
 float petals=smoothstep(.09,.67,brush.g)*smoothstep(.04,.42,imprint.g);
 c=mix(c,vec3(1.,.66,.76)+wash.r*.17,petals);
 // Surface gradient in world metres. Fade relief before the fine strokes alias.
 float relief=marks*(.023+.051*rock)+.018*chips-.028*rock*seam;
 vec3 dx=dFdx(vWorld),dy=dFdy(vWorld),u=cross(dy,n),v=cross(n,dx);
 float det=dot(dx,u);
 vec2 gradient=vec2(dFdx(relief),dFdy(relief))+
  vec2(dFdx(ripple),dFdy(ripple))*fine*(.014*sand+.007*snow);
 vec3 grad=(gradient.x*u+gradient.y*v)*sign(det)/max(abs(det),.000001);
 n=normalize(n-clamp(grad,vec3(-.34),vec3(.34))*(1.-smoothstep(8.,34.,dist)));
 return c*(.72+.28*smoothstep(.0,1.45,vWorld.y));
}

void main(){
 vec3 n=normalize(vNormal);
 if(instanced==1&&!gl_FrontFacing)n=-n;
 float dist=length(vWorld-eye);
 vec2 uv=(vWorld.xz-contactUV.xy)*contactUV.z;
 vec2 imprint=texture(contacts,uv).rg*(1.-smoothstep(21.,27.,dist));
 vec3 c=instanced==0?ground(n,dist,imprint):vColor;
 float sh=sunlight();
 float cloudShade=mix(1.,.60,smoothstep(.28,.73,noise(vWorld.xz*.003+vec2(time*.007,time*.002)))*cloudiness);
 float d=max(dot(n,sun),0.)*(1.-cloudiness*.43)*cloudShade;
 vec3 sunTint=mix(vec3(1.,.49,.22),vec3(1.,.95,.79),smoothstep(.015,.64,sun.y));
 float direct=smoothstep(-.065,.15,sun.y);
 float moonlight=max(dot(n,moonDir),0.)*(1.-day)*(.16+.07*(1.-cloudiness));
 vec3 hemi=mix(vec3(.18,.29,.54),mix(vec3(.57,.76,.98),airTint,.19),day);
 float sky=.47+.20*max(n.y,0.);
 vec3 bounce=mix(vec3(.009,.015,.026),vec3(.17,.125,.114),day)*(1.-max(n.y,0.));
 float ao=1.-imprint.r*(instanced==0?.60:instanced>=2?.46:.32*(1.-smoothstep(.0,.75,vHeight)));
 float intensity=1.12-.24*smoothstep(.48,.96,sun.y);
 vec3 lit=c*(hemi*sky+bounce+sunTint*d*direct*intensity*(.06+.94*sh)+vec3(.48,.65,.96)*moonlight);
 if(instanced==1){
  lit*=mix(.82,1.06,smoothstep(.0,1.9,vHeight));
  float leaf=smoothstep(.03,.12,c.g-c.r)+smoothstep(.05,.17,c.b-c.g);
  float rim=pow(1.-max(0.,dot(n,normalize(eye-vWorld))),3.);
  lit+=sunTint*c*min(leaf,1.)*direct*sh*(.09+.28*rim);
 }
 if(instanced==2||instanced==3){
  float through=pow(max(0.,dot(normalize(vWorld-eye),sun)),3.);
  lit+=vec3(1.,.77,.27)*clamp(vHeight*vHeight,0.,1.)*(.07+through*.32)*vField.x*direct*sh;
 }
 float dusk=twilightAmount(sun);
 lit+=vec3(.22,.067,.035)*c*dusk*(.45+max(dot(n,sun),0.));
 if(instanced==4){
  float rim=pow(1.-max(0.,dot(n,normalize(eye-vWorld))),3.);
  // Broad painted light planes, cool silhouettes and bright spell facets.
  float band=smoothstep(.26,.38,d)*sh*direct;
  lit=mix(lit,c*(hemi*.64+sunTint*(.48*band+.08)),.22);
  lit+=c*(vec3(.145,.117,.11)+rim*vec3(.29,.34,.39))*(.45+.55*day);
  lit+=vField.x*c*vec3(.98,1.28,1.65);
 }else{
  vec3 offset=(vWorld-feet)*vec3(1.55,2.5,1.55);
  float r2=dot(offset,offset);
  if(r2<1.){
   float contact=max(sole(bootL),sole(bootR));
   ao*=1.-.19*(1.-smoothstep(.0,1.,r2))-.39*contact;
  }
  lit*=ao;
 }
 float subDepth=instanced==0?max(0.,-vField.y*15.875):0.;
 if(subDepth>.01||underwater>.01){
  vec2 bed=vWorld.xz+vWorld.y*.33;
  float pool=sin(bed.x*2.1+time*.94+sin(bed.y*2.64-time*.84))+
             sin(bed.y*2.3+time*.78+sin(bed.x*2.4+time*.7));
  float ray=(1.-smoothstep(.025,.22,abs(pool)))*(.56+.44*sin(bed.x*.73+bed.y*.62+time*.52))*(1.-smoothstep(7.,22.,dist));
  float strength=max(underwater,smoothstep(0.,.45,subDepth));
  if(instanced==1)lit+=c*day*underwater*.39;
  lit*=mix(vec3(1.),vec3(.62,1.05,1.11),strength*.85);
  lit+=day*strength*(.045+ray*.24)*vec3(.54,1.,.86)*max(.17,n.y);
  if(instanced==0)lit+=vec3(.09,.16,.14)*day*strength+c*.44*day*strength;
 }
 float fog=sceneFog(eye,vWorld,fogDist);
 // A short, cool veil separates overlapping trunks in humid air.
 float veil=(1.-exp(-max(0.,dist-4.)*.010))*day*(1.-underwater);
 fog+=veil*(1.-fog)*(.24+.16*smoothstep(.001,.004,mistParams.x));
 vec3 f=airColor(eye,vWorld,sun,day);
 float glow=pow(max(dot(normalize(vWorld-eye),sun),0.),5.);
 lit+=vec3(1.,.64,.29)*glow*direct*(1.-cloudiness)*(.035+.11*veil);
 f=mix(f,vec3(.59,.77,.95),day*.28*(1.-underwater));
 if(underwater>.01){
  vec3 dir=normalize(vWorld-eye);
  float beam=noise(dir.xz*12.+dir.y*4.+vec2(.09*time,.0));
  f+=vec3(.075,.16,.13)*smoothstep(.42,.88,beam)*underwater*day*(1.-smoothstep(10.,30.,dist));
 }
 frag=vec4(finishColor(mix(lit,f,clamp(fog,0.,1.))),1.);
}`;
Shaders.shadowFS=`#version 300 es
precision highp float;
precision highp int;void main(){}`;
Shaders.skyVS=`#version 300 es
precision highp float;
precision highp int;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p*2.-1.;gl_Position=vec4(uv,1.,1.);}`;
Shaders.skyFS=`#version 300 es
${Shaders.common}
in vec2 uv;uniform vec3 right,up,forward,eye,sun;uniform float aspect,tanFov,time,day,cloudiness,snow;out vec4 frag;
void main(){vec3 ray=normalize(forward+right*uv.x*aspect*tanFov+up*uv.y*tanFov);float y=max(ray.y,0.);float sd=max(dot(ray,sun),0.);vec3 horizon=fogColor(ray,sun,day);vec3 zen=mix(vec3(.006,.014,.045),mix(vec3(.062,.34,.72),airTint,.13),day);vec3 c=mix(horizon,zen,pow(y,.48));float tw=twilightAmount(sun);c+=vec3(.13,.035,.012)*tw*pow(sd,3.)*(1.-smoothstep(.05,.65,y));c+=vec3(1.,.60,.24)*pow(sd,12.)*.22*day;c+=vec3(1.,.89,.64)*pow(sd,180.)*.62*day;c=mix(c,vec3(1.,.96,.77),smoothstep(.99955,.99983,sd)*smoothstep(-.03,.08,sun.y));if(ray.y>.015){vec2 pos=eye.xz*.00025+ray.xz/(ray.y+.13)*.62+vec2(time*.005,time*.001);float cl=fb(pos*2.8+fb(pos*1.6)*.8);float m=smoothstep(.56-cloudiness*.22,.614-cloudiness*.16,cl)*smoothstep(.015,.12,ray.y);float edges=fb(pos*2.8+vec2(.04,.05));vec3 cloud=mix(vec3(.66,.79,.91),vec3(1.,.97,.88),smoothstep(.47,.62,edges)+pow(sd,9.)*.2);cloud=mix(vec3(.07,.10,.17),cloud,day);cloud=mix(cloud,vec3(.31,.39,.45)*(.35+.65*day),snow*.75);c=mix(c,cloud,m*.94);float beam=pow(sd,20.)*(.55+.45*noise(vec2(atan(ray.z,ray.x)*9.,time*.023)));float gaps=smoothstep(.28,.70,cloudiness)*(1.-m)*smoothstep(.02,.25,ray.y);c+=vec3(1.,.78,.49)*beam*gaps*day*.16;vec2 starUV=vec2(atan(ray.z,ray.x),asin(clamp(ray.y,-1.,1.)))*105.;vec2 sc=floor(starUV),sf=fract(starUV)-.5;float sr=hash(sc);vec2 center=vec2(hash(sc+17.),hash(sc+53.))*.55-.275;float star=step(.976,sr)*(1.-smoothstep(.022,.12,length(sf-center)))*(1.-smoothstep(.04,.34,day))*smoothstep(.04,.24,ray.y);c+=vec3(.72,.83,1.)*star*(.75+.25*sin(time*.8+sr*80.))*(1.-m);float aurora=pow(max(0.,sin(ray.x*13.+sin(ray.z*6.+time*.04)*2.)),5.)*smoothstep(.08,.25,ray.y)*(1.-smoothstep(.26,.70,ray.y));float polar=smoothstep(.72,.96,noise(eye.xz*.00013));c+=vec3(.12,.55,.35)*aurora*polar*(1.-day)*(1.-m)*.58;float moon=dot(ray,moonDir);float moonDisk=smoothstep(.99925,.99955,moon)*(1.-day)*(1.-m);float moonHalo=pow(max(moon,0.),150.)*.12*(1.-day)*(1.-m);c+=vec3(.45,.59,.85)*moonHalo;c=mix(c,vec3(.83,.89,.98),moonDisk);}float meteorClock=time*.09;float age=fract(meteorClock);float visibleMeteor=step(.55,hash(vec2(floor(meteorClock),21.)))*smoothstep(0.,.025,age)*(1.-smoothstep(.11,.17,age))*(1.-day)*(1.-cloudiness);vec2 mp=vec2(hash(vec2(floor(meteorClock),41.))*1.6-.8,.65-age*1.5);vec2 q=ray.xy-mp;float along=dot(q,normalize(vec2(.8,.6)));float across=dot(q,normalize(vec2(-.6,.8)));float trail=(1.-smoothstep(.0015,.008,abs(across)))*smoothstep(-.11,-.015,along)*(1.-smoothstep(.002,.025,along));c+=vec3(.75,.89,1.)*trail*visibleMeteor*step(.05,ray.y);
 // Keep the horizon submerged where a short draw distance exposes the sky.
 if(underwater>0.)c=mix(c,airColor(eye,eye+ray,sun,day),underwater);
 frag=vec4(finishColor(c),1.);}`;
Shaders.waterVS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0)in vec3 p;
layout(location=2)in vec3 col;
uniform mat4 vp,lightVP;
centroid out vec4 vShadow;
uniform vec3 eye;
uniform float time;
out vec3 w;
out float depth,temp,cascade;
${Shaders.swell}
void main(){
 w=p;depth=-col.x;temp=col.y;cascade=col.z;
 if(cascade<.5){
  float offset=swell(p.xz,time,p.y-.035,depth,temp)*(1.-smoothstep(85.,120.,distance(p.xz,eye.xz)));
  w.y+=offset;depth+=offset;
 }
 vShadow=lightVP*vec4(w,1.);
 gl_Position=vp*vec4(w,1.);
}`;
Shaders.waterFS=`#version 300 es
${Shaders.common}
in vec3 w;
in float depth,temp,cascade;
uniform vec3 eye,sun;
uniform float day,time,fogDist,cloudiness;
uniform vec4 rings[6];
uniform int wakeOn;
${Shaders.sunShadows}
out vec4 frag;
void main(){
 if(depth<=.001)discard;
 float sh=sunlight();
 vec3 shade=mix(vec3(.57,.70,.81),vec3(1.),sh);
 vec2 p=w.xz;
 float fog=sceneFog(eye,w,fogDist);
 if(cascade>.5){
  float flow=depth*5.-time*2.6;
  float streak=noise(vec2(p.x*2.7+p.y*2.1,flow));
  float foam=smoothstep(.30,.76,streak*.65+.35*sin(flow*2.)*.5+.175);
  vec3 c=mix(vec3(.24,.63,.66),vec3(.91,.98,.96),foam)*(.38+.62*day)*shade;
  frag=vec4(finishColor(mix(c,airColor(eye,w,sun,day),fog)),.88);return;
 }
 vec3 v=normalize(eye-w);
 float dist=length(eye-w),nearby=1.-smoothstep(12.,54.,dist);
 float ice=1.-smoothstep(.20,.245,temp);
 float ripples=0.;
 vec2 offset=vec2(0.);
 if(wakeOn==1&&dist<16.){
  for(int i=0;i<6;i++){
   vec2 delta=p-rings[i].xy;
   float age=time-rings[i].z;
   float r=length(delta),edge=r-.15-1.62*age;
   float amp=rings[i].w*(1.-smoothstep(.08,1.62,age));
   float line=(1.-smoothstep(.02,.17+.08*age,abs(edge)))*amp;
   offset+=delta/max(.09,r)*line*edge*2.;
   ripples+=line*(.62+.38*cos(40.*edge));
  }
 }
 float change=noise(p*.83+vec2(time*.22,-time*.15));
 float curl=noise(p*2.15+vec2(-time*.23,time*.34));
 float a=.335*p.x+.193*p.y-1.43*time;
 float b=-.186*p.x+.471*p.y-1.81*time;
 float d=.67*p.x-.316*p.y-2.09*time;
 vec2 slope=vec2(.034,.020)*cos(a)+vec2(-.010,.025)*cos(b)+vec2(.018,-.009)*cos(d);
 slope+=nearby*(vec2(.052,.025)*cos(p.x*2.2+p.y+change*4.-time*2.45)+
                vec2(-.024,.058)*sin(p.y*3.4-p.x*1.4+curl*2.+time*1.56));
 slope*=.55+.45*smoothstep(.15,1.5,depth);
 vec3 n=normalize(vec3(-slope.x+offset.x,1.,-slope.y+offset.y));
 float incidence=clamp(dot(n,v),0.,1.);
 float fresnel=.045+.87*pow(1.-incidence,4.);
 float path=depth/max(.28,incidence);
 float deep=1.-exp(-path*.19);
 vec3 pale=mix(vec3(.17,.68,.63),vec3(.19,.78,.73),change);
 vec3 base=mix(pale,vec3(.018,.25,.37),deep);
 base=mix(base,vec3(.024,.14,.25),smoothstep(8.,28.,path));
 vec3 reflected=reflect(-v,n);
 vec3 sky=mix(fogColor(reflected,sun,day),mix(vec3(.02,.035,.11),vec3(.23,.57,.88),day),
  smoothstep(.04,.79,reflected.y));
 float cloud=noise(reflected.xz*4.3/max(.23,reflected.y)+vec2(time*.018,0.));
 sky=mix(sky,vec3(.94,.96,1.),day*smoothstep(.53,.79,cloud)*(.16+.46*cloudiness));
 vec3 c=mix(base*(.18+.82*day)*shade,sky,fresnel);
 float spec=max(dot(reflect(-sun,n),v),0.);
 float glint=(pow(spec,136.)+.38*pow(spec,22.))*smoothstep(-.03,.12,sun.y)*(1.-.57*cloudiness);
 c+=vec3(1.,.84,.56)*glint*sh;
 c+=vec3(.46,.61,.9)*pow(max(dot(reflect(-moonDir,n),v),0.),72.)*(1.-day);
 float surf=depth+.21*(change-.5)+.08*sin(time*1.7+a);
 float crest=1.-smoothstep(.02,.118,abs(surf-.13));
 float lace=1.-smoothstep(.0,.086,abs(surf-.47-.086*sin(b*3.+time)));
 float foam=clamp(crest*.85+lace*smoothstep(.32,.62,curl)*.78+
  ripples*(.42+.62*curl)+smoothstep(.73,.89,curl)*nearby*.26,0.,1.);
 c=mix(c,vec3(.89,1.,.95)*(.28+.72*day)*shade,foam);
 float alpha=mix(.22,.93,1.-exp(-path*.27));
 alpha=mix(alpha,1.,max(fresnel,foam*.96));
 // From below, a bright opening overhead grades into reflected blue.
 float windowLight=smoothstep(.56,.77,dot(n,-v));
 vec3 underside=mix(vec3(.016,.27,.34),vec3(.49,.89,.86),windowLight);
 underside+=vec3(.5,.69,.61)*pow(max(dot(-v,sun),0.),40.);
 c=mix(c,underside*(.21+.79*day)+foam*.25,underwater);
 alpha=mix(alpha,.94,underwater);
 float crack=pow(abs(sin(p.x*.8+change*4.)*sin(p.y*.6+curl)),12.);
 c=mix(c,vec3(.66,.81,.85)*(.35+.65*day)*shade-crack*.11,ice);
 c=mix(c,airColor(eye,w,sun,day),fog);
 frag=vec4(finishColor(c),mix(alpha,.99,ice)*smoothstep(.0,.075,depth));
}`;

// Snowfall: GPU only, no per-particle CPU work.
Shaders.weatherFS=`#version 300 es
${Shaders.common}
in vec2 uv;uniform float time,snow,aspect;out vec4 frag;
void main(){vec2 p=uv*vec2(aspect,1.);float flakes=0.;for(int i=0;i<3;i++){float j=float(i);vec2 q=p*(17.+j*13.);q.x+=sin(time*.65+q.y*.2)*.65;q.y+=time*(1.8+j*.9);vec2 cell=floor(q),f=fract(q)-.5;float d=length(f);flakes+= (1.-smoothstep(.035,.10,d))*step(1.-snow*.35,hash(cell+j*37.))*.70;}frag=vec4(vec3(.94,.97,1.),clamp(flakes,0.,.65));}`;

Shaders.faunaVS=`#version 300 es
precision highp float;
precision highp int;
uniform mat4 vp;uniform vec3 anchor;uniform float time,variant,pixelScale;uniform int kind;
out float phase;out float life;
void main(){float i=float(gl_VertexID),a=i*2.399+variant*6.283;life=1.;phase=time*(kind==1?10.:2.)+a;vec3 p=anchor;float radius=kind==1?2.8:3.8;float orbit=time*(kind==1?.7:.31)+a;p.x+=cos(orbit)*radius+sin(orbit*1.7+a)*radius*.12;p.z+=sin(orbit)*radius+cos(orbit*1.5+a)*radius*.13;p.y+=kind==1?sin(phase*.5)*.38:sin(phase*.7)*.5;if(kind==3||kind==4){float fall=fract(time*.105+i*.173+variant);life=smoothstep(0.,.12,fall)*(1.-smoothstep(.78,1.,fall));p=anchor+vec3(cos(a+time*.7)*2.8+fall*2.,3.2-fall*3.1,sin(a+time*.5)*2.8);phase=time*2.+a;}
 float size=kind==1?.24:kind==3?.18:kind==4?.09:.13;
 if(kind==5){
  // Individual ballistic droplets fan out from the last strong contact.
  float t=time-variant,rand=fract(i*.618),v=1.35+rand*1.64;
  float y=t*(v-4.905*t);
  p=anchor+vec3(cos(a)*(.14+t*(2.-rand)),y,sin(a)*(.14+t*(2.-rand)));
  life=smoothstep(0.,.06,y);
  size=.019+.032*rand;
 }else if(kind==6){
  float t=fract(time*.48+i*.176);
  p=anchor+vec3(.21*cos(a+time*2.),variant*t,.18*sin(a+time*2.));
  life=smoothstep(.02,.22,t)*(1.-smoothstep(.74,1.,t));
  size=.019+.043*fract(i*.45);
 }
 gl_Position=vp*vec4(p,1.);
 gl_PointSize=clamp(pixelScale*size/max(gl_Position.w,.1),1.,24.);}
`;
Shaders.faunaFS=`#version 300 es
precision highp float;
precision highp int;
uniform int kind;uniform float daylight;in float phase;in float life;uniform float fade;out vec4 frag;
void main(){vec2 p=gl_PointCoord*2.-1.;float a=0.;vec3 c=vec3(.14,.20,.23);if(kind>=5){
  float d=length(p);
  float rim=smoothstep(.38,.82,d);
  float glint=1.-smoothstep(.08,.39,length(p+vec2(.32,.44)));
  c=vec3(.74,.96,1.)*(.28+.72*daylight);
  a=(1.-smoothstep(.78,1.,d))*(kind==5?.88:.08+.47*rim+.82*glint);
 }else if(kind==1){float spread=.22+.55*abs(sin(phase));vec2 q=vec2((abs(p.x)-spread*.52)/spread,p.y);a=(1.-smoothstep(.45,.85,length(q*vec2(1.,1.3))))*smoothstep(.04,.3,daylight);c=mix(vec3(.32,.16,.08),vec3(1.,.63,.18),1.-smoothstep(.35,.72,length(q)));}else if(kind>=3){float co=cos(phase),si=sin(phase);vec2 q=mat2(co,-si,si,co)*p;q.x/=max(.23,abs(cos(phase*.7)));a=(1.-smoothstep(.68,.95,length(q*vec2(1.45,.78))))*smoothstep(.03,.35,daylight);c=kind==4?mix(vec3(1.,.48,.62),vec3(1.,.91,.87),.5+.5*sin(phase)):mix(vec3(.63,.23,.08),vec3(.97,.72,.25),.5+.5*sin(phase*.21));}else{float d=length(p);float blink=.12+.88*pow(.5+.5*sin(phase),2.);a=(1.-smoothstep(.0,1.,d))*blink*(1.-smoothstep(.12,.38,daylight));c=mix(vec3(.6,.91,.30),vec3(1.,1.,.76),1.-smoothstep(.05,.38,d));}a*=life*fade;if(a<.015)discard;frag=vec4(c,a);}
`;

// Low-memory path. Select a tangent to the local edge, filter only along
// that direction and reject a wider filter if it would create a halo.
Shaders.fxaaFS=`#version 300 es
precision highp float;
uniform highp sampler2D scene;
out vec4 frag;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 at(vec2 p){return textureLod(scene,p,0.).rgb;}
void main(){
 vec2 px=1./vec2(textureSize(scene,0));
 vec2 uv=gl_FragCoord.xy*px;
 vec3 c=at(uv);
 float m=luma(c);
 float nw=luma(at(uv+px*vec2(-1,1))),ne=luma(at(uv+px));
 float sw=luma(at(uv-px)),se=luma(at(uv+px*vec2(1,-1)));
 float lo=min(m,min(min(nw,ne),min(sw,se)));
 float hi=max(m,max(max(nw,ne),max(sw,se)));
 if(hi-lo<max(.025,hi*.092)){frag=vec4(c,1.);return;}
 vec2 dir=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se));
 float damp=max(.008,(nw+ne+sw+se)*.03125);
 dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+damp),vec2(-6.),vec2(6.))*px;
 vec3 inner=.5*(at(uv-dir/6.)+at(uv+dir/6.));
 vec3 wide=inner*.5+.25*(at(uv-dir*.5)+at(uv+dir*.5));
 float y=luma(wide);
 vec3 result=(y<lo||y>hi)?inner:wide;
 frag=vec4(mix(c,result,.85),1.);
}`;
