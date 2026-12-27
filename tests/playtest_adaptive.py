"""Focused nightmare decisions, isolation checks and real canvas comparisons."""
import json

from battle_harness import ROOT, OUT, battle_page


target = OUT / 'nightmare'
target.mkdir(parents=True, exist_ok=True)
with battle_page() as page:
    page.add_script_tag(path=str(ROOT / 'tests/fixtures/nightmare-decisions.js'))
    choices = page.evaluate('nightmareDecisions()')
    print('[PASS] re-plan, tower rescue, cash, cooldown, finish, restricted and new card, altered stats')
    print('[PASS] no live-state/RNG changes or private opponent resources in', choices['isolatedTrials'], 'trials')

pixels = {}
for engine, width, height in [('chromium', 1920, 1080), ('chromium', 844, 390), ('webkit', 844, 390)]:
    key = f'{engine}-{width}'
    with battle_page(width, height, touch=width < 900, engine=engine) as page:
        page.set_default_timeout(8000)
        click = page.tap if width < 900 else page.click
        click('[data-difficulty=nightmare]')
        assert page.locator('[data-difficulty=nightmare]').get_attribute('aria-pressed') == 'true'
        page.screenshot(path=target / f'home-{key}.png')
        click('#settingsBtn')
        click('#settings input[value=blessing]')
        click('#saveSettings')
        click('#startBtn')
        page.wait_for_function("__QJWG_TEST__.snapshot().state==='playing'", polling=80)
        page.evaluate('__QJWG_TEST__.step(7)')
        snapshot = page.evaluate('__QJWG_TEST__.snapshot()')
        assert snapshot['difficulty'] == 'nightmare' and any(u['side'] == 'enemy' for u in snapshot['units'])
        page.screenshot(path=target / f'opening-{key}.png')
        pixels[key] = page.evaluate("""()=>{
          const {game:g,rules:r}=battle,canvas=document.querySelector('#gameCanvas');
          const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
          g.units=[];g.fx=[];g.texts=[];g.projectiles=[];
          for(const side of ['player','enemy'])g.units.push(g.createUnit(side,'lion',1,side==='player'?.26:.74));
          const read=()=>{g.render();return ctx.getImageData(0,0,w,h).data};
          const changes=(a,b)=>{
            const diff=[0,0];
            for(let i=0;i<a.length;i+=4){
              if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)diff[(i/4)%w>w/2?1:0]++;
            }
            return diff;
          };
          const state=()=>JSON.stringify(__QJWG_TEST__.snapshot().units);
          const before=state();
          g.nightmare=false;const plain=read();
          g.nightmare=true;const mist=read();
          // The same stationary sprites and animation pose; advance only the mist clock.
          const draw=NightMist.draw;
          NightMist.draw=(ctx,u,hop,time,front)=>draw(ctx,u,hop,time+.42,front);
          const later=read();NightMist.draw=draw;
          if(before!==state())throw Error('Visual modified battle attributes');
          const effects=changes(plain,mist),motion=changes(mist,later);
          g.units=[];
          for(const [i,t] of Object.keys(r.units).entries()){
            const u=g.createUnit('enemy',t,i%3,.25+.225*Math.floor(i/3));
            if(i%2===0)g.buffUnit(u);
            if(i%3===0)u.hp*=.7;
            if(i===2)u.poisons=[{dps:2,t:5}];
            if(i===1)u.burn=2;
            g.units.push(u);
          }
          const own=['deer','gorilla','ant'];
          for(let i=0;i<3;i++)g.units.push(g.createUnit('player',own[i],i,.12));
          g.fx=[];g.render();
          return {effects,motion};
        }""")
        for name, (blue, red) in pixels[key].items():
            assert blue == 0 and red > 100, (name, key, pixels[key])
        page.screenshot(path=target / f'lineup-{key}.png')
        print('[PASS]', key, 'changed pixels [blue, red]', pixels[key])

(target / 'choices.json').write_text(json.dumps(dict(choices=choices, pixels=pixels), indent=2), encoding='utf-8')
