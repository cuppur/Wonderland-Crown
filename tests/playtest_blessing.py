"""Real-browser frontend regression for 王权赐福 (Candy Bakery style).

Run: python tests/playtest_blessing.py
Captures 1920x1080 desktop and 844x390 phone-landscape screenshots in output/playwright/blessing/.
"""
from __future__ import annotations

import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/playwright/blessing"
OUT.mkdir(parents=True, exist_ok=True)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/index.html?test=1"

checks: list[str] = []
errors: list[str] = []


def passed(label: str) -> None:
    checks.append(label)
    print(f"[PASS] {label}", flush=True)


def assert_cards_inside_viewport(page, w: int, h: int) -> None:
    boxes = page.locator("#blessingOverlay .rb-card").evaluate_all(
        "es => es.map(e => { const r = e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })"
    )
    assert len(boxes) == 3, boxes
    for b in boxes:
        assert b["x"] >= -1 and b["y"] >= -1 and b["x"] + b["w"] <= w + 2 and b["y"] + b["h"] <= h + 2, (b, w, h)
    # Check pick buttons remain visible inside viewport
    btn_boxes = page.locator("#blessingOverlay .rb-pick-btn").evaluate_all(
        "es => es.map(e => { const r = e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })"
    )
    assert len(btn_boxes) == 3
    for b in btn_boxes:
        assert b["y"] >= 0 and b["y"] + b["h"] <= h + 2, (b, h)


def verify_enemy_tray(page, device, count):
    state = page.evaluate("__QJWG_TEST__.snapshot().blessing")
    assert [c["tier"] for c in state["selected"]] == [c["tier"] for c in state["enemySelected"]]
    tray = page.locator("#enemyBlessingTray")
    assert tray.locator(".rb-chip").count() == count
    for selector, edge in [("#blessingTray","left"),("#enemyBlessingTray","right")]:
        assert page.locator(selector).evaluate("""(el, edge)=>{
          const boxes=Array.from(el.children,chip=>chip.getBoundingClientRect());
          return boxes.every((r,i)=>r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
              (!i || (r.top>=boxes[i-1].bottom && Math.abs(r[edge]-boxes[0][edge])<1)));
        }""", edge)
    assert len({c["id"] for c in state["enemySelected"]}) == count
    assert tray.evaluate("""e=>{const r=e.getBoundingClientRect(),hint=document.querySelector('#actionHint').getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
        (r.left>=hint.right || r.top>=hint.bottom || r.bottom<=hint.top);
    }""")
    page.screenshot(path=str(OUT / f"blessing-tray-{device}.png"))
    tray.locator(".rb-chip").first.click()
    assert page.locator('[aria-selected="true"]').inner_text().startswith("敌方已选")
    assert page.locator("#blessingOverlay .rb-card-name").all_text_contents() == [c["name"] for c in state["enemySelected"]]
    assert page.evaluate("__QJWG_TEST__.snapshot().state") == "paused"
    page.screenshot(path=str(OUT / f"enemy-cards-{device}.png"))
    page.locator("#blessingOverlay .rb-close-btn").click()
    assert page.evaluate("__QJWG_TEST__.snapshot().state") == "playing"


