"""Export the phone's actual Noto emoji to a portable atlas. Development tools only.

python tools/build_mobile_emoji.py --source output/emoji-source/phone-NotoColorEmoji.ttf
Requires existing Python fontTools and Playwright Chromium; no game runtime dependencies.
"""
import argparse
import base64
import hashlib
import json
import re
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    args = parser.parse_args()
    source_hash = hashlib.sha256(args.source.read_bytes()).hexdigest()
    recorded = ROOT/'assets/emoji/source.json'
    if recorded.is_file():
        assert source_hash == json.loads(recorded.read_text(encoding='utf-8'))['sourceSha256'], 'Use the pinned phone font version'
    font = TTFont(args.source)
    names = {n.nameID: n.toUnicode() for n in font['name'].names}
    assert names[1] == 'Noto Color Emoji' and 'SIL Open Font License' in names[13]
    symbols = re.search(r"const SYMBOLS='([^']+)'", (ROOT/'js/mobile-emoji.js').read_text(encoding='utf-8')).group(1)
    assert all(ord(c) in font.getBestCmap() for c in symbols)
    options = subset.Options()
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes={ord(c) for c in symbols})
    sub.subset(font)
    font.flavor = 'woff'
    out = ROOT/'assets/emoji'
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='qjwg-emoji-') as temporary:
        folder = Path(temporary)
        font.save(folder/'phone.woff')
        (folder/'index.html').write_text('<meta charset="utf-8"><style>@font-face{font-family:Phone;src:url(phone.woff)}</style>',encoding='utf-8')
        server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=temporary))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(headless=True)
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
                page.evaluate("document.fonts.load('192px Phone')")
                data = page.evaluate('''symbols=>{
                    const sheet=document.createElement('canvas');sheet.width=1280;sheet.height=1024;
                    const c=sheet.getContext('2d');c.font='192px Phone';c.textAlign='center';c.textBaseline='middle';
                    [...symbols].forEach((icon,i)=>c.fillText(icon,(i%5)*256+128,Math.floor(i/5)*256+128));
                    return sheet.toDataURL('image/png').split(',')[1];
                }''',symbols)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
    (out/'mobile-emoji-atlas.png').write_bytes(base64.b64decode(data))
    metadata = dict(source='Android /system/fonts/NotoColorEmoji.ttf', sourceVersion=names[5],copyright=names[0],
                    sourceSha256=source_hash,license='OFL-1.1',
                    atlasSize=[1280,1024],cellSize=256,renderFontSize=192,symbols=list(symbols),
                    atlasSha256=hashlib.sha256((out/'mobile-emoji-atlas.png').read_bytes()).hexdigest())
    (out/'source.json').write_bytes((json.dumps(metadata,ensure_ascii=False,indent=2)+'\n').encode('utf-8'))
    print(f'Exported {len(symbols)} phone emoji, {(out/"mobile-emoji-atlas.png").stat().st_size} bytes')


if __name__ == '__main__':
    main()
