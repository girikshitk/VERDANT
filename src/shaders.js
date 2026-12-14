/* WebGL2 shaders: GPU-driven wind, terrain microdetail, aerial perspective and water. */
const Shaders={};
Shaders.common=`precision highp float;
precision highp int;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.;a*=.5;}return s;}
vec3 fogColor(vec3 ray,vec3 sun,float day){float g=pow(max(dot(ray,sun),0.),8.);return mix(vec3(.035,.072,.115),mix(vec3(.68,.79,.80),vec3(.95,.74,.49),g*.55),day);}
vec3 finishColor(vec3 c){return pow(max(c,vec3(0.)),vec3(.92));}
`;
Shaders.worldVS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 col;layout(location=3)in vec3 ip;layout(location=4)in vec2 scale;layout(location=5)in float yaw;layout(location=6)in float tint;
uniform mat4 vp;uniform int instanced;uniform float time,wind;out vec3 vWorld,vNormal,vColor;out float vHeight;uniform mat4 lightVP;out vec4 vShadow;
void main(){vec3 q=p,nn=n;vColor=col;vHeight=p.y;if(instanced==1){float s=sin(yaw),c=cos(yaw);mat2 r=mat2(c,-s,s,c);q.xz=r*(q.xz*scale.x);q.y*=scale.y;nn.xz=r*nn.xz;nn=normalize(nn/vec3(scale.x,scale.y,scale.x));float sway=sin(time*1.5+ip.x*.23+ip.z*.31)+.5*sin(time*2.7+ip.z*.12);q.x+=sway*wind*min(p.y*p.y*.09,1.5)*scale.y;q.z+=cos(time*1.2+ip.x*.2)*wind*min(p.y*.15,1.)*scale.y;q+=ip;vColor*=tint;}
vWorld=q;vNormal=nn;vShadow=lightVP*vec4(q,1.);gl_Position=vp*vec4(q,1.);}`;
Shaders.worldFS=`#version 300 es
${Shaders.common}
in vec3 vWorld,vNormal,vColor;in float vHeight;in vec4 vShadow;uniform vec3 eye,sun;uniform float day,fogDist,cloudiness,precip;uniform int instanced,shadowOn;uniform sampler2D shadowTex;out vec4 frag;
float shadow(vec3 n){if(shadowOn==0)return 1.;vec3 q=vShadow.xyz/vShadow.w*.5+.5;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;float bias=max(.00045,.0016*(1.-max(dot(n,sun),0.)));float s=0.;vec2 texel=1./vec2(textureSize(shadowTex,0));for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=q.z-bias<=texture(shadowTex,q.xy+vec2(x,y)*texel).r?1.:0.;return mix(.48,1.,s/9.);}
void main(){vec3 n=normalize(vNormal);if(instanced==1&&!gl_FrontFacing)n=-n;float dist=length(vWorld-eye);vec3 c=vColor;if(instanced==0){float micro=noise(vWorld.xz*2.4)*.12+noise(vWorld.xz*.55)*.10-.11;float grit=noise(vWorld.xz*6.2);c*=1.+micro+grit*.045;float steep=smoothstep(.28,.69,1.-n.y);vec3 stone=mix(vec3(.39,.39,.36),vec3(.69,.66,.57),noise(vWorld.xz*.11+vWorld.y*.22));stone*=.91+.09*sin(vWorld.y*.43+noise(vWorld.xz*.04)*4.);c=mix(c,stone,steep*.83);if(vWorld.y<.3)c*=.73;else if(vWorld.y<1.4)c*=.89;}
float d=max(dot(n,sun),0.)*(1.-cloudiness*.45);float ambient=.48+.20*max(n.y,0.);float sh=shadow(n);vec3 sunTint=mix(vec3(1.,.68,.38),vec3(1.,.96,.81),smoothstep(.05,.7,sun.y));vec3 lit=c*(mix(vec3(.19,.28,.43),vec3(.69,.79,.85),day)*ambient+sunTint*d*day*.68*sh);if(instanced==1)lit*=mix(.81,1.04,smoothstep(0.,2.2,vHeight));lit*=1.-precip*.13;float fog=1.-exp(-pow(dist/fogDist,1.43));fog=max(fog,1.-exp(-dist*.0005*exp(-max(vWorld.y,0.)*.035)));vec3 ray=normalize(vWorld-eye);vec3 f=fogColor(ray,sun,day);if(eye.y<0.){fog=1.-exp(-dist*.08);f=vec3(.12,.35,.40);}frag=vec4(finishColor(mix(lit,f,clamp(fog,0.,1.))),1.);}`;
Shaders.shadowFS=`#version 300 es
precision highp float;
precision highp int;void main(){}`;
Shaders.skyVS=`#version 300 es
precision highp float;
precision highp int;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p*2.-1.;gl_Position=vec4(uv,1.,1.);}`;
Shaders.skyFS=`#version 300 es
${Shaders.common}
in vec2 uv;uniform vec3 right,up,forward,eye,sun;uniform float aspect,tanFov,time,day,cloudiness,precip;out vec4 frag;
void main(){vec3 ray=normalize(forward+right*uv.x*aspect*tanFov+up*uv.y*tanFov);float y=max(ray.y,0.);float sd=max(dot(ray,sun),0.);vec3 horizon=fogColor(ray,sun,day);vec3 zen=mix(vec3(.009,.017,.055),vec3(.15,.43,.68),day);vec3 c=mix(horizon,zen,pow(y,.46));c+=vec3(1.,.60,.24)*pow(sd,12.)*.22*day;c+=vec3(1.,.89,.64)*pow(sd,180.)*.62*day;c=mix(c,vec3(1.,.96,.77),smoothstep(.99935,.99975,sd)*day);if(ray.y>.015){vec2 pos=eye.xz*.00025+ray.xz/(ray.y+.13)*.62+vec2(time*.005,time*.001);float cl=fb(pos*2.8+fb(pos*1.6)*.8);float m=smoothstep(.60-cloudiness*.22,.77-cloudiness*.16,cl)*smoothstep(.015,.12,ray.y);float edges=fb(pos*2.8+vec2(.04,.05));vec3 cloud=mix(vec3(.52,.63,.70),vec3(1.,.94,.81),smoothstep(.43,.68,edges)+pow(sd,9.)*.2);cloud=mix(vec3(.07,.10,.17),cloud,day);cloud=mix(cloud,vec3(.31,.39,.45)*(.35+.65*day),precip*.75);c=mix(c,cloud,m*.94);float star=step(.9985,hash(floor(ray.xz/(ray.y+.23)*700.)))*(1.-day)*smoothstep(.04,.3,ray.y);c+=star*.62*(1.-m);float aurora=pow(max(0.,sin(ray.x*13.+sin(ray.z*6.+time*.04)*2.)),5.)*smoothstep(.08,.25,ray.y)*(1.-smoothstep(.26,.70,ray.y));float polar=smoothstep(.72,.96,noise(eye.xz*.00013));c+=vec3(.12,.55,.35)*aurora*polar*(1.-day)*(1.-m)*.58;float moon=dot(ray,normalize(vec3(-sun.x,max(.13,-sun.y),-sun.z)));c=mix(c,vec3(.82,.87,.82),smoothstep(.9990,.99945,moon)*(1.-day));}frag=vec4(finishColor(c),1.);}`;
Shaders.waterVS=`#version 300 es
precision highp float;
precision highp int;layout(location=0)in vec3 p;layout(location=2)in vec3 col;uniform mat4 vp;out vec3 w;out float depth;out float temp;void main(){w=p;depth=-col.x;temp=col.y;gl_Position=vp*vec4(p,1.);}`;
Shaders.waterFS=`#version 300 es
${Shaders.common}
in vec3 w;in float depth,temp;uniform vec3 eye,sun;uniform float day,time,fogDist,cloudiness,precip;out vec4 frag;
void main(){if(depth<=.025)discard;vec2 p=w.xz;float a=sin(p.x*.56+p.y*.21+time*1.35),b=cos(p.y*.72-p.x*.14-time*1.1),d=sin(p.x*1.7-p.y*1.3+time*2.1);vec3 n=normalize(vec3(a*.10+d*.035,1.,b*.12+d*.025));vec3 v=normalize(eye-w);float f=pow(1.-max(dot(n,v),0.),3.);vec3 shallow=vec3(.18,.61,.57),deep=vec3(.055,.26,.36);vec3 base=mix(shallow,deep,smoothstep(0.,13.,depth));vec3 reflected=reflect(-v,n);vec3 sky=fogColor(reflected,sun,day);vec3 c=mix(base*(.27+.73*day),sky,.18+.67*f);float spec=pow(max(dot(reflect(-sun,n),v),0.),72.)*day;float caustic=pow(max(0.,sin(p.x*2.3+sin(p.y*1.7+time)*2.)*sin(p.y*2.1+time*.5)),6.);c+=vec3(.24,.35,.24)*caustic*(1.-smoothstep(0.,4.,depth))*day;float foam=(1.-smoothstep(.0,1.7,depth+noise(p*1.5+time*.15)*.8))*smoothstep(.32,.7,noise(p*.9+time*.12));c=mix(c,vec3(.84,.91,.85)*(.35+.65*day),foam*.8);c+=vec3(1.,.83,.5)*spec*.8;float ice=1.-smoothstep(.17,.24,temp);float crack=pow(abs(sin(p.x*.8+noise(p*.3)*5.)*sin(p.y*.6+noise(p*.2)*6.)),12.);c=mix(c,vec3(.66,.81,.85)*(.35+.65*day)-crack*.11,ice);float fog=1.-exp(-pow(length(eye-w)/fogDist,1.43));c=mix(c,fogColor(normalize(w-eye),sun,day),fog);frag=vec4(finishColor(c),mix(mix(.62,.94,max(f,smoothstep(0.,5.,depth))),.98,ice));}`;

// Screen-space precipitation: GPU only, no per-particle CPU work.
Shaders.weatherFS=`#version 300 es
${Shaders.common}
in vec2 uv;uniform float time,rain,snow,aspect;out vec4 frag;
void main(){vec2 p=uv*vec2(aspect,1.);float a=0.;for(int i=0;i<3;i++){float j=float(i);vec2 q=p*vec2(95.+j*45.,23.+j*13.);q.x+=q.y*.32;q.y+=time*(22.+j*11.);vec2 cell=floor(q),f=fract(q);float r=hash(cell+17.*j);float streak=(1.-smoothstep(.018,.08,abs(f.x-.5)))*smoothstep(.05,.23,f.y)*(1.-smoothstep(.70,.95,f.y));a+=streak*step(1.-rain*.25,r)*.23;}float flakes=0.;for(int i=0;i<3;i++){float j=float(i);vec2 q=p*(17.+j*13.);q.x+=sin(time*.65+q.y*.2)*.65;q.y+=time*(1.8+j*.9);vec2 cell=floor(q),f=fract(q)-.5;float d=length(f);flakes+= (1.-smoothstep(.035,.10,d))*step(1.-snow*.35,hash(cell+j*37.))*.70;}frag=vec4(mix(vec3(.72,.84,.91),vec3(.94,.97,1.),snow),clamp(a+flakes,0.,.65));}`;
