"""Play a complete real-time game via the UI, then restart and switch modes."""
import json
from functools import partial
from http.server import ThreadingHTTPServer
from io import BytesIO
from threading import Thread

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from battle_harness import OUT, ROOT, Quiet

folder = OUT / 'nightmare'
qa = folder / 'qa'
proof = qa / 'evidence'
proof.mkdir(parents=True, exist_ok=True)
run_id = 'nightmare-match'
checks = dict.fromkeys(['launch', 'render', 'input', 'coreLoop', 'outcome', 'restart'], 'NOT_RUN')
errors, inputs, observations = [], [], {}
evidence = dict(schemaVersion=1, runId=run_id, environment={}, inputTrace=inputs, observations=observations)
command = 'python tests/playtest_nightmare_ui.py'
record = dict(schemaVersion=3, status='NOT_RUN', verify=dict(command=command, exitCode=1),
              completeRun=dict(id=run_id, cleanContext=True, terminal='designed-outcome',
                               restart='initial-state', evidence='qa/evidence/run.json'),
              checks=checks, limitations=[dict(scope='设备', reason='本次完整对局使用桌面无头 Chromium，手机安装和触控另验。')])


def write_json(path, obj):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(path)


def observe(key, state, visual=None):
    assert not errors, errors
    observations[key] = dict(id=key, inputs=inputs.copy(), state=state)
    if visual:
        observations[key]['visual'] = str(visual.relative_to(ROOT))
    checks[key] = 'PASS'
    print('[PASS]', key, state, flush=True)


def snapshot():
    return page.evaluate('__QJWG_TEST__.snapshot()')


def click(selector):
    inputs.append(selector)
    page.locator(selector).first.click()


def watch(expr, timeout=12000):
    page.wait_for_function('()=>{const s=__QJWG_TEST__.snapshot();return ' + expr + '}', timeout=timeout)


write_json(qa / 'verification.json', record)
try:
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(headless=True)
        evidence['environment'] = dict(testedRuntime='Chromium ' + browser.version, viewport=[1920, 1080])
        page = browser.new_page(viewport={'width': 1920, 'height': 1080})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.set_default_timeout(12000)
        inputs.append('index.html?test=1')
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html?test=1')
        page.wait_for_selector('#startBtn:enabled')
        assert snapshot()['state'] == 'menu' and snapshot()['difficulty'] == 'ordinary'
        observe('launch', {'page': 'menu', 'default': 'ordinary'})
        click('[data-difficulty=nightmare]')
        page.screenshot(path=folder / 'home-1920.png')
        page.reload()
        page.wait_for_selector('#startBtn:enabled')
        assert page.locator('[data-difficulty=nightmare]').get_attribute('aria-pressed') == 'true'
        inputs.append('duration Home')
        page.locator('#durationRange').press('Home')
        assert page.locator('#durationRange').input_value() == '1'
        click('#startBtn')
        click('#blessingOverlay .rb-card')
        watch("s.state==='playing' && s.difficulty==='nightmare' && s.scene.loaded")
        screen = proof / 'battle.png'
        board = page.locator('#gameCanvas')
        img = Image.open(BytesIO(board.screenshot(path=screen))).convert('RGB')
        assert img.size == (1920, 1080) and len(img.getcolors(2**22)) > 1000
        click('.card[data-type=lion]')
        point = page.evaluate("""()=>{
          const f=CandyField.buildGeometry(innerWidth,innerHeight,'cross'),p=f.paths[1].at(.28);
          return CandyField.project(f,p.x,p.y);
        }""")
        inputs.append('middle lane')
        board.click(position=dict(x=point['x'], y=point['y']))
        watch("s.units.some(u=>u.type==='lion' && u.side==='player')")
        own = snapshot()
        watch("s.units.some(u=>u.side==='enemy')")
        page.wait_for_timeout(2400)
        path = folder / 'live-1920.png'
        img2 = Image.open(BytesIO(board.screenshot(path=path))).convert('RGB')
        diff = ImageChops.difference(img, img2).crop((240, 220, 1680, 780)).getbbox()
        assert diff and diff[2] - diff[0] > 100, diff
        observe('render', {'size': img.size, 'changedBounds': diff}, path)
        assert own['coins']['player'] < 10 and own['blessing']['selected']
        observe('input', dict(unit='lion', lane=1, gold=own['coins']['player']))
        enemy = next(u for u in snapshot()['units'] if u['side'] == 'enemy')
        assert page.locator('#enemyHud .hud-title').inner_text() == '噩梦王庭'
        watch("s.timeLeft<42 && (s.counters.cannonLaunches>0 || s.units.some(u=>u.hp<u.maxHp))", 47000)
        battle = snapshot()
        page.screenshot(path=folder / 'fight-1920.png')
        observe('coreLoop', dict(remaining=battle['timeLeft'], enemy=enemy['type'],
                                 towers=battle['towerHp'], counters=battle['counters']))
        page.wait_for_selector('#resultOverlay:not(.hidden)', timeout=95000)
        result = page.locator('#resultTitle').inner_text()
        detail = page.locator('#resultDetail').inner_text()
        assert snapshot()['state'] == 'ended' and result in ('胜利', '平局', '败北') and '噩梦' in detail
        page.screenshot(path=proof / 'result.png')
        observe('outcome', dict(terminal='designed-outcome', result=result, detail=detail), proof / 'result.png')
        click('#restartBtn')
        page.wait_for_selector('#blessingOverlay .rb-card')
        fresh = snapshot()
        assert fresh['difficulty'] == 'nightmare' and fresh['timeLeft'] == 60
        assert not fresh['units'] and set(fresh['towerHp'].values()) == {15000} and set(fresh['coins'].values()) == {15}
        click('#blessingOverlay .rb-card')
        watch("s.state==='playing' && s.units.some(u=>u.side==='enemy')")
        observe('restart', dict(restart='initial-state', time=fresh['timeLeft'], hp=fresh['towerHp'], coins=fresh['coins']))
        for button, mode in [('#testMatchBtn', None), ('#startBtn', 'ordinary')]:
            click('#menuBtn')
            click('#homeBtn')
            if mode:
                click('[data-difficulty=ordinary]')
            click(button)
            if mode:
                click('#blessingOverlay .rb-card')
            watch("s.state==='playing'")
            assert snapshot()['difficulty'] == mode
            assert page.locator('#enemyHud .hud-title').inner_text() == '暮影王庭'
        assert not errors, errors
        browser.close()
        server.shutdown()
    record['verify']['exitCode'] = 0
    record['status'] = 'PASS'
except BaseException:
    record['status'] = 'FAIL'
    pending = next((k for k in checks if checks[k] != 'PASS'), None)
    if pending:
        checks[pending] = 'FAIL'
    print('Browser errors:', errors)
    raise
finally:
    write_json(proof / 'run.json', evidence)
    write_json(qa / 'verification.json', record)
