// Evaluate inside the real browser engine with rendering frames stopped between scenarios.
(side) => {
  const g=window.blessingTestGame, api=__QJWG_TEST__.blessing;
  const foe=side==='player'?'enemy':'player', sign=side==='player'?1:-1;
  const {units:UNIT_DATA,rules}=window.blessingTestRules;
  const checks=[];
  let id;
  function near(a,b){if(!(Math.abs(a-b)<1e-6))throw Error(side+' '+id+': '+a+' != '+b)}
  function expect(ok){if(!ok)throw Error(side+' '+id+' failed')}
  function setup(card){
    id=card; g.start(); g.coins[side]=100; expect(api.grant(side,id));
    expect(!g.has(foe,id));checks.push(id);
  }
  function unit(type,team=side,t=.5){
    const u=g.createUnit(team,type,1,t);g.units.push(u);return u;
  }
  function hurt(u,amount){return g.damage(u,amount,null,'test',false)}
  setup('golden_realm');
  g.simulate(1/60);near(g.coins[side],100+1.15/60);near(g.coins[foe],15+1/60);
  setup('spring_of_life');
  let u=unit('lion');u.hp=100;g.crown.active=1;g.crown.owner=side;
  g.updateUnits(.1);near(u.hp,100+u.regen*1.3*g.crown.rules.renew*.1);
  setup('swift_march');
  u=unit('lion');g.updateUnits(.1);near((u.t-.5)*sign,u.speed*1.2*.1/1070);
  setup('iron_body');u=unit('elephant');near(hurt(u,100),90);
  setup('rapid_draft');g.deploy(side,'lion',1);near(g.cool[side].lion,UNIT_DATA.lion.cooldown*.8);
  setup('crown_thirst');unit('lion',side,.5+.1*sign);g.crown.update(g,1);near(g.crown.progress,sign*1.2*g.crown.rules.rate);
  setup('fortress_wall');near(g.towers[foe].range,(g.field.x1R-g.field.x1L)/5);near(g.towers[side].range,g.towers[foe].range*1.5);
  setup('death_ember');u=unit('lion');let v=unit('elephant',foe);hurt(u,1e6);
  g.fx=[];g.updateBattleEvents(1/60);near(v.maxHp-v.hp,u.maxHp*.3);near(g.battleEvents.length,0);
  setup('bounty_hunter');for(let i=0;i<10;i++)hurt(unit('lion',foe),1e6);near(g.coins[side],110);
  setup('alchemist');g.armPotion(side,'lion');near(g.coins[side],96.5);near(g.tacticCool[side].potion,14);
  setup('last_stand');u=unit('elephant');near(hurt(u,100),90);u.t+=sign*.001;near(hurt(u,100),100);
  setup('press_advantage');u=unit('lion',side,.5+sign*.1);v=unit('elephant',foe,u.t);g.unitAttack(u,v);near(v.maxHp-v.hp,u.attack*1.3);
  setup('war_machine');g.useBurst(side,1);near(g.battleEvents.length,10);near(g.battleEvents[9].x,g.paths[1].at(sign>0?1:0).x);
  setup('snake_plague');u=unit('snake');v=unit('lion',foe);const other=unit('elephant',foe),further=unit('elephant',foe,.52);
  g.resolveUnitHit(u,v,1);v.poisons[0].t=3;hurt(v,1e6);near(other.poisons[0].t,3);near(further.poisons.length,0);near(other.poisons[0].dps,v.poisons[0].dps);
  setup('lion_king');u=unit('lion');v=unit('lion',foe);g.resolveUnitHit(u,v,1);hurt(v,1e6);
  const next=unit('lion'),wall=g.towers[foe];for(const lion of [u,next]){const hp=wall.hp;g.unitAttack(lion,wall);near(hp-wall.hp,lion.attack+5)}
  setup('elephant_quake');u=unit('elephant');v=unit('lion',foe);u.heavyReady=true;g.unitAttack(u,v);
  near(v.stun,2);const t=v.t,hp=u.hp;v.attackClock=0;g.updateUnits(.5);near(v.t,t);near(u.hp,hp);
  setup('dragon_eternal_flame');u=unit('dragon');v=unit('elephant',foe);g.resolveUnitHit(u,v,0);expect(v.burn===Infinity);near(v.burnDps,rules.skills.dragon.damage+v.maxHp*.02);
  setup('deer_revival');let deer=unit('deer'),host=unit('elephant');g.updateUnits(1/60);expect(deer.host===host);near(hurt(deer,100),0);hurt(host,1e6);near(hurt(deer,100),100);
  setup('gorilla_undying');u=unit('gorilla');u.hp=u.maxHp*.5;v=unit('lion',foe);v.hp=20;g.resolveUnitHit(u,v,200);near(u.hp,u.maxHp*.5+5);
  let before=u.hp;g.resolveUnitHit(u,g.towers[foe],100);near(u.hp-before,100*.5*(1-before/u.maxHp));
  setup('ant_sacrifice');g.deploy(side,'ant',1);const squad=g.units.slice();hurt(squad[0],1e6);near(hurt(squad[1],20),19);g.updateUnits(.1);near(squad[1].moveRate,1.05);
  setup('fox_thousand_shadows');u=unit('fox');u.foxRest=5;v=unit('lion',foe);g.resolveUnitHit(u,v,1e6);near(u.foxRest,0);
  u.foxRest=5;v=unit('lion',foe);g.resolveUnitHit(u,v,1);hurt(v,1e6);near(u.foxRest,0);
  v=unit('elephant',foe);g.updateUnits(1/60);const shadow=g.units.find(a=>a.shadowClone);expect(shadow);g.resolveUnitHit(shadow,v,1e6);near(shadow.foxRest,0);
  setup('mirror_legion');g.deploy(side,'elephant',1);near(g.units.length,2);near(g.units[1].maxHp,g.units[0].maxHp*.3);expect(g.units[1].mirror);
  setup('second_wind');u=unit('lion');hurt(u,1e6);near(u.hp,u.maxHp*.4);hurt(u,1e6);expect(u.dead);
  setup('starfall_cataclysm');g.updateMeteor(side,10);near(g.battleEvents.length,0);
  const alone=unit('elephant',foe,.1);v=unit('elephant',foe,.8);const nearby=unit('lion',foe,.81);g.updateMeteor(side,1/60);
  near(g.battleEvents[0].x,v.x);g.fx=[];g.updateBattleEvents(.59);near(v.hp,v.maxHp);g.updateBattleEvents(.01);near(v.hp,v.maxHp-v.maxHp*.3);near(nearby.hp,nearby.maxHp-nearby.maxHp*.3);near(alone.hp,alone.maxHp);
  g.updateMeteor(side,9.99);near(g.battleEvents.length,0);g.updateMeteor(side,.01);near(g.battleEvents.length,1);
  setup('dual_sovereignty');
  const rng=Math.random;
  try{
    for(const [first,second] of [[0,1],[4,2]]){
      const c=g.crown=new g.crown.constructor(rules.crown);
      const rest=[0,1,2,3,4,5].filter(i=>i!==first),rolls=[(first+.1)/6,(rest.indexOf(second)+.1)/5];
      Math.random=()=>rolls.shift();c.progress=100*sign;const hp=g.towers[foe].hp;c.update(g,0);
      expect(c.awardEffects.join()===first+','+second);near(c.remaining,rules.crown.duration);
      expect(c.hasEffect(second));near(hp-g.towers[foe].hp,first===4?g.towers[foe].maxHp*rules.crown.lightning:0);
      c.update(g,c.remaining);near(c.cooldown,rules.crown.cooldown);
    }
  }finally{Math.random=rng}
  setup('counter_horn');u=unit('elephant');g.towers[side].hp*=.75;near(hurt(u,100),95);
  g.start();near(g.reduction(u),0);near(g.blessings[side].lionBonus,0);near(g.blessings[side].kills,0);
  return checks;
}
