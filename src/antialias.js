// Keep the pixel grid fixed during play. Only a resize or a graphics preset
// change should reallocate the scene buffers.
function imageSize(width,height,dpr,quality,limit){
 const density=Math.min(dpr*quality.sampling,quality.dpr,
  Math.sqrt(quality.pixels/Math.max(1,width*height)),limit/Math.max(width,height,1));
 return [Math.max(1,Math.round(width*density)),Math.max(1,Math.round(height*density))];
}

function sharedSamples(color,depth){
 // Only request a count supported for BOTH attachments. Some mobile drivers
 // offer four samples but no two-sample storage for these formats.
 return [4,2].find(n=>color.includes(n)&&depth.includes(n))||0;
}

function createAntialias(gl,makeProgram,quad){
 const supported=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[];
 const maxSamples=sharedSamples(supported(gl.RGBA8),supported(gl.DEPTH_COMPONENT24));
 const limit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_TEXTURE_SIZE),
                      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
 let width=0,height=0,requested=-1,samples=0,fxaa=null;
 let target=null,color=null,depth=null,texture=null;
 function release(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(target)gl.deleteFramebuffer(target);
  if(color)gl.deleteRenderbuffer(color);
  if(depth)gl.deleteRenderbuffer(depth);
  if(texture)gl.deleteTexture(texture);
  target=color=depth=texture=null;
  samples=0;requested=-1;
 }
 function attach(format,point,count){
  const buffer=gl.createRenderbuffer();
  if(!buffer)return null;
  gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
  if(count)gl.renderbufferStorageMultisample(gl.RENDERBUFFER,count,format,width,height);
  else gl.renderbufferStorage(gl.RENDERBUFFER,format,width,height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,point,gl.RENDERBUFFER,buffer);
  return buffer;
 }
 function allocate(count){
  target=gl.createFramebuffer();
  if(!target)return false;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  if(count){
   color=attach(gl.RGBA8,gl.COLOR_ATTACHMENT0,count);
  }else{
   texture=gl.createTexture();
   if(!texture)return false;
   gl.activeTexture(gl.TEXTURE3);
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   gl.bindTexture(gl.TEXTURE_2D,null);
   gl.activeTexture(gl.TEXTURE0);
  }
  depth=attach(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,count);
  gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  const valid=depth&&(texture||color)&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  if(valid)samples=gl.getParameter(gl.SAMPLES);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return valid&&(!count||samples>=2);
 }
 function resize(w,h,useMSAA){
  const n=useMSAA?maxSamples:0;
  if(w===width&&h===height&&n===requested)return;
  release();
  width=w;height=h;
  if(n&&allocate(n)){requested=n;return}
  release();
  if(!fxaa)fxaa=makeProgram('edge smoothing',Shaders.skyVS,Shaders.fxaaFS);
  if(fxaa&&allocate(0)){requested=n;return}
  // The default surface has depth, so allocation failure still leaves a
  // usable game. Never try to use an incomplete framebuffer.
  release();
  console.warn('Anti-aliasing unavailable at this resolution');
 }
 function begin(){gl.bindFramebuffer(gl.FRAMEBUFFER,target)}
 function finish(){
  if(!target)return;
  if(samples){
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
   gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
  }else{
   gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.disable(gl.DEPTH_TEST);
   gl.disable(gl.BLEND);
   gl.activeTexture(gl.TEXTURE3);
   gl.bindTexture(gl.TEXTURE_2D,texture);
   fxaa.use();fxaa.i('scene',3);
   gl.bindVertexArray(quad);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindTexture(gl.TEXTURE_2D,null);
   gl.activeTexture(gl.TEXTURE0);
  }
 }
 const mode=()=>samples?samples+'× MSAA':texture?'FXAA':'Off';
 return {limit,maxSamples,resize,begin,finish,mode,release,bytes:()=>target?width*height*8*Math.max(samples,1):0};
}

// Device memory is a coarse RAM hint. Reserve headroom for streamed meshes,
// the ground atlas and paint maps before choosing a framebuffer format.
function renderPlan(w,h,dpr,quality,limit,samples,ram){
 const budget=(ram<=2?96:ram<=4?160:256)*1048576;
 const shadow=Math.min(quality.shadow,ram<=4?1024:2048,Math.floor(limit/2));
 const available=budget-24*1048576-8*shadow*shadow;
 const pixels=Math.min(quality.pixels,Math.floor(available/16));
 const [width,height]=imageSize(w,h,dpr,{...quality,pixels},limit);
 const msaa=quality.msaa&&samples>1&&width*height*8*(1+samples)<=available;
 return {width,height,msaa,shadow,budget};
}