try:
    with sync_playwright() as pw:
        # ================= Desktop 1920x1080 =================
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

        page.goto(URL)
        page.wait_for_function("!!window.__QJWG_TEST__ && window.MobileEmoji && MobileEmoji.isReady()")

        # 1. Verify catalog counts & tier weights
        meta = page.evaluate("""() => ({
          total: RoyalBlessing.CARDS.length,
          byTier: {
            biscuit: RoyalBlessing.CARDS.filter(c => c.tier === 'biscuit').length,
            cake: RoyalBlessing.CARDS.filter(c => c.tier === 'cake').length,
            starlight: RoyalBlessing.CARDS.filter(c => c.tier === 'starlight').length
          },
          weights: Object.fromEntries(RoyalBlessing.TIER_ORDER.map(k => [k, RoyalBlessing.TIERS[k].weight])),
          schedule: RoyalBlessing.SCHEDULE_SECONDS,
          max: RoyalBlessing.MAX_BLESSINGS
        })""")
        assert meta["total"] == 26, meta
        assert meta["byTier"] == {"biscuit": 6, "cake": 15, "starlight": 5}, meta
        assert meta["weights"] == {"biscuit": 30, "cake": 30, "starlight": 40}, meta
        assert meta["schedule"] == [0, 120, 240, 360, 480] and meta["max"] == 5, meta
        passed("全部 26 张王权赐福卡片、品阶数量（6/15/5）、概率（30/30/40）与触发时机一致")

        # 2. Homepage gallery modal & full 26-card view
        page.locator("#menuBlessingBtn").click()
        assert page.locator("#blessingOverlay").is_visible()
        page.get_by_role("tab", name="全部图鉴 (26)").click()
        assert page.locator("#blessingOverlay .rb-card").count() == 26
        gbox = page.locator(".rb-gallery-modal").bounding_box()
        assert gbox and gbox["y"] >= 0 and gbox["y"] + gbox["height"] <= 1082, gbox
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT / "blessing-gallery-desktop.png"))
        page.locator("#blessingOverlay .rb-close-btn").click()
        assert page.locator("#blessingOverlay").is_hidden()
        passed("首页王权赐福图鉴可完整展示全部 26 张糖果烘焙屋卡片")

        # 3. Unlimited match: opening blessing, peek battlefield, restore, then 2/4/6/8 min triggers (cap 5)
        slider = page.get_by_role("slider", name="单局时长")
        slider.press("End")
        assert slider.input_value() == "11"
        page.locator("#startBtn").click()
        assert page.locator("#blessingOverlay").is_visible()
        snap = page.evaluate("__QJWG_TEST__.snapshot()")
        assert snap["state"] == "paused" and snap["blessing"]["triggeredRounds"] == 1
        assert_cards_inside_viewport(page, 1920, 1080)

        # Peek battlefield & restore
        page.locator(".rb-peek-btn").click()
        assert page.locator("#blessingOverlay").is_hidden()
        assert page.locator("#blessingResumeBtn").is_visible()
        assert page.evaluate("__QJWG_TEST__.snapshot().state") == "paused"
        page.locator("#blessingResumeBtn").click()
        assert page.locator("#blessingOverlay").is_visible()
        passed("开局自动弹出第 1 次王权赐福、自动暂停，且支持临时查看战场与返回")

        # Deterministically screenshot all 3 tiers on desktop
        for tier, fname in [
            ("biscuit", "blessing-biscuit-desktop.png"),
            ("cake", "blessing-cake-desktop.png"),
            ("starlight", "blessing-starlight-desktop.png"),
        ]:
            page.evaluate("t => __QJWG_TEST__.blessing.openRound(1, t)", tier)
            page.wait_for_timeout(600)
            assert_cards_inside_viewport(page, 1920, 1080)
            page.screenshot(path=str(OUT / fname))
        passed("桌面 1920×1080 黄油曲奇 / 奶油蛋糕 / 琉璃星糖三阶卡片全部越界检验通过")

        # Pick Round 1 card -> resumes battle & shows chip in #blessingTray
        page.locator("#blessingOverlay .rb-card").first.click()
        assert page.locator("#blessingOverlay").is_hidden()
        assert page.evaluate("__QJWG_TEST__.snapshot().state") == "playing"
        assert page.locator("#blessingTray .rb-chip").count() == 1

        # Advance 2 minutes each for rounds 2 through 5 (freeze enemy AI in a clean second page so AFK castle survives 12 min)
        page2 = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page2.on("pageerror", lambda e: errors.append(str(e)))
        patched_html = (ROOT / "index.html").read_text(encoding="utf-8").replace(
            "const game=new Game();",
            "const game=new Game();window.blessingTestGame=game;window.blessingTestRules={units:UNIT_DATA,rules};game.updateAI=()=>{};",
        )
        page2.route("**/index.html?test=1", lambda r: r.fulfill(status=200, content_type="text/html", body=patched_html))
        page2.goto(URL)
        page2.wait_for_function("!!window.__QJWG_TEST__ && window.MobileEmoji && MobileEmoji.isReady()")
        page2.get_by_role("slider", name="单局时长").press("End")
        page2.locator("#startBtn").click()
        page2.locator("#blessingOverlay .rb-card").first.click()
        assert page2.locator("#blessingTray .rb-chip").count() == 1

        for expected_round in (2, 3, 4, 5):
            page2.evaluate("__QJWG_TEST__.step(120)")
            assert page2.locator("#blessingOverlay").is_visible(), expected_round
            st = page2.evaluate("__QJWG_TEST__.snapshot()")
            assert st["state"] == "paused" and st["blessing"]["triggeredRounds"] == expected_round, st
            page2.locator("#blessingOverlay .rb-card").first.click()
            assert page2.locator("#blessingTray .rb-chip").count() == expected_round

        # Advance another 4 minutes -> must NOT exceed 5 blessings
        page2.evaluate("__QJWG_TEST__.step(240)")
        assert page2.locator("#blessingOverlay").is_hidden()
        assert page2.evaluate("__QJWG_TEST__.snapshot().blessing.triggeredRounds") == 5
        verify_enemy_tray(page2, "desktop", 5)
        passed("每 2 分钟触发后续赐福，累计满 5 次后不再弹出，已选徽章正确显示在左上角")

        # Verify selected chips open the '本局已选' tab cleanly
        page2.locator("#blessingTray .rb-chip").first.click()
        assert page2.locator("#blessingOverlay").is_visible()
        assert page2.locator("#blessingOverlay .rb-card").count() == 5
        page2.locator("#blessingOverlay .rb-close-btn").click()
        assert page2.evaluate("__QJWG_TEST__.snapshot().state") == "playing"
        for side in ("player","enemy"):
            ids = page2.evaluate((ROOT / "tests/blessing_scenarios.js").read_text(encoding="utf-8"),side)
            assert set(ids) == set(page2.evaluate("__QJWG_TEST__.blessing.cards.map(c=>c.id)"))
        passed("双方各 26 项战斗赐福逐卡验证通过")
        page2.close()
        passed("点击战场徽章可回看本局已选赐福，关闭后无缝恢复战斗")
        browser.close()

        # ================= Mobile Landscape 844x390 =================
        browser = pw.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 844, "height": 390},
            is_mobile=True,
            has_touch=True,
            device_scale_factor=2,
        )
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

        page.goto(URL)
        page.wait_for_function("!!window.__QJWG_TEST__ && window.MobileEmoji && MobileEmoji.isReady()")
        page.locator("#startBtn").click()
        assert page.locator("#blessingOverlay").is_visible()

        for tier, fname in [
            ("biscuit", "blessing-biscuit-phone.png"),
            ("cake", "blessing-cake-phone.png"),
            ("starlight", "blessing-starlight-phone.png"),
        ]:
            page.evaluate("t => __QJWG_TEST__.blessing.openRound(1, t)", tier)
            page.wait_for_timeout(550)
            assert_cards_inside_viewport(page, 844, 390)
            page.screenshot(path=str(OUT / fname))

        page.locator("#blessingOverlay .rb-card").first.click()
        assert page.locator("#blessingOverlay").is_hidden()
        assert page.locator("#blessingTray .rb-chip").count() == 1
        passed("手机横屏 844×390 三阶卡片完整落屏无裁切，触控选卡后正常进入战斗")
        for round_number in (2,3,4,5):
            page.evaluate("r=>__QJWG_TEST__.blessing.openRound(r,'cake')", round_number)
            page.locator("#blessingOverlay .rb-card").first.tap()
        verify_enemy_tray(page, "phone", 5)
        context.close()
        browser.close()

    assert not errors, errors
    print(f"ALL BLESSING TESTS PASSED: {len(checks)} checks", flush=True)
finally:
    (OUT / "report.json").write_text(
        json.dumps({"checks": checks, "errors": errors}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    server.shutdown()
    server.server_close()
