// Inventory: no new terrain meshes, no GPU readback, no per-frame inventory DOM rebuild.
const Inventory=(()=>{
 const SIZE=10,STACK=50;
 const items={
 mushroom:{name:'Mushroom',use:'Alchemy',color:'#bd7650'},
 fiber:{name:'Fiber',use:'Crafting material',color:'#bdc99a'},
 berry:{name:'Wild Berry',use:'Edible · F to eat',color:'#bc527d'},
 sunpetal:{name:'Sunpetal',use:'Restorative alchemy',color:'#edca70'},
 moonfern:{name:'Moonfern',use:'Nature magic',color:'#78bc8d'},
 duskspike:{name:'Duskspike',use:'Arcane magic',color:'#ab8cdb'},
 veilblossom:{name:'Veilblossom',use:'Illusion alchemy',color:'#b3a1e5'},
 emberbloom:{name:'Emberbloom',use:'Fire magic',color:'#e4ac52'},
 mistlily:{name:'Mistlily',use:'Water magic',color:'#e2a7cf'},
 tidekelp:{name:'Tidekelp',use:'Water alchemy',color:'#76a48c'},
 starheath:{name:'Starheath',use:'Ward alchemy',color:'#bd86ae'},
 glowmoss:{name:'Glowmoss',use:'Light alchemy',color:'#a4c881'},
 thornleaf:{name:'Thornleaf',use:'Protective alchemy',color:'#8cb69f'}
 };
 const kinds={
  10:{name:'Wild Bush',item:'fiber',count:2,bush:true,bounds:[.46,.94,.52]},
  11:{name:'Grass Tuft',item:'fiber',count:1,bounds:[.23,.46,.27]},
  12:{name:'Sunpetal',item:'sunpetal',count:2,bounds:[.30,.38,.30]},
  13:{name:'Reeds',item:'fiber',count:2,bounds:[.58,.50,.62]},
  14:{name:'Mushroom',item:'mushroom',count:1},
  24:{name:'Moonfern',item:'moonfern',count:2,bounds:[.29,.77,.34]},
  25:{name:'Thornleaf',item:'thornleaf',count:2,bounds:[.36,.85,.41]},
  26:{name:'Veilblossom',item:'veilblossom',count:2,bounds:[.64,.31,.59]},
  27:{name:'Emberbloom',item:'emberbloom',count:2,bounds:[.61,.43,.53]},
  28:{name:'Mistlily',item:'mistlily',count:1,bounds:[.07,1.03,.22]},
  30:{name:'Tidekelp',item:'tidekelp',count:2,bounds:[.70,.72,.83]},
  31:{name:'Starheath',item:'starheath',count:2,bounds:[.60,.30,.51]},
  32:{name:'Glowmoss',item:'glowmoss',count:1,bounds:[.12,.80,.22]},
  44:{name:'Duskspike',item:'duskspike',count:2},
  45:{name:'Cattail',item:'fiber',count:3,bounds:[.65,.62,.80]},
  51:{name:'Giant Mushroom',item:'mushroom',count:5}
 };
 const id=(type,x,z)=>type+':'+x+':'+z;
 const half=h=>{let e=(h>>10)&31,m=h&1023;return e?(1+m/1024)*2**(e-15):m*2**-24;};
 function loot(target,seed=924){
  const k=kinds[target?.type];if(!k)return [];
  const drops=[{item:k.item,count:k.count}];
  if(k.bush){let h=Math.imul(Math.round(target.x*1024),374761393)^Math.imul(Math.round(target.z*1024),668265263)^Math.imul(seed|0,1274126177);h=Math.imul(h^(h>>>13),1274126177);h=(h^(h>>>16))>>>0;if(h/4294967296<.2)drops.push({item:'berry',count:1});}
  return drops;
 }
 function state(){
  let slots=Array(SIZE).fill(null),selected=0,removed=new Set(),eaten=0;
  const hidden=(type,x,z)=>!!kinds[type]&&removed.has(id(type,x,z));
  const capacity=item=>slots.reduce((n,v)=>n+(!v?STACK:v.item===item?STACK-v.count:0),0);
  function planned(drops){let copy=slots.map(v=>v&&{...v});for(let {item,count} of drops){for(let pass=0;pass<2&&count;pass++)for(let i=0;i<SIZE&&count;i++){let s=copy[i];if(pass===0?(!s||s.item!==item):!!s)continue;let add=Math.min(count,STACK-(s?.count||0));if(add){copy[i]={item,count:(s?.count||0)+add};count-=add;}}if(count)return null;}return copy;}
  function canPick(t,seed){return !!t&&!hidden(t.type,t.x,t.z)&&!!kinds[t.type]&&!!planned(loot(t,seed));}
  function pick(t,seed){if(!canPick(t,seed))return null;let drops=loot(t,seed),copy=planned(drops);for(let i=0;i<SIZE;i++)slots[i]=copy[i];removed.add(id(t.type,t.x,t.z));return drops;}
  function move(a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=SIZE||b>=SIZE||a===b||!slots[a])return false;let x=slots[a],y=slots[b];if(!y||x.item!==y.item){slots[a]=y;slots[b]=x;return true;}let n=Math.min(x.count,STACK-y.count);if(!n)return false;y.count+=n;x.count-=n;if(!x.count)slots[a]=null;return true;}
  function eat(i=selected){let s=slots[i];if(s?.item!=='berry')return false;if(--s.count===0)slots[i]=null;eaten++;return true;}
  return {slots,hidden,capacity,canPick,pick,move,eat,eaten:()=>eaten,select:i=>{if(i>=0&&i<SIZE)selected=i},selected:()=>selected,reset(){slots.fill(null);removed.clear();selected=0;eaten=0},count:(item)=>slots.reduce((a,b)=>a+(b&&(!item||b.item===item)?b.count:0),0),removed:()=>removed.size};
 }
 // Measure from the avatar's feet, never from the end of the camera boom.
 // Test visibility from chest height and scan only chunks crossed by the reach.
 function nearbyMushroom(chunks,player,hidden,blocked,reach=3.1){
  const {x:px,y:py,z:pz}=player,feet=py-1.7;
  let best=null,nearest=reach*reach;
  for(let cz=Math.floor((pz-reach)/128);cz<=Math.floor((pz+reach)/128);cz++)
   for(let cx=Math.floor((px-reach)/128);cx<=Math.floor((px+reach)/128);cx++){
    const ch=chunks.get(cx+','+cz);if(!ch)continue;
    for(const {type,xyz} of ch.props){
     if(kinds[type]?.item!=='mushroom')continue;
     for(let i=0;i<xyz.length;i+=5){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2],dx=x-px,dz=z-pz;
      const d2=dx*dx+dz*dz+(y-feet)**2;
      if(d2>nearest||hidden(type,x,z))continue;
      const chest=feet+1.15,dy=y+(type===51 ? .7 : .24)-chest,d=Math.hypot(dx,dy,dz);
      if(d>0&&blocked([px,chest,pz],[dx/d,dy/d,dz/d],d))continue;
      nearest=d2;
      best={type,x,z,distance:Math.sqrt(d2),count:kinds[type].count,name:kinds[type].name};
     }
    }
   }
  return best;
 }
 // Ray/ellipsoid intersection, in metres. Cap and stalk tested separately.
 function hit(eye,dir,x,y,z,rx,ry,rz,max){
  const a=[(eye[0]-x)/rx,(eye[1]-y)/ry,(eye[2]-z)/rz],b=[dir[0]/rx,dir[1]/ry,dir[2]/rz];
  const A=b[0]**2+b[1]**2+b[2]**2,B=a[0]*b[0]+a[1]*b[1]+a[2]*b[2],C=a[0]**2+a[1]**2+a[2]**2-1;
  let d=B*B-A*C;if(d<0||A<1e-9)return Infinity;
  let t=(-B-Math.sqrt(d))/A;if(t<0)t=(-B+Math.sqrt(d))/A;
  return t>=0&&t<=max?t:Infinity;
 }
 function target(chunks,eye,dir,hidden,blocked,max=3.1){
  let best=null,nearest=max;
  const cx=Math.floor(eye[0]/128),cz=Math.floor(eye[2]/128);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   const ch=chunks.get((cx+dx)+','+(cz+dz));if(!ch)continue;
   for(const m of ch.props){if(!kinds[m.type])continue;
    const v=new Uint16Array(m.words.buffer,m.words.byteOffset,m.words.length*2);
    for(let i=0;i<m.words.length;i+=5){
     const x=m.xyz[i],y=m.xyz[i+1],z=m.xyz[i+2];if((x-eye[0])**2+(z-eye[2])**2>25||hidden(m.type,x,z))continue;
     const sx=half(v[i*2+6]),sy=half(v[i*2+7]),yaw=half(v[i*2+8]);if(!(sx>0&&sy>0))continue;
     let t=Infinity;const test=(lx,ly,lz,rx,ry,rz)=>{
      const co=Math.cos(yaw),si=Math.sin(yaw),wx=x+(co*lx+si*lz)*sx,wz=z+(-si*lx+co*lz)*sx;
      t=Math.min(t,hit(eye,dir,wx,y+(ly-.035)*sy,wz,rx*sx,ry*sy,rz*sx,nearest));};
     if(m.type===14){test(0,.32,0,.26,.15,.26);test(0,.15,0,.11,.19,.11);}
     else if(m.type===51)for(let j=0;j<5;j++){let a=j*2.4,lx=Math.cos(a)*.76,lz=Math.sin(a)*.76,h=.68+(j%3)*.48,w=.27+(j%3)*.11;test(lx+.09,h,lz,w*1.8+.04,.23+w*.14,w*1.7+.04);test(lx,h*.5,lz,.14,h*.53,.14);}
     if(m.type===44){for(let j=0;j<7;j++){let a=j*2.4,lx=Math.cos(a)*.23,lz=Math.sin(a)*.23,h=.55+(j%4)*.15;test(lx,h-.13,lz,.115,.22,.115);test(lx,h*.42,lz,.075,h*.46,.075);}}
     else if(kinds[m.type].bounds){let [h,radius,vertical]=kinds[m.type].bounds;test(0,h,0,radius,vertical,radius);}
     if(t<nearest&&!blocked(eye,dir,t)){nearest=t;best={type:m.type,x,z,distance:t,count:kinds[m.type].count,name:kinds[m.type].name};}
    }
   }
  }
  return best;
 }
 const mushroom='<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#e8d4ad" d="M16 20h8l2 12q-6 4-12 0z"/><path fill="#bd7650" d="M4 22C4 9 12 5 20 5s16 4 16 17c-9 4-23 4-32 0z"/><path fill="#f0bf83" d="M5 20q15 5 30 0v2q-15 6-30 0z"/><path fill="#f7dca6" d="M10 14l4-3 3 2-2 4zM23 9l4 2-1 3-4-1zM27 17l4-2 2 3-4 2z"/></svg>';
 function icon(item){if(item==='mushroom')return mushroom;
  if(item==='berry')return '<svg viewBox="0 0 40 40"><path d="M20 15Q18 6 28 5L26 12Z" fill="#9dc575"/><g fill="#b84b71" stroke="#e98eae" stroke-width="1.4"><circle cx="14" cy="23" r="7"/><circle cx="26" cy="23" r="7"/><circle cx="20" cy="30" r="7"/></g></svg>';
  if(item==='fiber')return '<svg viewBox="0 0 40 40"><g fill="none" stroke-linecap="round" stroke="#c6c899" stroke-width="3"><path d="M11 34Q11 13 20 5M19 35Q17 16 28 7M26 33Q23 19 33 12M8 24L32 27" /></g></svg>';
  let c=items[item].color;return '<svg viewBox="0 0 40 40"><path d="M20 34V9M20 26L10 19M20 29L31 20" stroke="#87ad6b" stroke-width="2.7" fill="none"/><path d="M20 30Q7 31 7 17Q18 18 20 30M20 29Q32 29 34 16Q23 16 20 29" fill="#83b46c"/><g fill="'+c+'"><ellipse cx="20" cy="9" rx="5" ry="7"/><ellipse cx="14" cy="15" rx="5" ry="4"/><ellipse cx="26" cy="15" rx="5" ry="4"/><ellipse cx="20" cy="19" rx="5" ry="4"/></g></svg>';
 }
 function ui(model,doc=document){
  const bar=doc.getElementById('hotbar'),panel=doc.getElementById('inventory'),grid=doc.getElementById('inventorySlots'),count=doc.getElementById('inventoryCount'),aim=doc.getElementById('crosshair'),toast=doc.getElementById('pickupToast');let timeout=0,aimKey='',armed=-1;const detail=doc.getElementById('inventoryDetail'),eatBtn=doc.getElementById('eatBerry'),label=doc.getElementById('aimName');
  function slots(parent,interactive){return Array.from({length:SIZE},(_,i)=>{
   let e=doc.createElement(interactive?'button':'div');e.className='item-slot';if(interactive)e.type='button';
   e.innerHTML='<span class="slot-key">'+((i+1)%10)+'</span><span class="slot-art"></span><span class="slot-count"></span>';
   if(interactive){e.addEventListener('click',()=>{if(armed>=0&&armed!==i){model.move(armed,i);armed=-1;}else{armed=model.slots[i]?i:-1;model.select(i);}refresh();});e.draggable=true;e.addEventListener('dragstart',ev=>{if(!model.slots[i]){ev.preventDefault();return;}ev.dataTransfer.setData('text/plain',String(i));});e.addEventListener('dragover',ev=>ev.preventDefault());e.addEventListener('drop',ev=>{ev.preventDefault();const text=ev.dataTransfer.getData('text/plain');if(!/^[0-9]$/.test(text))return;model.move(Number(text),i);armed=-1;refresh();});}
   parent.append(e);return e;});}
  const bars=slots(bar,false),cells=slots(grid,true);
  function refresh(){for(let i=0;i<SIZE;i++)for(const e of [bars[i],cells[i]]){let s=model.slots[i],n=s?.count||0;let art=e.querySelector('.slot-art');if(art.dataset.item!==(s?.item||'')){art.dataset.item=s?.item||'';art.innerHTML=s?icon(s.item):'';}e.classList.toggle('filled',n>0);e.classList.toggle('selected',i===model.selected());e.classList.toggle('armed',e===cells[i]&&i===armed);e.querySelector('.slot-count').textContent=n?String(n):'';e.setAttribute('aria-label','Slot '+(i+1)+': '+(s?n+' '+items[s.item].name:'empty'));e.title=s?items[s.item].name+' · '+items[s.item].use:'';}count.textContent=model.count()+' items · '+model.slots.filter(Boolean).length+' / 10 slots';let s=model.slots[model.selected()];detail.textContent=s?items[s.item].name+' — '+(s.item==='berry'&&doc.body.classList.contains('touch')?'Edible':items[s.item].use):'Select an item';eatBtn.hidden=s?.item!=='berry';}
  const nearby=doc.getElementById('nearby'),nearbyName=doc.getElementById('nearbyName'),interact=doc.getElementById('interact');
  function prompt(t,seed){
   const ready=!!t&&model.canPick(t,seed),full=!!t&&!ready;
   const mobile=doc.body.classList.contains('touch'),third=doc.body.classList.contains('third');
   const key=[ready,t?.name,mobile,third].join(':');
   if(key===aimKey)return;
   aimKey=key;
   const name=full?'Inventory full':t?.name||'';
   const action=ready?'Pick up '+name:full?name:'Interact';
   aim.classList.toggle('interact',ready);
   aim.classList.toggle('full',full);
   aim.textContent=ready?(mobile?'•':'E'):full?'×':'';
   aim.setAttribute('aria-label',t?action:'Aim');
   label.textContent=name;
   nearby.hidden=mobile||!third||!t;
   nearby.classList.toggle('full',full);
   nearbyName.textContent=action;
   interact.setAttribute('aria-label',action);
   interact.setAttribute('aria-disabled',String(!ready));
   interact.querySelector('span').textContent=ready?'Pick up':full?'Full':'Interact';
   interact.querySelector('strong').textContent=third&&t?t.name:'';
  }
  function eat(){if(!model.eat())return false;refresh();notify('Ate Wild Berry');return true;}
  eatBtn.onclick=eat;
  function notify(message){toast.textContent=message;toast.classList.add('shown');clearTimeout(timeout);timeout=setTimeout(()=>toast.classList.remove('shown'),1500);}
  function show(open){panel.hidden=!open;armed=-1;prompt(null);refresh();}
  refresh();return {refresh,prompt,notify,show,eat};
 }
 return {state,target,nearbyMushroom,ui,hit,kinds,items,loot};
})();
