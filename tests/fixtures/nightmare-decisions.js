/* Fixtures run only in the local instrumented page. No test cards in the game. */
window.nightmareDecisions=()=>{
 const {game:g,disabled,rules:r}=battle;
 const results={};
 const check=(ok,label)=>{if(!ok)throw Error(label+' '+JSON.stringify(results))};
 const actual=Object.keys(r.units);
 const original=Math.random;
 const hud=g.updateHUD,update=g.updateAI;
 const start=({ban=[],coins=20,hp=15000,foeHP=15000,left=200,lane=null,potion=0,burst=0}={})=>{
  disabled.clear();
  for(const key of ban)disabled.add(key);
  g.mode='cross';g.duration=300;g.start();g.elapsed=55;g.timeLeft=left;
  g.coins.enemy=coins;g.towers.player.hp=foeHP;g.towers.enemy.hp=hp;
  g.tacticCool.enemy={potion,burst};
  const ai=new NightmareCommander('enemy',r);
  g.updateAI=()=>ai.update(g);
  if(lane!==null){
   for(let n=0;n<4;n++){
    const u=g.createUnit('player','lion',lane,.84+.002*n);
    g.buffUnit(u);u.attackClock=0;g.units.push(u);
   }
  }
  return ai;
 };
 const decide=ai=>{
  for(let i=0;i<70&&ai.phase==='opening'&&g.state==='playing';i++)g.simulate(1/60);
  const order=g.spawnHistory.find(a=>a.side==='enemy');
  const shot=g.battleEvents.find(e=>e.kind==='burst'&&e.side==='enemy');
  return {phase:ai.phase,unit:order?.type,buffed:order?.buffed,
          lane:order?.lane??(shot&&g.nearestLane(shot)),balance:g.coins.enemy};
 };
 try{
  Math.random=()=>.5;
  g.updateHUD=()=>{};
  check(actual.every(k=>r.units[k].cost===10),'all current base prices');
  const normal=results.open=decide(start());
  check(normal.unit&&normal.buffed,'open field upgrade');
  results.safe=decide(start({coins:10}));
  check(results.safe.phase==='save'&&!g.potionArmed.enemy,'can save without wasting potion');
  results.urgent=[];
  for(const lane of [0,1,2]){
   const blast=decide(start({hp:400,lane}));
   const block=decide(start({hp:400,coins:10,lane}));
   const onCooldown=decide(start({hp:400,lane,burst:18}));
   results.urgent.push({blast,block,onCooldown});
   check(blast.phase==='burst'&&blast.lane===lane,'emergency blast');
   check(block.unit&&!block.buffed&&block.lane===lane,'low budget changes plan');
   check(onCooldown.unit&&onCooldown.lane===lane,'respect artillery cooldown');
  }
  results.finish=decide(start({left:8,foeHP:80}));
  check(results.finish.unit==='snake'&&results.finish.buffed,'only fast unit can finish');
  for(let k=0;k<470&&g.state==='playing';k++)g.simulate(1/60);
  check(g.towers.player.hp===0,'the fast unit actually reaches the gate in time');
  const cooling=start({potion:20});
  g.cool.enemy[normal.unit]=24;
  results.cooldown=decide(cooling);
  check(!results.cooldown.buffed&&results.cooldown.unit!==normal.unit,'both cooldowns honored');
  const reduced=start({ban:[normal.unit,'crown','potion']});
  const available=reduced.choices(g);
  check(available.length===(actual.length-1)*g.paths.length&&available.every(a=>!a.buff&&a.type!==normal.unit),'enumerate enabled pool');
  results.only=decide(start({ban:actual.filter(k=>k!=='lion').concat('potion')}));
  check(results.only.unit==='lion'&&!results.only.buffed,'only permitted animal');
  // Same cost and pool. Change the combat stats of an existing card in the test page.
  const saved={...r.units.deer};
  try{
   Object.assign(r.units.deer,{speed:220,attack:180,hp:1600,interval:.1});
   results.rebalanced=decide(start());
   check(results.rebalanced.unit==='deer'&&normal.unit!=='deer','revalue stats');
   r.units.deer.cost=100;
   results.expensive=decide(start());
   check(results.expensive.unit!=='deer','revalue price');
  }finally{Object.assign(r.units.deer,saved)}
  // A ninth data row with no named priority or per-animal strategy.
  try{
   r.units.guest={...r.units.lion,speed:220,attack:160,hp:1800,interval:.2};
   r.buffs.guest={...r.buffs.lion};
   const ai=start();
   check(ai.choices(g).length===(actual.length+1)*g.paths.length*2,'variable deck size');
   results.extra=decide(ai);
   check(results.extra.unit==='guest','unseen card selected');
  }finally{delete r.units.guest;delete r.buffs.guest}
  const plan=start();
  plan.update(g);
  const before=plan.plan;
  check(before&&!!g.deploy('player','elephant',0),'precondition');
  plan.update(g);
  check(plan.plan!==before&&plan.plan.base.units.some(u=>u.side==='player'),'new opponent action cancels stale plan');
  const scout=start();
  for(const [type,lane,at] of [['lion',1,36],['fox',2,44],['lion',1,52]]){
   g.spawnHistory.push({side:'player',type,lane,at,buffed:false});
  }
  results.predicted=scout.reply(g);
  check(results.predicted?.type==='fox'&&results.predicted.lane===2,'respond to a repeated visible sequence');
  // A busy snapshot includes a rider, a poison clock, a fireball, pending shelling
  // and a crown. No trial may draw real randomness or read the other purse.
  const ai=start();
  const host=g.createUnit('enemy','lion',1,.51),rider=g.createUnit('enemy','deer',1,.51);
  const dragon=g.createUnit('player','dragon',1,.49);
  host.poisons.push({t:10,dps:2,source:dragon});
  rider.host=host;g.units.push(host,rider,dragon);
  for(const id of ['deer_revival','mirror_legion','starfall_cataclysm'])g.applyBlessing('enemy',id);
  g.applyBlessing('player','bounty_hunter');
  Object.assign(g.crown,{active:3,remaining:8,owner:'enemy',awardEffects:[3,1]});
  g.unitAttack(dragon,host);
  g.battleEvents.push({kind:'burst',x:host.x,y:host.y,t:1.1,side:'player'});
  const state=()=>JSON.stringify([g.nextId,g.units,g.towers,g.siegeLog,g.fx,g.texts,g.spawnHistory,g.projectiles,
   g.battleEvents,g.crown,g.matchPurchases,g.blessings,g.coins,g.cool,g.tacticCool,g.potionArmed],
   (key,v)=>v instanceof Set?[...v]:v);
  const initial=state();
  const hidden=[g.coins,g.cool,g.tacticCool,g.potionArmed];
  const descriptors=hidden.map(obj=>Object.getOwnPropertyDescriptor(obj,'player'));
  try{
   Math.random=()=>{throw Error('Simulation RNG touched')};
   for(const obj of hidden)Object.defineProperty(obj,'player',{get(){throw Error('Hidden player resource')}});
   const trials=ai.choices(g);
   check(trials.every(a=>Number.isFinite(ai.forecast(g,a,25))),'all isolated branches executable');
   const options=RoyalBlessing.CARDS.filter(c=>['second_wind','mirror_legion','iron_body'].includes(c.id));
   check(options.includes(ai.chooseBlessing(g,options)),'blessing selection from offer');
   results.isolatedTrials=trials.length;
  }finally{
   hidden.forEach((obj,i)=>Object.defineProperty(obj,'player',descriptors[i]));
  }
  check(initial===state(),'forecasts must not affect live game');
  return results;
 }finally{
  Math.random=original;disabled.clear();g.updateHUD=hud;g.updateAI=update;
 }
};
