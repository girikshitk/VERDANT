/* VERDANT II: continuous deterministic geography, climate and regional geology. Metres. */
(function(g){'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)},S=(a,b,x)=>smooth((x-a)/(b-a));
let SEED=924;function setSeed(v){SEED=v|0}function hash(x,z,s=0){let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(SEED+s,1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}function noise(x,z,s=0){let ix=Math.floor(x),iz=Math.floor(z),u=smooth(x-ix),v=smooth(z-iz);return mix(mix(hash(ix,iz,s),hash(ix+1,iz,s),u),mix(hash(ix,iz+1,s),hash(ix+1,iz+1,s),u),v)*2-1}function fb(x,z,s=0,n=4){let sum=0,a=.55;for(let i=0;i<n;i++){sum+=noise(x,z,s+i*37)*a;x=x*2.03+13.1;z=z*2.03-7.3;a*=.49}return sum}
function ridged(x,z,s){let a=.55,v=0;for(let i=0;i<4;i++){v+=(1-Math.abs(noise(x,z,s+i*31)))**2*a;x=x*2.08+11;z=z*2.08-9;a*=.48}return v}
// A continuous island/continent field, regional uplift, valley erosion approximation and climate bands.
function relief(x,z){let wx=x+fb(x*.00065,z*.00065,100,3)*430,wz=z+fb(x*.00065,z*.00065,200,3)*430;let cont=fb(wx*.00024,wz*.00024,19,4),land=S(-.24,.08,cont),uplift=S(.02,.42,fb(wx*.00072,wz*.00072,125,4)),ridge=ridged(wx*.0019,wz*.0019,31),hill=fb(wx*.0025,wz*.0025,88,3),geology=fb(wx*.00048,wz*.00048,334,3)*.5+.5;
let h=-25+land*(37+cont*83+hill*38)+land*uplift*(30+ridge*250);let hot=clamp(.53+fb(wx*.00024,wz*.00024,61,4)*1.05+Math.sin(z*.00021)*.29),wet=clamp(.51+fb(wx*.00052,wz*.00052,73,4)*1.15+Math.sin(x*.00014+1.1)*.13);let dry=S(.53,.79,hot)*(1-S(.25,.47,wet));let dune= dry*(1-S(.22,.54,uplift))*land;h+=dune*(Math.sin(wx*.037+Math.sin(wz*.014)*2.5)*4+Math.sin(wx*.012-wz*.023)*5);let mesa=dry*S(.48,.68,geology)*land;let terrace=4.7;h=mix(h,Math.floor(h/terrace)*terrace+terrace*S(.2,.78,(h/terrace)-Math.floor(h/terrace)),mesa*.78);let karst=S(.59,.79,wet)*S(.42,.7,hot)*S(.58,.77,geology)*land;h+=karst*ridged(x*.006,z*.006,811)**5*65;
let volcanic=S(.68,.83,geology)*land;let crater=1-Math.abs(noise(wx*.0015,wz*.0015,442));h+=volcanic*(crater**5*85- (1-S(.02,.16,Math.abs(crater-.90)))*17);h+=fb(x*.018,z*.018,56,3)*(2.2+uplift*5)+noise(x*.18,z*.18,57)*.25;
// A handcrafted *distribution* at spawn, not authored geometry: all details remain seeded.
let near=1-S(450,1500,Math.hypot(x,z));let lake=Math.exp(-((x+220)**2/26000+(z+190)**2/39000))*47;let peaks=Math.exp(-((x-470)**2/100000+(z+600)**2/150000))*(75+ridge*120)+Math.exp(-((x+650)**2/150000+(z+850)**2/180000))*(40+ridge*85);let local=19+Math.sin(x*.005)*5+Math.cos(z*.004+1.1)*6+fb(x*.007,z*.007,12,4)*12+peaks-lake;h=mix(h,local,near);hot=mix(hot,.57,near*.85);wet=mix(wet,.65,near*.7);
return {h,hot,wet,uplift:Math.max(uplift,near*S(60,150,h)),geology,wx,wz,near,land};}
function fields(x,z){let r=relief(x,z),{h,hot,wet,uplift,geology,wx,wz,near,land}=r;
// Branching warped contour valleys. Water follows locally varying channel elevation, not sea level.
let river=Math.abs(noise(wx*.00092,wz*.00092,321)+.17*noise(wx*.004,wz*.004,322));let flood=(1-S(.025,.105,river))*S(3,18,h)*(1-uplift*.75)*S(.22,.55,wet)*(1-near*.88);let floor=h-7-flood*8;let level=Math.max(0,floor+3.0);h=mix(h,floor,flood);let water=level*S(.63,.90,flood);
// Regionally sparse inland basins. Each has a constant surface height; overlap is deterministic.
let cell=880,ix=Math.floor(x/cell),iz=Math.floor(z/cell);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let a=ix+i,b=iz+j;if(hash(a,b,781)>.22)continue;let cx=(a+.18+.64*hash(a,b,782))*cell,cz=(b+.18+.64*hash(a,b,783))*cell,rx=65+hash(a,b,784)*120,rz=55+hash(a,b,785)*105,dist=Math.hypot((x-cx)/rx,(z-cz)/rz);if(dist>=1.5)continue;let center=relief(cx,cz);if(center.h<10||center.h>125||center.wet<.34)continue;let lakeLevel=center.h-5,blend=1-S(.77,1.5,dist);h=mix(h,lakeLevel-7+dist*dist*6.5,blend);water=Math.max(water,lakeLevel*(1-S(1.02,1.35,dist)));}
let temp=clamp(hot-h*.0019),moist=clamp(wet+S(.08,.65,flood)*.14+S(0,30,water-h)*.13+noise(x*.008,z*.008,900)*.045);return {h,temp,wet:moist,mountain:uplift,volcanic:geology,river,water:Math.max(0,water),geology,land,patch:noise(x*.003,z*.003,901)};}
const B=[['Deep Ocean','#17465d'],['Kelp Coast','#417d79'],['Golden Beach','#e5cd92'],['Salt Marsh','#80996c'],['Temperate Meadow','#82aa5e'],['Wildflower Prairie','#98b66c'],['Oak Woodland','#678d4c'],['Ancient Forest','#426e49'],['Boreal Taiga','#50786a'],['Alpine Meadow','#9fac7a'],['Snowfield','#e1e9e7'],['Glacier Peaks','#b4d3dd'],['Arctic Tundra','#a6a69b'],['Tropical Rainforest','#488c52'],['Bamboo Grove','#82a84d'],['Savanna','#c1ac63'],['Red Desert','#c87a49'],['Sand Sea','#e4bf7e'],['Badlands','#b76e50'],['Highland Scrub','#a49c72'],['Volcanic Highlands','#615d62'],['Cherry Blossom Valley','#9db280'],['Mangrove Wetland','#648d72'],['Rocky Coast','#959d94'],['Heather Moor','#a18b9c'],['Autumn Forest','#ac8a56'],['Coastal Dunes','#d6bd83'],['Mediterranean Hills','#a3a879'],['Sequoia Cathedral','#55724b'],['Silver Birch Grove','#9cad78'],['Aspen Highlands','#c4b26a'],['Cloud Forest','#759b83'],['Limestone Karst','#b4b8a0'],['Painted Canyon','#cb8a6a'],['Obsidian Fields','#514e56'],['Salt Flats','#e5d7b9'],['Ice Fjord','#b0c6cc'],['Glacial Moraine','#929da2'],['Peat Bog','#736f5b'],['Fern Gully','#6e9b61'],['Lavender Heath','#ad91bc'],['Joshua Desert','#c6ac75'],['Coral Lagoon','#6cb2a6'],['Emerald Wetlands','#73a77d'],['Crystal Barrens','#98a3bd'],['Sunflower Steppe','#c3b465'],['Rainshadow Steppe','#b5a083'],['River Floodplain','#8ca976'],['Freshwater Lake','#457d83'],['Juniper Plateau','#929b70'],['Frozen Lake','#bfd4da'],['Alpine Scree','#9da3a0']];
const rgb=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255],palette=B.map(b=>rgb(b[1]));
function biome(f,x,z){let {h,temp:t,wet:w,geology:v,water,patch:p,mountain:m}=f;let dep=water-h;if(dep>1.1){if(water>1)return t<.22?50:48;if(h<-16)return 0;if(t>.71&&h>-7)return 42;if(t<.23)return 36;return 1}if(h<2.5){if(t>.68&&w>.62)return 22;if(t<.23)return 36;if(p>.28)return 23;if(p<-.23)return 26;return 2}if(dep>-.75&&water>2)return 47;if(h<8&&w>.72)return t>.61?43:3;if(h>125&&t<.24)return 11;if(h>75&&t<.29)return 10;if(h>98&&m>.42)return v>.74?44:51;if(h>65)return v>.70?20:(p>.24?30:9);if(t<.19)return 12;if(t<.34)return w>.50?(p>.25?29:8):(p<-.18?37:24);if(v>.74&&w<.52)return 34;if(t>.69){if(w>.75)return v>.59?32:(p>.27?31:13);if(w>.59)return p<-.25?39:14;if(w>.36)return 15;if(w>.24)return p>.28?41:p<-.25?33:18;if(w<.12&&h<22)return 35;return p>.0?17:16}if(t>.59&&w<.32)return v>.54?33:46;if(w<.32)return p>.18?49:19;if(w>.80)return p<-.22?38:p>.16?28:7;if(w>.67)return p>.35?21:p<-.35?25:p>.05?6:39;if(w>.53)return p>.36?40:p<-.36?45:p>.05?5:4;if(w>.43)return t>.56?27:p>.24?29:4;return p>.1?24:46;}
function surface(x,z,f){f=f||fields(x,z);let b=biome(f,x,z),c=palette[b].slice(); // Soft ecotones in climate space rather than hard colour polygons.
for(let k=0;k<4;k++){let off=k%2?.027:-.027,ff={...f,temp:clamp(f.temp+(k<2?off:0)),wet:clamp(f.wet+(k>=2?off:0)),patch:f.patch+off*2,h:f.h+(k%2?.65:-.65)};let p=palette[biome(ff,x,z)];for(let i=0;i<3;i++)c[i]+= (p[i]-palette[b][i])*.15;}
let grain=fb(x*.09,z*.09,4,3)*.12+noise(x*.7,z*.7,7)*.035,band=Math.sin(f.h*.26+fb(x*.03,z*.03,45,2)*2)*.035;if([18,20,33,34,44,51].includes(b))grain+=band;return c.map(v=>clamp(v+grain));}
function height(x,z){return fields(x,z).h}function normal(x,z,step=1.5){let a=height(x-step,z)-height(x+step,z),b=2*step,c=height(x,z-step)-height(x,z+step),l=Math.hypot(a,b,c);return[a/l,b/l,c/l]}
function weather(x,z,t){let a=fb(x*.00045+t*.0005,z*.00045-t*.00022,679,3)*.5+.5,b=fields(x,z);let cloud=S(.28,.73,a),precip=S(.52,.78,a)*S(.36,.68,b.wet);return {cloud,rain:precip*S(.18,.29,b.temp),snow:precip*(1-S(.18,.29,b.temp)),wind:.22+cloud*.58,fog:cloud*.35+S(.74,.95,b.wet)*.16};}

function packTerrain(a){const n=a.length/9,out=new Uint8Array(n*20),v=new DataView(out.buffer);for(let i=0;i<n;i++){let j=i*9,k=i*20;for(let t=0;t<3;t++){v.setFloat32(k+t*4,a[j+t],true);v.setInt8(k+12+t,Math.round(clamp(a[j+3+t],-1,1)*127));v.setUint8(k+16+t,Math.round(clamp(a[j+6+t])*255));}}return out;}
function halfPositive(x){if(!(x>0))return 0;let e=Math.floor(Math.log2(x));if(e< -14)return Math.round(x*16777216);if(e>15)return 0x7bff;return Math.min(0x7bff,((e+15)<<10)+Math.round((x/2**e-1)*1024));}
function packInstances(a){const n=a.length/7,out=new Uint8Array(n*20),v=new DataView(out.buffer);for(let i=0;i<n;i++){let j=i*7,k=i*20;for(let t=0;t<3;t++)v.setFloat32(k+t*4,a[j+t],true);for(let t=0;t<4;t++)v.setUint16(k+12+t*2,halfPositive(a[j+3+t]),true);}return out;}
function packWater(a,indices){if(!indices.length)return {vertices:new Float32Array(0),indices:new Uint16Array(0)};let map=new Int32Array(a.length/9);map.fill(-1);let list=[],out=new Uint16Array(indices.length);for(let i=0;i<indices.length;i++){let j=indices[i];if(map[j]<0){map[j]=list.length/6;let k=j*9;list.push(a[k],a[k+1],a[k+2],a[k+6],a[k+7],a[k+8]);}out[i]=map[j];}return {vertices:new Float32Array(list),indices:out};}


// Atmosphere profiles: horizon RGB, distance-fog multiplier, ground-mist density, height in metres,
// wind, surf/water, birds, insects, night crickets. All 52 biome IDs are explicitly assigned.
const airGroups=[
 ['Open sea',[.58,.76,.83],1.04,.0016,22,[.52,.96,.07,.01,.01]],
 ['Coastal air',[.72,.82,.79],.94,.0014,15,[.48,.78,.22,.09,.08]],
 ['Wetland haze',[.64,.76,.69],.70,.0050,9,[.19,.35,.55,.65,.80]],
 ['Meadow air',[.76,.82,.73],1.10,.0018,7,[.38,.06,.64,.47,.70]],
 ['Woodland mist',[.62,.75,.66],.86,.0037,10,[.29,.04,.79,.36,.63]],
 ['Ancient canopy',[.55,.69,.62],.70,.0050,14,[.20,.08,.79,.47,.68]],
 ['Boreal air',[.66,.77,.78],1.02,.0028,11,[.42,.05,.34,.08,.09]],
 ['Alpine clarity',[.72,.82,.88],1.24,.0011,16,[.82,.03,.18,.04,.02]],
 ['Snow and ice',[.73,.84,.92],.96,.0021,20,[.80,.04,.06,.01,.01]],
 ['Tropical mist',[.62,.80,.70],.68,.0055,13,[.19,.16,.88,.89,.83]],
 ['Dry savanna',[.83,.77,.57],1.03,.0016,10,[.49,.01,.27,.48,.37]],
 ['Desert dust',[.88,.71,.51],.85,.0020,19,[.78,.00,.06,.08,.10]],
 ['Volcanic haze',[.68,.65,.68],.80,.0031,18,[.72,.00,.07,.03,.02]],
 ['Autumn air',[.84,.76,.65],.97,.0026,8,[.36,.04,.57,.24,.48]],
 ['Cloud forest',[.68,.81,.79],.53,.0060,25,[.40,.14,.58,.56,.56]],
 ['Freshwater shore',[.68,.81,.78],.80,.0035,9,[.23,.70,.55,.51,.67]],
 ['Flower heath',[.79,.76,.84],1.02,.0021,8,[.42,.04,.48,.57,.57]],
 ['Crystal highlands',[.72,.77,.89],1.06,.0017,18,[.66,.02,.12,.05,.07]]
];
const airMap=[0,1,1,2,3,3,4,5,6,7,8,8,8,9,9,10,11,11,11,10,12,4,2,1,16,13,1,10,5,4,13,14,14,11,12,11,8,8,2,5,16,11,1,2,17,3,10,15,15,6,8,7];
const atmosphereProfiles=airMap.map((k,i)=>{let a=airGroups[k],col=palette[i];return {name:a[0],tint:a[1].map((v,j)=>mix(v,col[j],.10)),range:a[2]*(.96+(i%5)*.02),mist:a[3],height:a[4],sound:a[5].slice()};});
function atmosphere(x,z){let tint=[0,0,0],sound=[0,0,0,0,0],range=0,mist=0,h=0,base=0,weight=0;let center=fields(x,z),id=biome(center,x,z);
 for(let [dx,dz,w] of [[0,0,4],[-28,0,1],[28,0,1],[0,-28,1],[0,28,1]]){let f=dx||dz?fields(x+dx,z+dz):center,p=atmosphereProfiles[biome(f,x+dx,z+dz)];for(let j=0;j<3;j++)tint[j]+=p.tint[j]*w;for(let j=0;j<5;j++)sound[j]+=p.sound[j]*w;range+=p.range*w;mist+=p.mist*w;h+=p.height*w;base+=Math.max(f.h,f.water)*w;weight+=w;}
 return {name:atmosphereProfiles[id].name,tint:tint.map(v=>v/weight),sound:sound.map(v=>v/weight),range:range/weight,mist:mist/weight,height:h/weight,base:base/weight,water:center.water,temp:center.temp,wet:center.wet};
}

g.World={atmosphere,atmosphereProfiles,packTerrain,packInstances,packWater,setSeed,hash,noise,fb,fields,height,biome,surface,normal,biomes:B,clamp,mix,S,weather};})(typeof self!=='undefined'?self:globalThis);
