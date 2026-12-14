"""Run with Python Playwright and CHROME set to a Chromium binary."""
import json, os, statistics, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parents[1])
args = ['--enable-precise-memory-info']
if os.getenv('SOFTWARE'):
    args += ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=args)
    page = browser.new_page(viewport={'width':int(os.getenv('WIDTH',640)),'height':int(os.getenv('HEIGHT',360))})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    cdp = page.context.new_cdp_session(page)
    # Keep the browser's frame scheduler, but control the game clock and path.
    page.add_init_script("""window.nextFrame=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=()=>1;
    window.tris=0;window.draws=0;
    const proto=WebGL2RenderingContext.prototype;
    for(const [name,count,n] of [['drawArrays',2],['drawElements',1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){
      const original=proto[name];
      proto[name]=function(...a){
        draws++;if(a[0]===this.TRIANGLES)tris+=a[count]*(n?a[n]:1)/3;
        return original.apply(this,a);
      };
    }""")
    page.goto((root/'index.html').resolve().as_uri())
    print(browser.version,page.evaluate("""()=>{
      window.settle=async()=>{
       const until=performance.now()+90000;
       while(chunks.size<wanted.size||pending.size||queue.length||results.length){
        if(performance.now()>until||failed)throw Error('stream timeout');
        upload();await new Promise(r=>setTimeout(r,5));
       }
      };
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return [ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),navigator.deviceMemory];
    }"""),flush=True)
    def heap():
        cdp.send('HeapProfiler.collectGarbage')
        sizes=cdp.send('Runtime.getHeapUsage')
        return [sizes[k] for k in ('usedSize','backingStorageSize')]
    page.evaluate('settle()')
    for preset in os.getenv('PRESETS','balanced,high,low,balanced').split(','):
        page.evaluate("""async preset=>{
          if(quality!==qualitys[preset]){$('quality').value=preset;$('quality').onchange()}
          resetPos();stream(true);await settle();active=true;
          $('overlay').classList.add('closed');time=7;hour=8.1;dtGlobal=1/60;
          climate=W.weather(player.x,player.z,time);air=W.atmosphere(player.x,player.z);
          keys.add('KeyW');
        }""",preset)
        before=heap()
        data=page.evaluate("""async n=>{
          const intervals=[],tri=[],calls=[],submit=[],pixel=new Uint8Array(4);
          let last;
          for(let i=-3;i<n;i++){
           await new Promise(r=>nextFrame(r));
           const t=performance.now();tris=draws=0;
           player.yaw=1.23+.18*Math.sin(i*.18);frame++;time+=dtGlobal;
           movement(dtGlobal);render();
           const end=performance.now();
           // Drain submitted work so timings include GPU execution, not just queuing.
           gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
           const now=performance.now();
           if(i>=0){intervals.push(now-last);tri.push(tris);calls.push(draws);submit.push(end-t)}
           last=now;
          }
          keys.clear();active=false;const s=verdantStats();
          return {intervals,tri,calls,submit,aa:s.antiAliasing,res:s.resolution,geometry:s.geometryBytes,
           memory:s.memory,regions:s.regions,errors:[gl.getError(),...warnings]};
        }""",int(os.getenv('FRAMES',12)))
        assert not errors and data['errors']==[0],(errors,data)
        frames=data.pop('intervals')
        data['medianMs']=round(statistics.median(frames),2)
        data['maxMs']=round(max(frames),2)
        for k in ['tri','calls','submit']:data[k]=round(statistics.mean(data[k]),2)
        data['heapBefore']=before
        data['heapAfter']=heap()
        print(preset,json.dumps(data),flush=True)
    browser.close()
