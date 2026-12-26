// A narrow desktop window alone must never enable the touch HUD.
function createTouchControls({canvas,playing,look,interact,attack,toggleCamera,zoom,inventory,modeChanged}){
 const get=id=>document.getElementById(id);
 const panel=get('touchControls'),stick=get('joystick'),knob=get('stickKnob');
 const media=matchMedia('(pointer: coarse) and (hover: none)');
 const input={enabled:false,x:0,forward:0,reset};
 let moveId=null,lookId=null,cx,cy,radius,lastX,lastY;

 function center(){
  moveId=null;
  input.x=input.forward=0;
  knob.style.transform='';
  stick.classList.remove('held');
 }
 function reset(){
  center();
  lookId=null;
 }
 function detect(){
  reset();
  const enabled=media.matches && navigator.maxTouchPoints>0 &&
   (Math.min(innerWidth,innerHeight)<=1024 || navigator.userAgentData?.mobile===true);
  if(enabled===input.enabled)return;
  input.enabled=enabled;
  panel.hidden=!enabled;
  document.body.classList.toggle('touch',enabled);
  modeChanged(enabled);
 }
 if(media.addEventListener)media.addEventListener('change',detect);
 else media.addListener(detect);
 window.addEventListener('resize',detect);

 // Capture the joystick and look finger independently. Other fingers can
 // still press action buttons while either of these two gestures is held.
 function drag(node,begin,move,end){
  node.addEventListener('pointerdown',e=>{
   if(!input.enabled||!playing()||e.button!==0||!begin(e))return;
   e.preventDefault();
   node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,end);
 }
 function steer(e){
  if(e.pointerId!==moveId)return;
  const dx=e.clientX-cx,dy=e.clientY-cy,d=Math.hypot(dx,dy);
  const scale=Math.min(1,radius/(d||1));
  const power=Math.max(0,Math.min(1,(d/radius-.12)/.88));
  input.x=dx/(d||1)*power;
  input.forward=-dy/(d||1)*power;
  knob.style.transform='translate3d('+dx*scale+'px,'+dy*scale+'px,0)';
 }
 drag(stick,e=>{
  if(moveId!==null)return false;
  const box=stick.getBoundingClientRect();
  cx=box.left+box.width/2;cy=box.top+box.height/2;radius=box.width*.31;
  moveId=e.pointerId;stick.classList.add('held');steer(e);return true;
 },steer,e=>{if(e.pointerId===moveId)center();});
 drag(canvas,e=>{
  if(lookId!==null)return false;
  lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;return true;
 },e=>{
  if(e.pointerId!==lookId)return;
  const gain=2.45/Math.min(innerWidth,innerHeight);
  look((e.clientX-lastX)*gain,(e.clientY-lastY)*gain);
  lastX=e.clientX;lastY=e.clientY;
 },e=>{if(e.pointerId===lookId)lookId=null;});

 // Secondary touches do not reliably synthesize clicks. Handle each press
 // once and keep non-pointer activation available for assistive technology.
 function action(id,fn){
  const button=get(id);
  button.addEventListener('pointerdown',e=>{
   if(e.button!==0||!input.enabled||!playing())return;
   e.preventDefault();fn();
  });
  button.addEventListener('click',e=>{if(!e.detail&&input.enabled&&playing())fn();});
 }
 action('interact',interact);
 action('attack',attack);
 action('switchCamera',toggleCamera);
 action('zoomIn',()=>zoom(-1));
 action('zoomOut',()=>zoom(1));
 get('hotbar').addEventListener('click',e=>{
  if(!input.enabled||!playing())return;
  const slot=e.target.closest('.item-slot');
  inventory(Array.from(e.currentTarget.children).indexOf(slot));
 });
 detect();
 return input;
}
