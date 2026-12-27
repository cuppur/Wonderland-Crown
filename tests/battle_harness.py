"""Drive the live local game in fixed time, with instrumentation only in the test response."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/playwright'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # WebKit can cancel buffered audio when a page closes.
            pass


@contextmanager
def battle_page(width=1920, height=1080, *, touch=False, engine='chromium'):
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = getattr(pw, engine).launch(headless=True)
        errors = []
        try:
            page = browser.new_page(viewport={'width': width, 'height': height},
                                    has_touch=touch, device_scale_factor=2 if touch else 1)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.add_init_script("window.requestAnimationFrame=()=>1")
            html = (ROOT / 'index.html').read_text(encoding='utf-8')
            html = html.replace('const game=new Game();', '''const game=new Game();
              window.battle={game,disabled,rules:{...rules,fxTiming:FX_TIMING},get blessing(){return blessing}};
              for (const k of ['start','stopGame','sfx','playCannon','playBurst','finishGame','resumeGame']) audio[k]=()=>{};
            ''')
            page.route('**/index.html?test=1', lambda r: r.fulfill(status=200, content_type='text/html', body=html))
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html?test=1')
            page.wait_for_selector('#startBtn:enabled', timeout=10000)
            yield page
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
