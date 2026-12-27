"""Measure gate HP per strike, including overlapping units, charged hits and crown effects."""
import json
from battle_harness import battle_page, OUT

out = OUT / 'siege'
out.mkdir(parents=True, exist_ok=True)
with battle_page() as page:
    result = page.evaluate("""() => {
      const {game:g,rules:r}=battle;
      const check=(yes,why)=>{if(!yes)throw Error(why)};
      const near=(x,y,why)=>check(Math.abs(x-y)<1e-7,why+' '+x+' vs '+y);
      const hits=[],log=[],orig=g.damageTower;
      g.damageTower=function(t,a,u,info){
        const before=t.hp,n=orig.call(this,t,a,u,info);
        near(n,before-t.hp,'HP delta');
        hits.push({id:u?.id,n,tick:Math.round(this.elapsed*60)});
        return n;
      };
      const reset=()=>{g.start();hits.length=0};
      g.mode='straight';
      // Full march from the actual spawn. One deployment per run, no AI, no tower fire.
      const hud=g.updateHUD;g.updateHUD=()=>{};
      for(const side of ['player','enemy'])for(const lane of [0,1,2])
      for(const [type,d] of Object.entries(r.units))for(const boost of [false,true]){
        reset();
        if(boost)check(g.armPotion(side,type),'arm');
        check(g.deploy(side,type,lane),'deploy');
        for(let i=0;i<2500&&(!hits.length||i<hits[0].tick+119);i++)g.update(1/60);
        const b=boost?r.buffs[type]:{},expected=d.attack*(b.attack||1);
        const count=type==='ant'?(boost?10:5):1;
        const prev=new Map();
        for(const hit of hits){
          const last=prev.get(hit.id);
          const multiplier=type==='elephant'&&!last?(boost?6:3):1;
          near(hit.n,expected*multiplier,'damage '+type);
          if(last)check((hit.tick-last)/60+1e-7>=d.interval/(b.attackSpeed||1),'double hit '+type);
          prev.set(hit.id,hit.tick);
        }
        check(prev.size===count,'missing units '+type);
        const wall=g.towers[side==='player'?'enemy':'player'];
        near(r.wall-wall.hp,hits.reduce((s,h)=>s+h.n,0),'unexplained loss');
        check(g.texts.filter(t=>t.wall).length<=1,'overlapping readouts');
        log.push({side,lane,type,boost,hits:hits.length,first:hits[0].n,total:r.wall-wall.hp});
      }
      g.updateHUD=hud;
      for(const side of ['player','enemy']){
        const other=side==='player'?'enemy':'player';
        reset();
        const wall=g.towers[other],pos=side==='player'?.98:.02;
        g.applyBlessing(side,'press_advantage');g.applyBlessing(side,'lion_king');
        const lion=g.createUnit(side,'lion',1,pos),victim=g.createUnit(other,'ant',1,pos);
        g.units=[lion,victim];g.buffUnit(lion);g.resolveUnitHit(lion,victim,200);
        g.unitAttack(lion,wall);near(r.wall-wall.hp,71.5,'(25 x 2 + 5) x 1.3');
        check(g.siegeLog[0][3].includes('百兽之王')&&g.siegeLog[0][3].includes('乘胜追击'),'missing source');
        const fox=g.createUnit(side,'fox',2,pos);g.buffUnit(fox);fox.shadowClone=true;fox.firstHit=6;
        g.unitAttack(fox,wall);near(hits.at(-1).n,28*6*1.3,'first hit');
        g.unitAttack(fox,wall);near(hits.at(-1).n,28*1.3,'single use');
        const saved=Math.random;
        try{
          g.applyBlessing(side,'dual_sovereignty');g.crown.progress=side==='player'?100:-100;
          const rolls=[.7,.45];Math.random=()=>rolls.shift();g.crown.update(g,0);
        }finally{Math.random=saved}
        near(hits.at(-1).n,3000,'lightning');check(g.siegeLog.at(-1)[2]==='雷霆裁决','bolt label');
        g.unitAttack(lion,wall);near(hits.at(-1).n,71.5,'command should affect speed only');
        const before=wall.hp;g.crownBarrage(side);g.updateBattleEvents(2);
        near(wall.hp,before,'barrage cannot hit a wall');
        wall.hp=3;g.unitAttack(lion,wall);near(wall.hp,0,'overkill');
        check(g.siegeLog.at(-1)[4]===3,'actual damage capped at remaining HP');
        reset();check(g.siegeLog.length===0,'new match');
      }
      delete g.damageTower;return log;
    }""")
    assert len(result) == 96
    (out / 'hits.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print('[PASS] 96 siege cases, per-unit timing and HP accounting, stacking, lightning and overkill')
    for width, height in [(1920,1080),(844,390)]:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_timeout(180)
        page.evaluate("""()=>{
          const {game:g}=battle;dispatchEvent(new Event('resize'));
          g.mode='cross';g.duration=300;g.start();g.applyBlessing('enemy','press_advantage');
          for(const [lane,type] of ['elephant','lion','dragon'].entries()){
            for(const side of ['enemy','player']){
              const u=g.createUnit(side,type,lane,side==='player'?.977:.023);
              if(side==='enemy')g.buffUnit(u);
              u.attackClock=0;u.charge=5;g.units.push(u);
            }
          }
          g.updateUnits(1/60);g.updateProjectiles(.3);g.updateHUD();g.render();
          if(g.siegeLog.length!==6||g.texts.filter(t=>t.wall).length!==6)throw Error('gate hit position');
        }""")
        assert page.evaluate("document.querySelector('#gameCanvas').getContext('2d').getImageData(1,1,1,1).data[3]===255")
        page.screenshot(path=out / f'gates-{width}.png')
        page.click('#menuBtn')
        page.click('#reportBtn')
        page.click('#siegeReport summary')
        assert page.locator('#siegeBody tr').count() == 6
        assert '重击' in page.locator('#siegeBody').inner_text()
        page.screenshot(path=out / f'report-{width}.png')
        page.click('#closeReportBtn')
        assert page.evaluate("battle.game.state")== 'playing'
    print('[PASS] both gate readouts and in-match report, desktop and mobile landscape')
