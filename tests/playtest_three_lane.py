"""Real-browser regression for the three-lane sandbox. Run: python tests/playtest_three_lane.py."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/playwright"
OUT.mkdir(parents=True, exist_ok=True)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def snapshot(page):
    return page.evaluate("__QJWG_TEST__.snapshot()")


def step(page, seconds):
    page.evaluate("seconds => __QJWG_TEST__.step(seconds)", seconds)


def road(page, lane):
    return page.evaluate("""lane => {
        const {mode, geometry:{viewport:{w,h}}}=__QJWG_TEST__.snapshot();
        const field=CandyField.buildGeometry(w,h,mode);
        const point=field.paths[lane].at(.6);
        return CandyField.project(field,point.x,point.y);
    }""", lane)


def center(locator):
    bounds = locator.bounding_box()
    return {"x": bounds["x"] + bounds["width"] / 2, "y": bounds["y"] + bounds["height"] / 2}


def mouse_drag(page, locator, destination):
    start = center(locator)
    page.mouse.move(start["x"], start["y"])
    page.mouse.down()
    page.mouse.move(destination["x"], destination["y"], steps=12)
    page.mouse.up()


def card(page, side, unit):
    return page.locator(f'[data-side="{side}"] .card[data-type="{unit}"]')


def play(page, side, unit, lane):
    card(page, side, unit).click()
    point = road(page, lane)
    page.mouse.click(point["x"], point["y"])


def restart(page):
    page.locator("#menuBtn").click()
    page.locator("#testRestartBtn").click()


def watch_errors(page, errors):
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)


def main(url):
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        watch_errors(page, errors)
        page.goto(url)
        page.screenshot(path=OUT / "three-lane-home.png")
        page.locator("#testMatchBtn").click()
        state = snapshot(page)
        assert state["mode"] == "straight" and len(set(state["pathLengths"])) == 1
        assert not state["guardCannons"]["enabled"]
        for side in ("player", "enemy"):
            assert page.locator(f'[data-side="{side}"] .card:visible').count() == 8
            assert page.locator(f'[data-side="{side}"] .tactic:visible').count() == 2
        assert not page.locator("#timer").is_visible() and not state["crown"]["enabled"]
        assert page.evaluate("__QJWG_TEST__.snapshot().timeLeft === Infinity")
        step(page, 12)
        idle = snapshot(page)
        assert idle["state"] == "playing" and not idle["units"] and idle["coins"] == state["coins"]
        print("[PASS] 首页直达平行三路，双方八牌两技能，无 AI 与倒计时")

        blue_potion = page.locator("#potionBtn")
        red_potion = page.locator("#enemyDock .tactic").nth(0)
        mouse_drag(page, blue_potion, center(card(page, "enemy", "dragon")))
        assert snapshot(page)["potionArmed"] == {"player": None, "enemy": None}
        mouse_drag(page, blue_potion, center(card(page, "player", "dragon")))
        mouse_drag(page, red_potion, center(card(page, "enemy", "dragon")))
        armed = snapshot(page)["potionArmed"]
        assert armed == {"player": "dragon", "enemy": "dragon"}, (armed, page.locator("#actionHint").text_content(), errors)
        play(page, "player", "dragon", 0)
        mouse_drag(page, card(page, "enemy", "dragon"), road(page, 2))
        deployed = snapshot(page)
        assert {(u["side"], u["lane"], u["buffed"]) for u in deployed["units"]} == {
            ("player", 0, True), ("enemy", 2, True)
        }
        assert deployed["potionArmed"] == {"player": None, "enemy": None}
        for spawn in page.evaluate("__QJWG_TEST__.spawnHistory()"):
            assert spawn["t"] == deployed["geometry"]["spawns"][spawn["side"]]["dragon"][spawn["lane"]]["t"]
        mouse_drag(page, blue_potion, center(card(page, "player", "dragon")))
        mouse_drag(page, blue_potion, center(card(page, "player", "lion")))
        assert snapshot(page)["potionArmed"]["player"] == "dragon"
        play(page, "player", "dragon", 1)
        assert [u["buffed"] for u in snapshot(page)["units"] if u["side"] == "player"] == [True, True]
        assert snapshot(page)["potionArmed"]["player"] is None
        page.locator("#burstBtn").click()
        point = road(page, 1)
        page.mouse.click(point["x"], point["y"])
        mouse_drag(page, page.locator("#enemyDock .tactic").nth(1), road(page, 1))
        assert snapshot(page)["counters"]["burstUses"] == 2
        assert snapshot(page)["coins"] == state["coins"]
        assert all(cool == {"potion": 0, "burst": 0} for cool in snapshot(page)["tacticCool"].values())
        mouse_drag(page, page.locator("#enemyDock .tactic").nth(1), road(page, 1))
        assert snapshot(page)["counters"]["burstUses"] == 3
        page.screenshot(path=OUT / "three-lane-desktop.png")
        step(page, 15)
        assert snapshot(page)["counters"]["cannonLaunches"] == 0
        assert snapshot(page)["crown"]["progress"] == 0
        print("[PASS] 双方单位和技能可连续使用，药水保留单张待强化限制，守门炮默认禁用")

        restart(page)
        cannon = page.locator("#testCannonBtn")
        clear = page.locator("#testClearBtn")
        page.evaluate("""() => {
            document.querySelector('#qjwgSeedCannonTargets').click();
            document.querySelector('#testCannonBtn').click();
            __QJWG_TEST__.step(1/60);
            document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
        }""")
        assert all(snapshot(page)["guardCannons"]["windup"].values())
        cannon.click()
        assert not any(snapshot(page)["guardCannons"]["windup"].values())
        page.keyboard.press("Escape")
        step(page, .6)
        assert snapshot(page)["counters"]["cannonLaunches"] == 0
        mouse_drag(page, blue_potion, center(card(page, "player", "lion")))
        page.locator("#testCrownBtn").click()
        page.evaluate("""point => {
            document.querySelector('#burstBtn').click();
            document.querySelector('#gameCanvas').dispatchEvent(new PointerEvent('pointerdown', {
                clientX: point.x, clientY: point.y, cancelable: true
            }));
            document.querySelector('#testCannonBtn').click();
            for (let i=0;i<30 && __QJWG_TEST__.snapshot().counters.cannonLaunches<2;i++){
                __QJWG_TEST__.step(1/60);
            }
            document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
        }""", road(page, 0))
        before = snapshot(page)
        assert before["state"] == "paused" and before["units"]
        assert all(before["counters"]["cannonLaunchesBySide"].values())
        assert before["pendingBursts"] > 0 and any(p["kind"] == "cannon" for p in before["projectiles"])
        cannon.click()
        assert snapshot(page)["projectiles"] == before["projectiles"]
        clear.click()
        after = snapshot(page)
        assert not after["units"]
        for key in ("projectiles", "pendingBursts", "towerHp", "crown", "potionArmed", "counters"):
            assert after[key] == before[key], key
        page.keyboard.press("Escape")
        step(page, 2)
        settled = snapshot(page)
        assert not settled["pendingBursts"] and not settled["projectiles"]
        assert settled["towerHp"] == before["towerHp"] and settled["counters"] == before["counters"]
        cannon.click()
        restart(page)
        assert snapshot(page)["guardCannons"]["enabled"]
        cannon.click()
        page.locator("#testCrownBtn").click()
        print("[PASS] 守门炮开关取消瞄准并保留在途炮弹，清屏只移除双方单位，炮阵继续结算")

        crown = page.locator("#testCrownBtn")
        crown.click()
        page.evaluate("Math.random = () => .45")
        play(page, "player", "snake", 0)
        step(page, 8)
        assert snapshot(page)["crown"]["progress"] > 0
        crown.click()
        assert snapshot(page)["crown"] == {"enabled": False, "progress": 0, "active": -1, "cooldown": 0}
        crown.click()
        for unit in ("lion", "gorilla", "fox", "ant", "dragon", "elephant"):
            play(page, "player", unit, 2)
        for _ in range(50):
            if snapshot(page)["crown"]["active"] == 2:
                break
            step(page, .5)
        crown_state = snapshot(page)["crown"]
        assert crown_state["active"] == 2, crown_state
        assert page.locator("#crownBanner").is_visible()
        crown.click()
        assert not page.locator("#crownBanner").is_visible()
        assert snapshot(page)["crown"] == {"enabled": False, "progress": 0, "active": -1, "cooldown": 0}
        crown.click()
        restart(page)
        assert snapshot(page)["crown"] == {"enabled": True, "progress": 0, "active": -1, "cooldown": 0}
        crown.click()
        print("[PASS] 两条边路参与同一王冠，关闭后清除进度和生效中的奖励")

        restart(page)
        for _ in range(6):
            for i, unit in enumerate(("snake", "lion", "elephant", "dragon", "deer", "gorilla", "ant", "fox")):
                if snapshot(page)["state"] == "playing":
                    play(page, "enemy", unit, i % 3)
            step(page, 5.25)
        step(page, 60)
        assert snapshot(page)["state"] == "ended" and snapshot(page)["towerHp"]["player"] == 0
        assert page.locator("#resultTitle").inner_text() == "红方胜利"
        assert page.get_by_role("row", name="金币花费 0 0").is_visible()
        page.locator("#restartBtn").click()
        assert snapshot(page)["state"] == "playing" and not snapshot(page)["units"]
        page.locator("#menuBtn").click()
        page.locator("#homeBtn").click()
        page.locator("#startBtn").click()
        page.locator("#blessingOverlay .rb-card").first.click()
        page.locator("#blessingOverlay").wait_for(state="hidden")
        assert snapshot(page)["mode"] == "cross" and snapshot(page)["crown"]["enabled"]
        assert page.locator(".card:visible").count() == 8 and page.locator("#timer").is_visible()
        assert snapshot(page)["guardCannons"]["enabled"] and not cannon.is_visible()
        assert not clear.is_visible()
        page.locator("#menuBtn").click()
        page.locator("#homeBtn").click()
        page.locator("#testMatchBtn").click()
        assert not snapshot(page)["guardCannons"]["enabled"]
        print("[PASS] 真实红方出兵摧毁蓝方城门，结算、重开与返回正式对局正常")

        phone = browser.new_page(
            viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, device_scale_factor=3
        )
        watch_errors(phone, errors)
        phone.goto(url)
        phone.locator("#testMatchBtn").tap()
        red_card = card(phone, "enemy", "snake")
        start, end = center(red_card), road(phone, 1)
        session = phone.context.new_cdp_session(phone)
        session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [start]})
        for n in range(1, 9):
            xy = {axis: start[axis] + (end[axis] - start[axis]) * n / 8 for axis in ("x", "y")}
            session.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [xy]})
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        card(phone, "player", "lion").tap()
        point = road(phone, 2)
        phone.touchscreen.tap(point["x"], point["y"])
        assert {(u["side"], u["lane"]) for u in snapshot(phone)["units"]} == {("enemy", 1), ("player", 2)}
        assert phone.locator(".card:visible").count() == 16
        assert phone.locator("#enemyDock").bounding_box()["x"] > 422
        phone.screenshot(path=OUT / "three-lane-phone.png")
        phone.locator("#testCrownBtn").tap()
        assert snapshot(phone)["crown"]["enabled"]
        phone.locator("#testCannonBtn").tap()
        assert snapshot(phone)["guardCannons"]["enabled"]
        phone.locator("#testClearBtn").tap()
        assert not snapshot(phone)["units"]
        assert not errors, errors
        print("[PASS] 844×390 高 DPR 触屏拖拽、点击和布局，无浏览器错误")
        browser.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            main(f"http://127.0.0.1:{server.server_port}/index.html?test=1")
        finally:
            server.shutdown()
