"""Check the deployed stable UI in bundled Chromium; never sends personal APIs."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='https://qijing-wangguan.lovable.app')
parser.add_argument('--game-url', default='https://cuppur.github.io/Wonderland-Crown/index.html')
parser.add_argument('--proxy', help='Optional HTTP proxy for the development network')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/playwright/published'
OUT.mkdir(parents=True, exist_ok=True)
report = {'url': args.url, 'checks': [], 'pageErrors': [], 'consoleErrors': [], 'badResources': []}

with sync_playwright() as p:
    network = {'proxy': {'server': args.proxy}} if args.proxy else {}
    browser = p.chromium.launch(headless=True, **network)
    page = browser.new_page(viewport={'width': 1920, 'height': 1080})
    page.on('pageerror', lambda error: report['pageErrors'].append(str(error)))
    page.on('console', lambda message: report['consoleErrors'].append(message.text) if message.type == 'error' else None)
    game_base = urljoin(args.game_url, './')
    page.on('response', lambda response: report['badResources'].append({'url': response.url, 'status': response.status}) if response.url.startswith(game_base) and response.status >= 400 else None)
    page.goto(args.url, wait_until='domcontentloaded', timeout=60000)
    game = page.frame_locator('iframe[title="奇境王冠"]')
    game.locator('#startBtn:enabled').wait_for(timeout=45000)
    frame = next(f for f in page.frames if f.url == args.game_url)
    frame.wait_for_function("document.readyState === 'complete' && typeof MobileEmoji === 'object'", timeout=60000)
    assert game.locator('.mode-option').count() == 1
    page.screenshot(path=str(OUT / 'home-desktop.png'))
    game.locator('#settingsBtn').click()
    assert game.locator('#cardOptions input').count() == 8
    game.locator('#cancelSettings').click()
    game.locator('[data-difficulty=nightmare]').click()
    assert game.locator('[data-difficulty=nightmare]').get_attribute('aria-pressed') == 'true'
    game.locator('#startBtn').click()
    game.locator('#blessingOverlay .rb-card').first.click()
    game.locator('#menuOverlay').wait_for(state='hidden')
    frame.wait_for_function("()=>{const clock=document.querySelector('#timer').textContent;return clock.startsWith('04:')&&Number(clock.slice(-2))<=56}", timeout=15000)
    assert game.locator('#enemyHud .hud-title').inner_text() == '噩梦王庭'
    assert game.locator('.card').count() == 8
    game.locator('[data-type="snake"]').click()
    point = frame.evaluate("() => { const f=CandyField.buildGeometry(innerWidth,innerHeight,'cross'),p=f.paths[1].at(.75); return CandyField.project(f,p.x,p.y); }")
    page.mouse.click(point['x'], point['y'])
    page.wait_for_timeout(250)
    assert float(game.locator('[data-type="snake"] .cool-label').inner_text()) > 0
    page.screenshot(path=str(OUT / 'battle-desktop.png'))
    report['checks'].append('1920x1080: live homepage, nightmare, opening blessing, timer, eight cards and deployment')
    print('[PASS] published desktop starts and deploys', flush=True)

    game.locator('#menuBtn').click()
    game.locator('#fullBtn').click()
    frame.wait_for_function('!!document.fullscreenElement', timeout=10000)
    assert page.evaluate("document.fullscreenElement?.tagName") == 'IFRAME'
    frame.evaluate('document.exitFullscreen()')
    report['checks'].append('the embedded game enters and exits fullscreen')

    page.set_viewport_size({'width': 844, 'height': 390})
    page.wait_for_timeout(400)
    assert game.locator('#bottomDock').is_visible()
    game.locator('#menuBtn').click()
    assert game.locator('#topButtons').is_visible()
    page.screenshot(path=str(OUT / 'battle-phone.png'))
    report['checks'].append('844x390: battlefield, cards and system menu remain accessible')
    print('[PASS] published phone layout and system menu', flush=True)
    assert not report['pageErrors'] and not report['consoleErrors'] and not report['badResources'], report
    report['resources'] = []
    for name in ['index.html', 'css/style.css', 'js/candy-field.js', 'js/ordinary-ai.js', 'js/nightmare-ai.js',
                 'js/night-mist.js', 'js/mobile-emoji.js', 'assets/data/game-rules.json', 'assets/emoji/mobile-emoji-atlas.png']:
        response = page.request.get(urljoin(game_base, name), timeout=60000)
        expected = subprocess.run(['git', 'show', 'UI:' + name], cwd=ROOT, check=True, capture_output=True).stdout
        matches = response.status == 200 and hashlib.sha256(response.body()).digest() == hashlib.sha256(expected).digest()
        report['resources'].append({'path': name, 'http': response.status, 'matchesUI': matches})
        assert matches, name + ' does not match UI source'
        print('[PASS] published source matches UI: ' + name, flush=True)
    report['checks'].append('entry, CSS, scripts and emoji atlas match the UI Git blobs byte for byte')
    legacy = browser.new_page()
    legacy.goto(urljoin(args.url, '/game/index.html'), wait_until='domcontentloaded', timeout=60000)
    legacy.wait_for_url(args.game_url, timeout=30000)
    legacy.locator('#startBtn:enabled').wait_for(timeout=30000)
    report['checks'].append('the previous public game address redirects to the playable game')
    print('[PASS] published fullscreen and legacy redirect', flush=True)
    report['passed'] = True
    browser.close()
(OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print('[PASS] no uncaught errors or failed game resources', flush=True)
