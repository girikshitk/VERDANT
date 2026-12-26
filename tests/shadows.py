"""Run after build.py with Python Playwright and optional CHROME binary."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"),
                                 args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 400, "height": 240})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.requestAnimationFrame=()=>1;
        Object.defineProperty(navigator,'deviceMemory',{value:8});""")
    page.goto((Path(__file__).resolve().parents[1] / 'index.html').as_uri())
    page.evaluate("""async()=>{
      const until=performance.now()+90000;
      while(!ready){
        if(failed||performance.now()>until)throw Error('World generation failed');
        upload();await new Promise(r=>setTimeout(r,15));
      }
      active=true;dtGlobal=0;
      window.checkFrame=(mode,hourValue)=>{
        if(quality!==qualitys[mode]){$('quality').value=mode;$('quality').onchange()}
        hour=hourValue;
        render();
        const pixel=new Uint8Array(4);
        gl.readPixels(200,120,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(!pixel[3]||gl.isEnabled(gl.POLYGON_OFFSET_FILL)||gl.getError()||warnings.length)
          throw Error('Invalid frame or GL state '+mode);
        if(shadow.active){
          // Check that the shader's packed near projection agrees with the
          // actual depth pass after independent snaps, including at low sun.
          for(const point of [[player.x,player.y,player.z],[18,4,77]]){
            const project=m=>[0,1,2].map(i=>
              (m[i]*point[0]+m[i+4]*point[1]+m[i+8]*point[2]+m[i+12])*.5);
            const [a,b]=shadow.matrices.map(project);
            for(let i=0;i<3;i++){
              const derived=i===2?b[i]:b[i]*shadow.detail[2]+shadow.detail[i];
              if(Math.abs(derived-a[i])*shadow.size>.01)throw Error('Projection mismatch');
            }
          }
        }
        return verdantStats().shadows;
      };
    }""")
    for mode, hour, size, active in [
            ("balanced", 9, 1024, True), ("balanced", 17.5, 1024, True),
            ("balanced", 0, 1024, False), ("low", 12, 0, False),
            ("high", 13, 2048, True), ("balanced", 8, 1024, True)]:
        result = page.evaluate("a=>checkFrame(...a)", [mode, hour])
        assert result == {"active": active, "tile": size, "bytes": 8*size*size}, result
    assert page.evaluate("""()=>{
      const original=JSON.stringify(shadow.matrices);
      player.yaw+=1.3;cameraView.scroll(-1);checkFrame('balanced',8);
      return JSON.stringify(shadow.matrices)===original;
    }"""), "Camera rotation or zoom changed the sun grid"
    page.evaluate("()=>{player.x+=.077;player.z-=.252;checkFrame('balanced',8)}")
    browser.close()
    assert not errors, errors
    print("Passed daylight, night, preset switching, GL state, camera stability and tile alignment.")
