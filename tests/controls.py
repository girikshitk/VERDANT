"""Run after build.py with Python Playwright. CHROME may name a local Chromium binary."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
errors = []


def start(browser, mobile):
    page = browser.new_page(viewport={"width": 390 if mobile else 1100, "height": 844 if mobile else 700},
                            is_mobile=mobile, has_touch=mobile)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    # Step the game ourselves so the test is independent of GPU speed.
    page.add_init_script("window.requestAnimationFrame=()=>1")
    page.goto(url)
    page.evaluate("""async()=>{
      const timeout=performance.now()+60000;
      while(!ready) {
        if(failed||performance.now()>timeout)throw Error('World generation failed');
        upload();await new Promise(r=>setTimeout(r,10));
      }
      window.refreshTarget=()=>{time+=.1;updatePickup();};
      // Supply an ordinary mushroom on a known clear patch after taking the
      // natural giant cluster next to the seed 924 starting position.
      window.placeMushroom=()=>{
        const x=player.x,z=player.z-1.7,y=nearHeight(x,z);
        chunks.get('0,0').props.push(instanceData(W.packInstances([x,y,z,1,1,0,1]),14));
        refreshTarget();
      };
    }""")
    assert not page.is_visible("#joystick")
    (page.tap if mobile else page.click)("#start")
    page.evaluate("()=>{dtGlobal=1/60;render();hud()}")
    assert page.evaluate("active && aimTarget?.type===51")
    return page


def mobile_controls(browser):
    p = start(browser, True)
    assert p.is_visible("#joystick") and not p.is_visible("#nearby")
    assert p.evaluate("!document.pointerLockElement")
    assert "Giant Mushroom" in p.inner_text("#interact")
    p.tap("#attack")
    assert p.evaluate("avatar.attacking() && avatar.weapon()==='fist' && !collection.count()")
    p.tap("#interact")
    assert p.evaluate("collection.count('mushroom')===5 && !currentPickup()")
    assert p.get_attribute("#interact", "aria-disabled") == "true"
    p.tap("#interact", force=True)
    assert p.evaluate("collection.count()===5")
    p.tap("#hotbar .item-slot:first-child")
    assert p.is_visible("#inventory") and not p.is_visible("#interact")
    p.tap('[data-weapon="wand"]')
    assert p.evaluate("avatar.weapon()==='wand' && !avatar.attacking()")
    p.tap("#closeInventory")
    assert p.evaluate("active&&!document.pointerLockElement")
    # Probe an unobstructed section of the camera boom.
    boom = """()=>{const p={x:17,y:1000,z:75,swim:false};
        return cameraView.camera(p,[0,0,-1],2)[2]-p.z}"""
    before = p.evaluate(boom)
    p.tap("#zoomIn")
    assert p.evaluate(boom) < before
    p.tap("#zoomOut")
    assert abs(p.evaluate(boom) - before) < 0.001
    p.tap("#switchCamera")
    assert not p.evaluate("cameraView.third()")
    p.tap("#zoomIn")
    p.evaluate(boom)
    assert p.evaluate("cameraView.fov()<75")
    p.tap("#zoomOut")
    p.evaluate(boom)
    assert p.evaluate("Math.abs(cameraView.fov()-75)<.001")
    p.evaluate("""()=>{placeMushroom();player.yaw=0;
       player.pitch=Math.atan2(nearHeight(player.x,player.z-1.7)+.28-player.y,1.7);
       refreshTarget()}""")
    assert p.evaluate("aimTarget?.type===14")
    p.tap("#interact")
    assert p.evaluate("collection.count()===6")
    p.tap("#switchCamera")
    assert p.evaluate("cameraView.third()")
    cdp = p.context.new_cdp_session(p)

    def send(kind, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
            {"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)]})

    def center(selector):
        box = p.locator(selector).bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    x, y = center("#joystick")
    send("touchStart", (x, y))
    send("touchMove", (x, y-48))
    send("touchStart", (x, y-48), (220, 340))
    send("touchMove", (x, y-48), (268, 380))
    p.wait_for_function("touch.forward>.95 && player.yaw<-.1", polling=20)
    send("touchStart", (x, y-48), (268, 380), center("#switchCamera"))
    assert p.evaluate("!cameraView.third() && touch.forward>.95")
    assert p.evaluate("()=>{for(let i=0;i<12;i++)movement(1/60);return travel>.2}")
    send("touchCancel")
    assert p.evaluate("touch.x===0 && touch.forward===0")
    send("touchStart", (x, y-45))
    send("touchEnd")
    assert p.evaluate("touch.forward===0")
    p.tap("#menuBtn")
    assert not p.is_visible("#joystick") and not p.evaluate("active")
    p.tap("#start")
    p.tap("#switchCamera")
    p.evaluate("()=>{collection.reset();resetPos();refreshTarget()}")
    for width, height in [(390,844), (844,390), (320,568), (568,320), (740,360), (1024,768)]:
        p.set_viewport_size({"width": width, "height": height})
        rects = []
        for selector in ["#joystick","#attack","#interact","#switchCamera","#zoomIn","#zoomOut","#hotbar","#mapHud","#menuBtn"]:
            box = p.locator(selector).bounding_box()
            left, top = box["x"], box["y"]
            right, bottom = left+box["width"], top+box["height"]
            assert 0 <= left < right <= width and 0 <= top < bottom <= height, (width, selector, box)
            # The menu is a child of mapHud in portrait.
            if selector == "#mapHud" and height > width:
                continue
            for a,b,c,d,other in rects:
                assert right<=a or left>=c or top>=d or bottom<=b, (width, selector, other)
            rects.append((left,top,right,bottom,selector))
    p.close()
    print("Passed phone and tablet layout, multi-touch, cancellation, inventory, pause, camera, zoom and pickup.")


def desktop_controls(browser):
    p = start(browser, False)
    assert p.is_visible("#nearby") and not p.is_visible("#touchControls")
    assert p.evaluate("getComputedStyle($('nearby')).pointerEvents==='none'")
    p.mouse.click(400, 300)
    assert p.evaluate("avatar.weapon()==='fist' && avatar.attacking() && collection.count()===0")
    p.keyboard.press("e")
    assert p.evaluate("collection.count()===5 && !currentPickup()")
    p.evaluate("placeMushroom()")
    for item in ("sword", "wand", "fist"):
        p.keyboard.press("x")
        assert p.evaluate("avatar.weapon()") == item
        p.mouse.click(400, 300)
        assert p.evaluate("avatar.attacking() && collection.count()===5")
        p.evaluate("()=>{dtGlobal=.04;render()}")
    p.keyboard.press("e")
    assert p.evaluate("collection.count()===6")
    p.keyboard.press("i")
    p.click('[data-weapon="sword"]')
    assert p.evaluate("avatar.weapon()==='sword' && !avatar.attacking()")
    p.click("#closeInventory")
    p.set_viewport_size({"width":390,"height":844})
    assert not p.is_visible("#touchControls") and not p.evaluate("touch.enabled")
    p.keyboard.press("v")
    assert p.evaluate("!cameraView.third()") and not p.is_visible("#nearby")
    p.mouse.click(105, 150)
    p.evaluate("()=>{dtGlobal=.04;render()}")
    assert p.evaluate("avatar.attacking() && gl.getError()===0 && collection.count()===6")
    p.close()
    print("Passed desktop keyboard and mouse pickup, camera and narrow window.")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"),
                                 args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    mobile_controls(browser)
    desktop_controls(browser)
    browser.close()
assert not errors, errors
