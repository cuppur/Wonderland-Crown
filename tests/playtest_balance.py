"""Exercise the October balance changes in the actual battle engine."""
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/playwright/balance'
OUT.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html?test=1'
html = (ROOT/'index.html').read_text(encoding='utf-8').replace('const game=new Game();', 'const game=new Game();window.__balance={game,units:UNIT_DATA,buffs:BUFFS,potion:POTION};')
report = {'checks': [], 'errors': []}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width':1920,'height':1080})
        page.on('pageerror', lambda e: report['errors'].append(str(e)))
        page.add_init_script('window.requestAnimationFrame=()=>1;')
        page.route('**/index.html?test=1', lambda r:r.fulfill(status=200,content_type='text/html',body=html))
        page.goto(url)
        page.wait_for_function("!!window.__balance")
        result = page.evaluate("""()=>{
          const {game:g,units,buffs,potion}=__balance;g.start();
          const towers=Object.values(g.towers).map(t=>[t.hp,t.maxHp]);
          const lion=g.createUnit('player','lion',1,.2),victim=g.createUnit('enemy','elephant',1,.8);
          g.units=[lion,victim];g.resolveUnitHit(lion,victim,lion.attack);const normalHit=1000-victim.hp;
          lion.hp=300;g.units=[lion];g.updateUnits(1);const regen=lion.hp-300;
          g.buffUnit(lion);victim.hp=1000;g.resolveUnitHit(lion,victim,lion.attack);const enhancedHit=1000-victim.hp;
          const enhanced={};for(const type of Object.keys(units)){
            const u=g.createUnit('player',type,1,.2);g.buffUnit(u);const first=u.range;
            const duplicate=g.buffUnit(u);enhanced[type]={range:u.range,first,duplicate,scale:u.visualScale,size:u.size,hp:u.maxHp,attack:u.attack,regen:u.regen};
          }
          const snake=g.createUnit('player','snake',1,.2);victim.hp=1000;victim.poisons=[];
          g.resolveUnitHit(snake,victim,snake.attack);g.buffUnit(snake);g.resolveUnitHit(snake,victim,snake.attack);
          const poisons=victim.poisons.map(p=>({dps:p.dps,duration:p.t}));
          const commander=new OrdinaryCommander('player',{units,buffs,potion});
          const aiRanges=Object.fromEntries(Object.keys(units).map(t=>[t,commander.stats(t,true).range]));
          const rangeHits=[];for(const type of Object.keys(units)){for(const buffed of [false,true]){for(const inside of [false,true]){
            g.start();const u=g.createUnit('player',type,1,.35),v=g.createUnit('enemy','elephant',1,.65);
            if(buffed)g.buffUnit(u);u.attackClock=0;v.attackClock=999;
            v.x=u.x+u.range*g.laneScale(1)+v.size*.35*g.unitScale()+(inside?-.5:.5);v.y=u.y;g.units=[u,v];
            g.updateUnits(0);rangeHits.push({type,buffed,inside,attacked:u.attackClock>0});
          }}}
          g.start();return {rangeHits,towers,normalHit,regen,enhancedHit,enhanced,poisons,aiRanges,restartHp:g.towers.player.hp,report:document.querySelector('#reportBody').textContent};
        }""")
        assert result['towers'] == [[15000,15000],[15000,15000]] and result['restartHp']==15000
        assert (result['normalHit'],result['enhancedHit'],result['regen']) == (25,50,20)
        for t, r in {'snake':40,'lion':50,'elephant':60,'dragon':80}.items():
            u=result['enhanced'][t]
            assert abs(u['range']-r*1.3)<1e-8 and abs(u['scale']-.7*1.3)<1e-8
            assert not u['duplicate'] and u['first']==u['range'] and result['aiRanges'][t]==u['range']
        assert all(r['inside']==r['attacked'] for r in result['rangeHits']), result['rangeHits']
        assert result['poisons'] == [{'dps':2,'duration':10},{'dps':4,'duration':15}]
        assert '50.0' in result['report'] and '30.0' in result['report'] and '灵愈鹿' in result['report']
        page.evaluate("""() => {
          const {game:g}=window.__balance;
          const check=(value,label)=>{if(!value)throw Error(label)};
          const unit=(side,type,t)=>g.createUnit(side,type,1,t);
          g.start();g.deploy('player','ant',1);
          check(g.units.length===5 && g.coins.player===5,'ant deployment');
          g.start();g.coins.player=30;g.armPotion('player','ant');g.deploy('player','ant',1);
          check(g.units.length===10 && g.units.every(u=>u.buffed),'enhanced swarm');
          g.start();const deer=unit('player','deer',.5), ally=unit('player','lion',.5), enemy=unit('enemy','lion',.51);
          ally.hp=100;enemy.attackClock=10;deer.attackClock=0;ally.attackClock=10;g.units=[deer,ally,enemy];g.updateUnits(0);
          check(ally.hp===130 && enemy.hp===690,'parallel healing and attack');
          g.start();const healer=unit('player','deer',.5),near=unit('player','lion',.53),second=unit('player','lion',.56),far=unit('player','lion',.85);
          g.buffUnit(healer);near.hp=100;second.hp=200;far.hp=250;healer.hp=300;g.units=[healer,near,second,far];g.updateUnits(0);
          check(near.hp===145&&second.hp===245&&far.hp===250&&healer.hp===300,'enhanced deer heals all injured allies in range');
          check(g.towers.player.damage===200&&g.towers.enemy.damage===200,'new guard cannon damage');
          g.start();const fox=unit('player','fox',.5), target=unit('enemy','lion',.51);
          g.units=[fox,target];g.updateUnits(0);check(g.units.length===3 && g.units[2].foxRest===5 && g.units[2].firstHit===3,'clone inherits lockout');
          g.units=[fox,g.units[2]];g.updateUnits(5);check(g.units.every(u=>u.foxRest===0),'independent disengagement');
          g.start();const enhancedFox=unit('player','fox',.5);
          g.buffUnit(enhancedFox);g.units=[enhancedFox,unit('enemy','lion',.51)];g.updateUnits(0);
          check(g.units.length===3 && g.units[2].buffed && g.units[2].firstHit===6,'enhanced fox keeps one clone with sixfold first hit');
          g.start();const scout=unit('player','fox',.3),front=unit('enemy','lion',.31),back=unit('enemy','deer',.47),outside=unit('enemy','dragon',.75);
          front.x=scout.x+12;back.x=scout.x+199*g.laneScale(scout.lane);outside.x=scout.x+201*g.laneScale(scout.lane);
          back.y=outside.y=front.y=scout.y;
          g.units=[scout,back];g.updateUnits(0);
          check(g.units.length===2,'fox still needs a nearby enemy to trigger');
          g.units=[scout,front,back,outside];g.updateUnits(0);
          check(g.units.length===5 && Math.abs(g.units[4].t-(back.t-.008))<.002,'fox searches within 200 range units and picks the farthest valid target');
          g.start();check(g.crown.label()==='王冠待争夺'&&g.crown.split===0,'neutral first frame');
          g.units=[unit('enemy','lion',.4)];g.crown.update(g,2);
          check(g.crown.progress===-4&&g.crown.split===0,'single-color first claim');
          g.units.push(unit('player','lion',.6));g.crown.update(g,.45);
          check(g.crown.progress===-4&&g.crown.split===1,'sustained two-color contest');
          g.start();g.units=[unit('player','lion',.6),unit('enemy','lion',.4)];g.crown.update(g,1);
          check(g.crown.progress===0,'equal pressure');g.units.push(unit('player','ant',.6));g.crown.update(g,1);
          check(Math.abs(g.crown.progress-.4)<1e-8,'ant pressure');
          const random=Math.random;
          try {for(let effect=0;effect<6;effect++){
            g.start();g.units=[unit('player','lion',.6)];Math.random=()=>(effect+.5)/6;
            g.crown.progress=99;g.crown.update(g,1);
            check(g.crown.owner==='player' && g.crown.progress===0,'shared award');
            if(effect===0)check(g.crown.moveRate('enemy')===.7&&g.crown.moveRate('player')===1,'frost slows the opposing side only');
            if(effect===1)check(g.crown.regenRate('player')===3&&g.crown.regenRate('enemy')===1,'renewal boosts the winner only');
            if(effect===2)check(g.crown.moveRate('player')===1.3&&g.crown.attackRate('player')===1.3,'command boosts move and attack');
            if(effect===3){
              const worker=unit('player','lion',.499);g.moveUnit(worker,1/60);g.moveUnit(worker,1/60);
              check(worker.t>=.97,'portal teleports crossing allies to the opposing gate');
            }
            if(effect===4)check(g.towers.enemy.hp===12000 && g.crown.cooldown===20,'single lightning');
            if(effect===5)check(g.battleEvents.length===30 && g.crownBarrages===1 && g.coins.player===15 && g.tacticCool.player.burst===0 && g.crown.cooldown===20,'crown barrage fires all three lanes for free');
            if(effect<4) {check(g.crown.remaining===20,'effect duration');g.crown.update(g,20);check(g.crown.cooldown===20,'rest');}
            g.crown.update(g,30);g.crown.update(g,1);check(g.crown.progress===2,'contest resumes');
          }} finally {Math.random=random}
        }""")
        page.evaluate("""()=>{const g=__balance.game;g.start();g.units=[g.createUnit('enemy','deer',0,.34)];g.crown.update(g,20);g.elapsed=20;g.updateHUD();g.render()}""")
        assert page.locator('#modeLabel').inner_text() == '蓝 30% · 红 70%'
        for width,height in [(1920,1080),(844,390)]:
            page.set_viewport_size({'width':width,'height':height})
            page.wait_for_timeout(200)
            page.evaluate("__balance.game.render()")
            page.screenshot(path=str(OUT / f'crown-red70-{width}.png'))
        page.evaluate("""()=>{const g=__balance.game;const random=Math.random;
          try {Math.random=()=>.4;g.crown.update(g,30);g.elapsed=50;g.updateHUD();g.render()}
          finally{Math.random=random}}""")
        assert page.locator('#modeLabel').inner_text() == '敌方 · 王者号令 20s'
        assert page.locator('#crownBanner').get_attribute('data-side') == 'enemy'
        page.screenshot(path=str(OUT / 'crown-red-wins-844.png'))
        for width,height in [(1920,1080),(844,390)]:
            page.set_viewport_size({'width':width,'height':height})
            page.wait_for_timeout(200)
            for effect, label in enumerate(["frost", "renewal", "command", "portal", "lightning", "barrage"]):
                page.evaluate("""effect=>{const g=__balance.game,random=Math.random;
                  try {
                    g.start();
                    const lineup=[['player','deer',0,.43],['player','lion',1,.56],['player','gorilla',2,.63],
                                  ['enemy','dragon',0,.65],['enemy','elephant',1,.46],['enemy','fox',2,.7]];
                    g.units=lineup.map(args=>g.createUnit(...args));
                    g.units.forEach((u,i)=>{u.hp*=.70+i*.045});
                    Math.random=()=>(effect+.5)/6;
                    g.crown.progress=99;
                    g.crown.update(g,.4);
                    g.crown.update(g,.62);
                    g.elapsed=9.5;g.timeLeft=g.duration-g.elapsed;
                    g.updateHUD();g.render();
                  }finally{Math.random=random}}""", effect)
                banner = page.locator('#crownBanner')
                assert banner.is_visible() and banner.get_attribute('data-stage') == 'onset'
                assert banner.get_attribute('data-side') == 'player'
                assert banner.get_attribute('data-effect') == str(effect)
                assert banner.locator('.crown-banner-name').inner_text() == [
                    '永冬降临','生命复苏','王者号令','时空裂隙','雷霆裁决','全线炮火'][effect]
                assert banner.locator('.crown-banner-clock').inner_text() == ('即发' if effect >= 4 else '20s')
                assert banner.evaluate("(node)=>getComputedStyle(node).pointerEvents") == 'none'
                page.wait_for_timeout(450)
                page.screenshot(path=str(OUT / f'crown-opening-{label}-{width}.png'))
                page.evaluate("__balance.game.crown.update(__balance.game,3);__balance.game.updateHUD()")
                if effect >= 4:
                    assert banner.is_hidden()
                else:
                    assert banner.is_visible() and banner.get_attribute('data-stage') == 'active'
        page.evaluate("""()=>{
          const g=__balance.game;g.start();g.coins={player:100,enemy:100};
          g.armPotion('player','ant');g.armPotion('player','lion');
          g.deploy('player','ant',1);g.deploy('player','ant',1);g.deploy('player','lion',0);
          g.deploy('enemy','dragon',0);g.armPotion('enemy','fox');g.deploy('enemy','fox',1);
          g.useBurst('player',2);g.useBurst('player',2);
          g.units.push(g.createUnit('enemy','lion',1,.06),g.createUnit('player','lion',1,.94));
          g.updateCannons(0);g.updateCannons(1);
          const random=Math.random;
          try{
            Math.random=()=>.05;g.crown.progress=100;g.crown.update(g,0);
            g.crown.update(g,20);g.crown.update(g,30);
            g.crown.progress=-100;g.crown.update(g,0);
            g.crown.update(g,20);g.crown.update(g,30);
            g.crown.progress=100;g.crown.update(g,0);
          }finally{Math.random=random}
          g.damageTower(g.towers.player,1800);g.damageTower(g.towers.enemy,3700);
          g.elapsed=192;g.end();
        }""")
        assert page.locator('#resultTitle').inner_text() == '胜利'
        assert page.locator('#resultDetail').inner_text() == '时间结束 · 用时 3:12'
        assert page.locator('#matchStats tr').evaluate_all('rows=>rows.map(row=>Array.from(row.cells,cell=>cell.textContent))') == [
            ['城墙剩余血量','13200 / 15000','11300 / 15000'], ['夺得王冠','2 次','1 次'],
            ['购买棋子','2 张','2 张'], ['购买药水','1 瓶','1 瓶'],
            ['发动爆裂炮阵','1 次','0 次'], ['守卫炮开火','1 发','1 发'], ['金币花费','45','25']]
        for width,height in [(1920,1080),(844,390)]:
            page.set_viewport_size({'width':width,'height':height})
            page.wait_for_timeout(180)
            page.evaluate("__balance.game.render()")
            assert page.locator('.match-report').evaluate("(node)=>node.scrollWidth<=node.clientWidth+1")
            assert page.locator('#restartBtn').is_visible()
            page.screenshot(path=str(OUT / f'match-report-{width}.png'))
        page.locator('#restartBtn').click()
        page.locator('#blessingOverlay .rb-card').first.click()
        assert page.locator('#resultOverlay').is_hidden()
        page.evaluate("__balance.game.end()")
        assert page.locator('#matchStats tr').evaluate_all('rows=>rows.slice(1).map(row=>Array.from(row.cells,cell=>cell.textContent).slice(1))') == [
            ['0 次','0 次'],['0 张','0 张'],['0 瓶','0 瓶'],['0 次','0 次'],['0 发','0 发'],['0','0']]
        assert not report['errors'], report['errors']
        report.update(passed=True, measurements=result)
        report['checks']=['15000城墙开局与重开','狮子25/50直伤及20每秒回血','四种强化射程与体型+30%且不重复放大','强化毒15秒独立叠加','AI射程估计和数值报告同步','八单位攻击边界、鹿并行治疗、蚁群与分身、王冠争夺与冷却','双方战报七行统计与重开清零']
        for label in report['checks']: print('[PASS] '+label, flush=True)
        browser.close()
finally:
    (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    server.shutdown();server.server_close()
