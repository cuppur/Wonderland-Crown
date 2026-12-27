/* Nightmare planner. Try legal plays in disposable copies of the live battlefield.
   No opening book or per-animal priority list. Only the winning order is purchased. */
(() => {
'use strict';
const sides=['player','enemy'];
const silent={sfx(){},playCannon(){},playBurst(){}};
const discard={push(){}};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Share immutable terrain and rules only. Remap live references (including
// mounted healers, fireballs and poison clocks) before advancing a trial.
function forkBattle(g,side){
 const f=Object.assign(Object.create(Object.getPrototypeOf(g)),{
  forecast:true,state:'playing',mode:g.mode,field:g.field,paths:g.paths,elapsed:g.elapsed,
  timeLeft:g.timeLeft,nextId:g.nextId,audio:silent,random:()=>.5,hint(){},
  fx:discard,texts:discard,spawnHistory:discard,burstUses:0,cannonLaunches:0,
  cannonLaunchesBySide:{player:0,enemy:0},matchPurchases:{player:{potions:0,bursts:0},enemy:{potions:0,bursts:0}},
  coins:{player:0,enemy:0,[side]:g.coins[side]},cool:{[side]:{...g.cool[side]}},
  tacticCool:{[side]:{...g.tacticCool[side]}},potionArmed:{[side]:g.potionArmed[side]},
  towers:{},blessings:{},battleEvents:g.battleEvents.map(e=>({...e})),
  crown:Object.assign(Object.create(Object.getPrototypeOf(g.crown)),g.crown)
 });
 const refs=new Map();
 for(const s of sides){
  f.towers[s]={...g.towers[s]};
  refs.set(g.towers[s],f.towers[s]);
  f.blessings[s]={...g.blessings[s],cards:new Set(g.blessings[s].cards)};
 }
 f.units=g.units.map(u=>{
  const v={...u,contributors:{...u.contributors},poisons:u.poisons.map(p=>({t:p.t,dps:p.dps}))};
  refs.set(u,v);return v;
 });
 for(const u of f.units)if(u.host)u.host=refs.get(u.host);
 f.projectiles=g.projectiles.map(p=>({...p,source:refs.get(p.source)||{...p.source},target:refs.get(p.target)}));
 return f;
}

class NightmareCommander extends OrdinaryCommander {
 constructor(side,rules){
  super(side,rules);
  this.foe=side==='enemy'?'player':'enemy';
  this.plan=null;
 }

 // Compare each offered blessing with the same unmodified fight. A unit
 // blessing gets a trial with that unit; global effects use the most
 // efficient available body for the present budget. Discount a late arrival.
 chooseBlessing(g,candidates){
  const side=this.side,foe=this.foe;
  const options=this.choices(g).filter(a=>a.type&&a.lane===0);
  const opponent=g.units.filter(u=>u.side===foe&&!u.dead).sort((a,b)=>this.progress(a)-this.progress(b))[0];
  const estimate=a=>{
   const u=this.stats(a.type,a.buff);
   const count=u.buff.count||this.rules.skills[a.type]?.count||1;
   return Math.sqrt(u.hp*u.attack/u.interval)*count/Math.max(.1,a.cost+a.wait*g.income(side));
  };
  options.sort((a,b)=>estimate(b)-estimate(a));
  const best=options[0],horizon=Math.min(30,g.timeLeft);
  const stakes=Math.min(90,g.timeLeft),income=g.income(side);
  const sample=this.reply(g);
  let winner=candidates[0],top=-Infinity;
  for(const card of candidates){
   if(card.unit&&!g.cardEnabled(card.unit))continue;
   const focus=(card.unit&&options.find(a=>a.type===card.unit))||best;
   const a=focus&&focus.wait<horizon?{...focus,lane:opponent?.lane??1}:null;
   const trial=forkBattle(g,side);
   trial.updateHUD=()=>{};
   trial.applyBlessing(side,card.id);
   const reply=sample||(!opponent&&best?{...best,buffed:best.buff,lane:1}:null);
   const base=this.forecast(g,a,horizon,reply);
   const boosted=this.forecast(trial,a,horizon,reply);
   let score=Number.isFinite(boosted-base)?boosted-base:0;
   if(card.unit&&focus&&best)score*=clamp(estimate(focus)/estimate(best),.2,1);
   // Savings and additional crown draws can outlive the simulated skirmish.
   const goldValue=best?Math.abs(base)/Math.max(best.cost,1)+80:80;
   const casts=g.potionEnabled?Math.max(0,stakes-g.tacticCool[side].potion)/g.potionSeconds(side):0;
   const kills=g.units.filter(u=>u.side===foe&&!u.dead).length;
   const energy=g.crown.progress*(side==='player'?1:-1);
   const claim=g.crownEnabled?clamp((stakes-g.crown.cooldown-g.crown.remaining)/70+energy/100,0,1.5):0;
   let money=(trial.income(side)-income)*stakes;
   if(card.id==='alchemist')money+=casts*(g.potionCost(side)-trial.potionCost(side));
   if(card.id==='bounty_hunter')money+=kills+stakes*income/Math.max(1,best?.cost||1);
   if(card.id==='dual_sovereignty')score+=claim*g.towers[foe].maxHp*this.rules.crown.lightning/3;
   if(card.id==='crown_thirst')score+=claim*g.towers[foe].maxHp*this.rules.crown.lightning/12;
   score+=money*Math.min(150,goldValue);
   if(score>top){winner=card;top=score}
  }
  return winner;
 }

 // Defensive value depends on actual surviving HP and damage output. A swarm
 // is counted body by body, so do not multiply it by its deployment size here.
 material(f,u){
  if(u.dead)return 0;
  const hp=Math.max(0,u.hp-u.poisons.reduce((sum,p)=>sum+p.dps*Math.min(2,p.t),0)-u.burnDps*Math.min(2,u.burn));
  const health=(hp+Math.min(hp,3*u.regen))/(1-f.reduction(u));
  const rate=f.crown.attackRate(u.side);
  const power=Math.sqrt(health*(u.attack/u.interval)*rate);
  return power*(.65+.7*(u.side==='player'?u.t:1-u.t));
 }

 // All available cards compete for each road, with or without an upgrade.
 // Delayed actions compete too: a cheaper purchase can lose to waiting for
 // enough income, for a card to cycle, or for a potion or blast to recharge.
 choices(g){
  const side=this.side,coins=g.coins[side],income=g.income(side),ready=g.tacticCool[side];
  const armed=g.potionArmed[side],list=[];
  const add=(type,cost,cd,buff=false)=>{
   const wait=Math.max(0,cd,cost<=coins?0:(cost-coins)/income);
   if(!Number.isFinite(wait)||wait>=g.timeLeft)return;
   for(let lane=0;lane<g.paths.length;lane++)list.push({type,lane,buff,cost,wait});
  };
  for(const [type,d] of Object.entries(this.rules.units)){
   if(!g.cardEnabled(type)||(armed&&armed!==type))continue;
   const cd=Math.max(g.cool[side][type]||0,3-g.elapsed,this.lastDeploy+2-g.elapsed);
   add(type,d.cost,cd);
   if(!armed&&g.potionEnabled&&this.rules.buffs[type])add(type,d.cost+g.potionCost(side),Math.max(cd,ready.potion),true);
  }
  if(g.units.some(u=>u.side===this.foe&&!u.dead))add(null,this.rules.burst.cost,ready.burst);
  return list;
 }

 purchase(f,action){
  const {type,lane,buff}=action,side=this.side;
  if(!type)return f.useBurst(side,lane);
  if(buff&&!f.armPotion(side,type))return false;
  return f.deploy(side,type,lane);
 }

 // Infer a plausible reply from visible purchases. The opponent's real
 // hand, reserves and pending inputs are never inspected. The alternative
 // without this reply is always scored separately.
 reply(g){
  const recent=g.spawnHistory.filter(m=>m.side===this.foe).slice(-8);
  if(recent.length<2)return null;
  const last=recent[recent.length-1];
  let index=recent.length-2;
  while(index>0&&(recent[index].type!==last.type||recent[index].buffed!==last.buffed))index--;
  const match=recent[index].type===last.type&&recent[index].buffed===last.buffed;
  const action=match?recent[index+1]:recent[0];
  const {type,lane,buffed}=action;
  if(!g.cardEnabled(type)||!this.rules.units[type]||(buffed&&!g.potionEnabled))return null;
  const gap=match?action.at-recent[index].at:(last.at-recent[0].at)/(recent.length-1);
  let when=last.at+gap;
  for(const seen of recent){
   if(seen.type===type)when=Math.max(when,seen.at+g.draftSeconds(this.foe,this.rules.units[type]));
   if(buffed&&seen.buffed)when=Math.max(when,seen.at+g.potionSeconds(this.foe));
  }
  if(when<g.elapsed-2||when>g.elapsed+16)return null;
  return {type,lane,buffed,wait:Math.max(0,when-g.elapsed),weight:match?.55:.28};
 }

 // Reuse the game engine for movement, combat, cannons, buffs and projectiles.
 // Price a possible capture without peeking at which random prize it will draw.
 forecast(g,action,horizon,reply=null,follow=null){
  const f=forkBattle(g,this.side),side=this.side,foe=this.foe;
  const before=f.towers[side].hp-f.towers[foe].hp;
  const dt=f.units.length>10?.2:.125;
  const stride=Math.round(.4/dt);
  let energy=f.crown.progress*(side==='player'?1:-1),capture=0;
  let order=action,paidAt=0,answered=!reply,occupancy=0,material=0,gate=0;
  for(let tick=0;tick*dt<horizon;tick++){
   const time=tick*dt;
   if(order&&time+1e-8>=order.wait){
    const span=time-paidAt;
    f.coins[side]+=span*f.income(side);
    for(const type in f.cool[side])f.cool[side][type]=Math.max(0,f.cool[side][type]-span);
    for(const skill of ['potion','burst'])f.tacticCool[side][skill]=Math.max(0,f.tacticCool[side][skill]-span);
    if(!this.purchase(f,order))return -Infinity;
    paidAt=time;
    order=order===action?follow:null;
   }
   if(!answered&&time>=reply.wait){
    // Only this disposable scenario assumes the opponent can pay.
    f.coins[foe]=this.rules.units[reply.type].cost;
    f.cool[foe]={};f.potionArmed[foe]=reply.buffed?reply.type:null;
    f.deploy(foe,reply.type,reply.lane);
    answered=true;
   }
   f.elapsed+=dt;
   if(f.crown.remaining>0){
    f.crown.remaining-=dt;
    if(f.crown.remaining<=0){f.crown.active=-1;f.crown.cooldown=f.crown.rules.cooldown}
   }else if(f.crown.cooldown>0)f.crown.cooldown-=dt;
   for(const s of sides)f.updateMeteor(s,dt);
   f.updateUnits(dt);f.updateCannons(dt);f.updateProjectiles(dt);f.updateBattleEvents(dt);
   if(f.towers[side].hp<=0)return -1e6+time*100;
   if(f.towers[foe].hp<=0)return 1e6-time*100;
   if(tick%stride===0){
    const contest=f.crownEnabled&&!capture&&f.crown.remaining<=0&&f.crown.cooldown<=0;
    let pressure=0;
    for(const u of f.units){
     const sign=u.side===side?1:-1;
     material+=sign*this.material(f,u);
     if(contest&&f.invading(u))pressure+=sign*(u.type==='ant'?f.crown.rules.antWeight:1)*(f.has(u.side,'crown_thirst')?1.2:1);
    }
    if(contest){
     occupancy+=pressure;
     energy+=pressure*f.crown.rules.rate*stride*dt;
     if(Math.abs(energy)>=100){
      const owner=energy>0?side:foe,wall=f.towers[energy>0?foe:side];
      const draws=f.has(owner,'dual_sovereignty')?2:1;
      capture=Math.sign(energy)*wall.maxHp*f.crown.rules.lightning*draws/f.crown.rules.effects.length*(1-time/horizon*.6);
     }
    }
    gate+=f.towers[side].hp-f.towers[foe].hp-before;
   }
   if(!f.units.length&&!order&&answered&&!f.projectiles.length)break;
  }
  const net=f.towers[side].hp-f.towers[foe].hp;
  const samples=Math.ceil(horizon/(stride*dt));
  const terminal=horizon>=g.timeLeft;
  const lead=terminal?Math.sign(net)*4000:0;
  return lead+capture+(net-before)*(terminal?1.5:.62)+gate/samples*.25+
   (material*1.35+occupancy*230)/samples*(terminal?.12:1);
 }

 startPlan(g,actions){
  const own=this.side,base=forkBattle(g,own);
  const travel=actions.filter(a=>a.type).map(a=>1070/this.stats(a.type,a.buff).speed);
  const slowest=Math.max(0,...travel);
  const horizon=Math.min(g.timeLeft,clamp(slowest+10,30,48));
  const baseline=this.forecast(base,null,horizon);
  const candidates=actions.filter(a=>a.wait<horizon);
  this.plan={base,baseline,candidates,index:0,horizon,reply:this.reply(g),all:candidates};
 }

 // Reconsider a short list with a second purchase. Compare supporting the
 // same road with the strongest independent use of the remaining budget.
 // Only the first order can be sent; the second will be re-planned live.
 continuations(job){
  const {base:g,all,horizon}=job,side=this.side;
  const ranked=[...job.candidates].sort((a,b)=>b.score-a.score);
  if(g.units.length>10||horizon<15||!ranked.length||ranked[0].gain>1e5)return [];
  const trials=[];
  for(const first of ranked.slice(0,5)){
   if(!first.type||first.gain<=0)continue;
   const choices=[];
   for(const next of all){
    if(!next.type||!Number.isFinite(next.score)||next.score<=0)continue;
    const cost=first.cost+next.cost;
    const gold=cost<=g.coins[side]?0:(cost-g.coins[side])/g.income(side);
    const draft=first.type===next.type?g.draftSeconds(side,this.rules.units[next.type]):0;
    const potion=first.buff&&next.buff?g.potionSeconds(side):0;
    const wait=Math.max(next.wait,gold,first.wait+Math.max(2,draft,potion));
    if(wait>=horizon*.55)continue;
    choices.push({...next,wait,value:next.score/(1+wait/horizon)});
   }
   choices.sort((a,b)=>b.value-a.value);
   const together=choices.find(b=>b.lane===first.lane);
   const other=choices.find(b=>b.lane!==first.lane);
   for(const second of [together,other])if(second)trials.push({first,second});
  }
  return trials;
 }

 // If an upgrade is valuable, count the lost time on that order when
 // considering a competing purchase. Free surplus remains available for support.
 select(job){
  const {base:g,candidates,horizon}=job,side=this.side,income=g.income(side);
  const reserve=candidates.filter(a=>a.buff).sort((a,b)=>b.score-a.score)[0];
  let best=null;
  for(const a of candidates){
   if(a.pairScore!==undefined)a.score=.62*a.score+.38*a.pairScore;
   if(!a.buff&&a.cost>0&&reserve&&reserve.score>0&&horizon>20&&a.gain<1e5){
    const shortfall=clamp(a.cost+reserve.cost-g.coins[side]-reserve.wait*income,0,a.cost);
    a.score-=reserve.score*.56*shortfall/a.cost;
   }
   if(!best||a.score>best.score)best=a;
  }
  return best;
 }

 update(g){
  if(g.state!=='playing')return;
  const side=this.side;
  // A fresh order, blast, crown, blessing or change of field cancels even a
  // pending decision to save. Re-evaluate before spending any real coins.
  const revision=g.spawnHistory.length+g.burstUses+g.crown.awards.player+g.crown.awards.enemy+g.blessings[side].cards.size;
  if(this.revision!==revision||this.field!==g.field){
   this.plan=null;this.revision=revision;this.field=g.field;this.nextThink=0;
  }
  if(g.elapsed+1e-8<this.nextThink)return;
  let job=this.plan;
  if(!job){
   const actions=this.choices(g);
   const soon=Math.min(...actions.map(a=>a.wait));
   if(soon>.3){this.nextThink=g.elapsed+Math.min(1,soon-.3);return}
   this.startPlan(g,actions);
   job=this.plan;
  }
  // Spread trials over battle ticks. Never use wall-clock speed to choose a move.
  const batch=job.base.units.length>10?1:2;
  const trials=job.pairs||job.candidates;
  for(let n=0;n<batch&&job.index<trials.length;n++){
   if(job.pairs){
    const {first,second}=job.pairs[job.index++];
    const gain=this.forecast(job.base,first,job.horizon,job.responding?job.reply:null,second)-job.baseline;
    if(Number.isFinite(gain)&&Math.abs(gain)<1e5){
     const value=gain/Math.max(.1,first.cost+second.cost+second.wait*g.income(side)*.15);
     first.pairScore=Math.max(first.pairScore??-Infinity,value);
    }
    continue;
   }
   const a=job.candidates[job.index++];
   const gain=this.forecast(job.base,a,job.horizon,job.responding?job.reply:null)-job.baseline;
   if(!job.responding)a.gain=gain;
   else a.gain+=(gain-a.gain)*job.reply.weight;
   // A decisive finish or rescue is worth more than leftover coins.
   const price=a.gain>1e5?1:Math.max(.1,a.cost+g.income(side)*a.wait*.22);
   a.score=a.gain/price;
  }
  if(job.index<trials.length)return;
  if(job.reply&&!job.responding&&job.base.units.length<12){
   job.candidates.sort((a,b)=>b.score-a.score);
   job.candidates=job.candidates.slice(0,9);
   job.index=0;job.responding=true;
   job.baseline=this.forecast(job.base,null,job.horizon,job.reply);
   return;
  }
  if(!job.pairs){
   job.pairs=this.continuations(job);
   if(job.pairs.length){job.index=0;return}
  }
  this.plan=null;
  const pick=this.select(job);
  if(!pick||pick.score<=0){this.nextThink=g.elapsed+.6;this.phase='hold';return}
  const delay=job.base.elapsed+pick.wait-g.elapsed;
  if(delay>.02){this.nextThink=g.elapsed+Math.min(2,delay);this.phase='save';return}
  if(!pick.type){
   if(g.useBurst(side,pick.lane))this.phase='burst';
  }else if(g.canAfford(side,pick.cost)&&!(g.cool[side][pick.type]>0)&&this.deploy(g,pick.lane,pick)){
   this.phase=pick.buff?'upgrade':'deploy';
  }
  this.nextThink=g.elapsed+.1;
 }
}
window.NightmareCommander=NightmareCommander;
})();
