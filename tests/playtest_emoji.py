"""Verify fixed phone emoji in real Chromium/WebKit, DOM, battle Canvas and file/offline mode."""
import hashlib
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'output/playwright/emoji'
OUT.mkdir(parents=True,exist_ok=True)
META = json.loads((ROOT/'assets/emoji/source.json').read_text(encoding='utf-8'))
assert hashlib.sha256((ROOT/'assets/emoji/mobile-emoji-atlas.png').read_bytes()).hexdigest() == META['atlasSha256']


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

    def copyfile(self,source,output):
        try:
            super().copyfile(source,output)
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):
            pass


server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html?test=1'
html = (ROOT/'index.html').read_text(encoding='utf-8').replace('const game=new Game();','const game=new Game();window.__emojiTest={game,ctx};')
errors,results = [],[]
baseline = None
try:
    with sync_playwright() as pw:
        for engine in ['chromium','webkit']:
            browser = getattr(pw,engine).launch(headless=True)
            for mobile in [False,True]:
                context = browser.new_context(viewport={'width':844 if mobile else 1920,'height':390 if mobile else 1080},
                    has_touch=mobile,is_mobile=mobile,device_scale_factor=3 if mobile else 1)
                page=context.new_page()
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
                page.on('response',lambda r:errors.append(f'HTTP {r.status} {r.url}') if r.status>=400 else None)
                page.route('**/index.html?test=1',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
                page.add_init_script('window.requestAnimationFrame=()=>1;')
                for mode in ['cross']:
                    page.goto(url)
                    page.wait_for_function('window.MobileEmoji && MobileEmoji.isReady()')
                    result = page.evaluate('''({mode,symbols})=>{
                        const {game:g,ctx}=__emojiTest;g.mode=mode;g.start();
                        const native=ctx.fillText,draw=ctx.drawImage;let nativeEmoji=0,spriteDraws=0;
                        ctx.fillText=function(text,...args){if(/[🐍🦁🐘🐉👑💢🔥⚔]/u.test(text))nativeEmoji++;return native.call(this,text,...args);};
                        ctx.drawImage=function(image,...args){if(image.src?.includes('mobile-emoji-atlas.png'))spriteDraws++;return draw.call(this,image,...args);};
                        g.units=[];
                        for(const side of ['player','enemy'])for(const [i,type] of ['snake','lion','elephant','dragon','deer','gorilla','ant','fox'].entries()){
                            const u=g.createUnit(side,type,i%3,side==='player'?.27+i*.035:.73-i*.035);
                            g.moveUnit(u,1/60);u.bob=0;u.heavyReady=type==='elephant';u.buffed=type==='lion';g.units.push(u);
                        }
                        const directions=[],render=g.drawUnit;
                        g.drawUnit=function(u){const drawSprite=MobileEmoji.draw;MobileEmoji.draw=function(c,icon,...args){if(icon===({snake:'🐍',lion:'🦁',elephant:'🐘',dragon:'🐉',deer:'🦌',gorilla:'🦍',ant:'🐜',fox:'🦊'})[u.type])directions.push((u.type==='lion'||u.type==='fox' ? c.getTransform().b : -c.getTransform().a)*Math.cos(u.facing)>0);return drawSprite(c,icon,...args);};try{render.call(this,u);}finally{MobileEmoji.draw=drawSprite;}};
                        g.render();g.drawUnit=render;ctx.fillText=native;ctx.drawImage=draw;
                        const c=document.createElement('canvas');c.width=c.height=256;const p=c.getContext('2d');p.font='192px sans-serif';
                        const glyphs=symbols.map(icon=>{p.clearRect(0,0,256,256);MobileEmoji.draw(p,icon,128,128);const rgba=p.getImageData(0,0,256,256).data;let ink=0,color=0,hash=2166136261;for(let i=0;i<rgba.length;i+=4){const solid=rgba[i+3]>=128?1:0;ink+=solid;if(solid&&Math.max(...rgba.slice(i,i+3))-Math.min(...rgba.slice(i,i+3))>20)color++;hash=Math.imul(hash^solid,16777619);}return {icon,ink,color,alphaHash:hash>>>0};});
                        const cards=[...document.querySelectorAll('.card-art .emoji-icon')].map(el=>({text:el.textContent,bg:getComputedStyle(el).backgroundImage}));
                        const coin=document.querySelector('#coinAmount').getBoundingClientRect(),box=document.querySelector('#resourceBox').getBoundingClientRect();
                        return {nativeEmoji,spriteDraws,directions,glyphs,cards,coinFits:coin.right<=box.right,coinBounds:[coin.x,coin.width,box.x,box.width],coinFont:getComputedStyle(document.querySelector('#coinText')).fontSize};
                    }''',{'mode':mode,'symbols':META['symbols']})
                    assert result['nativeEmoji']==0 and result['spriteDraws']>=10,result
                    assert len(result['directions'])==16 and all(result['directions']),result['directions']
                    assert len(result['cards'])==8 and all('mobile-emoji-atlas.png' in c['bg'] for c in result['cards'])
                    assert result['coinFits'],(result['coinBounds'],result['coinFont'])
                    assert all(g['ink']>1000 and (g['color']>100 or g['icon'] in ('🦍','🐜')) for g in result['glyphs']),result['glyphs']
                    if baseline is None:
                        baseline=result['glyphs']
                    for glyph,reference in zip(result['glyphs'],baseline):
                        assert (glyph['icon'],glyph['ink'],glyph['alphaHash']) == (reference['icon'],reference['ink'],reference['alphaHash'])
                        # PNG unpremultiplication differs by one channel level in Cairo/Skia;
                        # allow a few pixels to cross the diagnostic color threshold.
                        assert abs(glyph['color']-reference['color']) <= max(32,glyph['ink']*.002),(glyph,reference)
                    page.screenshot(path=str(OUT/f'{engine}-{"phone" if mobile else "desktop"}-{mode}.png'))
                    if engine=='chromium' and not mobile and mode=='cross':
                        page.locator('#bottomDock').screenshot(path=str(OUT/'desktop-cards.png'))
                    page.locator('#audioBtn').evaluate('el=>el.click()')
                    assert page.locator('#audioBtn .emoji-icon').inner_text()=='🔇'
                    page.locator('#pauseBtn').evaluate('el=>el.click()')
                    assert page.locator('#pauseBtn .emoji-icon').inner_text()=='▶'
                    result.update(engine=engine,mobile=mobile,mode=mode)
                    results.append(result)
                    print(f'[PASS] {engine}/{"phone" if mobile else "desktop"}/{mode}: 24 fixed glyphs, DOM/Canvas, both facing directions, dynamic icons',flush=True)
                context.close()
            if engine=='chromium':
                context=browser.new_context(viewport={'width':844,'height':390})
                context.set_offline(True)
                page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto((ROOT/'index.html').as_uri())
                page.wait_for_function('MobileEmoji.isReady()')
                assert page.locator('.card-art .emoji-icon').count()==8
                page.locator('#startBtn').click()
                page.locator('#blessingOverlay .rb-card').first.click()
                page.locator('#blessingOverlay').wait_for(state='hidden')
                page.locator('.card[data-type="snake"]').click()
                page.mouse.click(420,175)
                page.screenshot(path=str(OUT/'offline-file.png'))
                context.close()
                print('[PASS] Offline file entry loads fixed emoji without fonts or network',flush=True)
            browser.close()
    assert not errors,errors
finally:
    (OUT/'report.json').write_text(json.dumps({'cases':results,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
    server.shutdown();server.server_close()
