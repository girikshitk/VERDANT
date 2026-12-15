// Inventory: no new terrain meshes, no GPU readback, no per-frame inventory DOM rebuild.
const Inventory=(()=>{
 const SIZE=10,STACK=50;
 const kinds={14:{name:'Mushroom',count:1},51:{name:'Mushroom',count:5}};
 const id=(type,x,z)=>type+':'+x+':'+z; // packed float32 X/Z remain identical across LOD
 const half=h=>{let e=(h>>10)&31,m=h&1023;return e?(1+m/1024)*2**(e-15):m*2**-24;};
 function state(){
  let slots=Array(SIZE).fill(0),selected=0,removed=new Set();
  const hidden=(type,x,z)=>!!kinds[type]&&removed.has(id(type,x,z));
  const capacity=()=>slots.reduce((n,v)=>n+STACK-v,0);
  function pick(target){
   if(!target||!kinds[target.type]||hidden(target.type,target.x,target.z))return false;
   let n=kinds[target.type].count;if(capacity()<n)return false;
   // Fill existing stacks before empty slots.
   for(let pass=0;pass<2&&n;pass++)for(let i=0;i<SIZE&&n;i++){
    if(pass===0?slots[i]===0:slots[i]!==0)continue;
    let add=Math.min(n,STACK-slots[i]);slots[i]+=add;n-=add;
   }
   removed.add(id(target.type,target.x,target.z));return true;
  }
  function move(a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=SIZE||b>=SIZE||a===b||!slots[a])return false;
   let n=Math.min(slots[a],STACK-slots[b]);if(!n)return false;slots[b]+=n;slots[a]-=n;return true;}
  return {slots,hidden,capacity,pick,move,select:i=>{if(i>=0&&i<SIZE)selected=i},selected:()=>selected,reset(){slots.fill(0);removed.clear();selected=0},count:()=>slots.reduce((a,b)=>a+b,0),removed:()=>removed.size};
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
     else for(let j=0;j<5;j++){let a=j*2.4,lx=Math.cos(a)*.76,lz=Math.sin(a)*.76,h=.68+(j%3)*.48,w=.27+(j%3)*.11;test(lx+.09,h,lz,w*1.8+.04,.23+w*.14,w*1.7+.04);test(lx,h*.5,lz,.14,h*.53,.14);}
     if(t<nearest&&!blocked(eye,dir,t)){nearest=t;best={type:m.type,x,z,distance:t,count:kinds[m.type].count};}
    }
   }
  }
  return best;
 }
 const mushroom='<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#e8d4ad" d="M16 20h8l2 12q-6 4-12 0z"/><path fill="#bd7650" d="M4 22C4 9 12 5 20 5s16 4 16 17c-9 4-23 4-32 0z"/><path fill="#f0bf83" d="M5 20q15 5 30 0v2q-15 6-30 0z"/><path fill="#f7dca6" d="M10 14l4-3 3 2-2 4zM23 9l4 2-1 3-4-1zM27 17l4-2 2 3-4 2z"/></svg>';
 function ui(model,doc=document){
  const bar=doc.getElementById('hotbar'),panel=doc.getElementById('inventory'),grid=doc.getElementById('inventorySlots'),count=doc.getElementById('inventoryCount'),aim=doc.getElementById('crosshair'),toast=doc.getElementById('pickupToast');let timeout=0,aimKey='',armed=-1;
  function slots(parent,interactive){return Array.from({length:SIZE},(_,i)=>{
   let e=doc.createElement(interactive?'button':'div');e.className='item-slot';if(interactive)e.type='button';
   e.innerHTML='<span class="slot-key">'+((i+1)%10)+'</span><span class="slot-art">'+mushroom+'</span><span class="slot-count"></span>';
   if(interactive){e.addEventListener('click',()=>{if(armed>=0&&armed!==i){model.move(armed,i);armed=-1;}else{armed=model.slots[i]?i:-1;model.select(i);}refresh();});e.draggable=true;e.addEventListener('dragstart',ev=>{if(!model.slots[i]){ev.preventDefault();return;}ev.dataTransfer.setData('text/plain',String(i));});e.addEventListener('dragover',ev=>ev.preventDefault());e.addEventListener('drop',ev=>{ev.preventDefault();const text=ev.dataTransfer.getData('text/plain');if(!/^[0-9]$/.test(text))return;model.move(Number(text),i);armed=-1;refresh();});}
   parent.append(e);return e;});}
  const bars=slots(bar,false),cells=slots(grid,true);
  function refresh(){for(let i=0;i<SIZE;i++)for(const e of [bars[i],cells[i]]){let n=model.slots[i];e.classList.toggle('filled',n>0);e.classList.toggle('selected',i===model.selected());e.classList.toggle('armed',e===cells[i]&&i===armed);e.querySelector('.slot-count').textContent=n?String(n):'';e.setAttribute('aria-label','Slot '+(i+1)+': '+(n?n+' mushrooms':'empty'));}count.textContent=model.count()+' mushrooms · '+model.slots.filter(Boolean).length+' / 10 slots';}
  function prompt(t){let k=t?(model.capacity()>=t.count?'ready':'full'):'';if(k===aimKey)return;aimKey=k;aim.classList.toggle('interact',k==='ready');aim.classList.toggle('full',k==='full');aim.textContent=k==='ready'?'E':k==='full'?'×':'';aim.setAttribute('aria-label',k==='ready'?'Pick up mushroom':k==='full'?'Inventory full':'Aim');}
  function notify(message){toast.textContent=message;toast.classList.add('shown');clearTimeout(timeout);timeout=setTimeout(()=>toast.classList.remove('shown'),1500);}
  function show(open){panel.hidden=!open;armed=-1;prompt(null);refresh();}
  refresh();return {refresh,prompt,notify,show};
 }
 return {state,target,ui,hit,kinds};
})();
