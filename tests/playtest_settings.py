from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
out=Path('output/playwright')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(1920,1080),(844,390)]:
        page=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<900)
        page.set_default_timeout(4000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:print(m.text) if m.type=='error' else None)
        page.goto(f'http://127.0.0.1:{server.server_port}/?test=1')
        click=page.tap if w<900 else page.click
        page.screenshot(path=out/f'home-{w}.png')
        click('#settingsBtn')
        for key in ['potion','crown','blessing','snake','lion']:
            click(f'#settings input[value="{key}"]')
        page.wait_for_selector('#settings input[value=lion]:checked',state='attached')
        page.wait_for_timeout(350)
        page.screenshot(path=out/f'settings-{w}.png')
        assert page.eval_on_selector('#settings','e=>e.scrollHeight<=e.clientHeight')
        click('#saveSettings')
        page.reload()
        click('#startBtn')
        page.wait_for_timeout(700)
        assert not errors,errors
        s=page.evaluate('window.__QJWG_TEST__.snapshot()')
        assert not s['crown']['enabled'] and s['state']=='playing' and page.locator('.locked').count()>=3 and not errors
        page.screenshot(path=out/f'limited-{w}.png')
        page.reload()
        click('#settingsBtn')
        click('#settings input[value=blessing]')
        for key in ['dragon','deer','gorilla','ant','fox']:
            click(f'#settings input[value="{key}"]')
        assert page.locator('#settings input[value=elephant]').is_disabled()
        click('#saveSettings')
        click('#startBtn')
        for tier in ['cake','starlight','biscuit']:
            page.evaluate('t=>__QJWG_TEST__.blessing.openRound(1,t)',tier)
            offer=page.locator('#blessingOverlay').inner_text()
            assert not any(k in offer for k in ['炼金术士','双重王权','王权渴望','百兽之王','千影之术'])
        click('#blessingOverlay .rb-card:first-child')
        page.wait_for_function("__QJWG_TEST__.snapshot().state==='playing'")
        page.evaluate('__QJWG_TEST__.step(35)')
        units=page.evaluate('__QJWG_TEST__.snapshot().units')
        assert units and all(u['type']=='elephant' for u in units), units
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
