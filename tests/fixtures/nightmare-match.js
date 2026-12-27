/* Both commanders use the real 60 Hz engine and share the same pool and offers. */
window.nightmareMatch = ({seed,side,ban,duration,blessings}) => {
 const {game:g,rules,disabled,blessing}=battle;
 const sides=['player','enemy'],other=side==='player'?'enemy':'player';
 const originalRandom=Math.random;
 const rng=initial=>()=>{
  initial=(Math.imul(initial,1664525)+1013904223)|0;
  return (initial>>>0)/4294967296;
 };
 const offers=rng(seed^0x3dc5);
 Math.random=rng(seed);
 const receipt=[],rounds=[],earned={player:0,enemy:0},spent={player:0,enemy:0};
 const methods=['deploy','armPotion','useBurst','end','updateAI','updateHUD'];
 const saved=Object.fromEntries(methods.map(k=>[k,g[k]]));
 try{
  disabled.clear();
  for(const type of ban)disabled.add(type);
  g.mode='cross';g.duration=duration;g.updateHUD=()=>{};g.end=()=>g.state='ended';
  g.start();
  const ai=new NightmareCommander(side,rules);
  const ordinary=new OrdinaryCommander(other,rules);
  const commanders={[side]:ai,[other]:ordinary};
  g.updateAI=()=>{for(const s of sides)commanders[s].update(g)};
  for(const name of ['deploy','armPotion','useBurst']){
   g[name]=function(s,key,...rest){
    const before=g.coins[s];
    const cd=name==='deploy'?g.cool[s][key]:g.tacticCool[s][name==='armPotion'?'potion':'burst'];
    const price=name==='deploy'?rules.units[key].cost:name==='armPotion'?g.potionCost(s):rules.burst.cost;
    const ok=saved[name].call(g,s,key,...rest);
    if(!ok)return false;
    if(cd>0||before<price||Math.abs(before-price-g.coins[s])>1e-6)throw Error('Payment / cooldown: '+name);
    if(name!=='useBurst'&&disabled.has(key))throw Error('Banned unit: '+key);
    if(name==='armPotion'&&!g.potionEnabled)throw Error('Potion disabled');
    spent[s]+=price;
    receipt.push({s,name,key,price,time:g.elapsed});
    return true;
   };
  }
  for(let tick=0;tick<=duration*60&&g.state==='playing';tick++){
   if(blessings&&g.elapsed+1e-7>=RoyalBlessing.SCHEDULE_SECONDS[rounds.length]&&g.timeLeft>1){
    let tier=RoyalBlessing.rollTier(offers);
    const pool=t=>RoyalBlessing.CARDS.filter(c=>c.tier===t&&blessing.hooks.eligible(c)&&!sides.some(s=>g.has(s,c.id)));
    if(pool(tier).length<3)tier=RoyalBlessing.TIER_ORDER.find(t=>pool(t).length>=3);
    const poolCards=pool(tier),cards=[];
    for(let n=0;n<3;n++)cards.push(poolCards.splice(Math.floor(offers()*poolCards.length),1)[0]);
    const fielded=new Set(g.units.filter(u=>u.side===other&&!u.dead).map(u=>u.type));
    const choices={[side]:ai.chooseBlessing(g,cards),[other]:cards.find(c=>fielded.has(c.unit))||cards[0]};
    for(const s of sides){
     if(!cards.includes(choices[s]))throw Error('Illegal blessing');
     g.applyBlessing(s,choices[s].id);
    }
    rounds.push({at:g.elapsed,tier,offer:cards.map(c=>c.id),nightmare:choices[side].id,ordinary:choices[other].id});
   }
   const then=g.elapsed;
   g.simulate(1/60);
   for(const s of sides){
    earned[s]+=(g.elapsed-then)*g.income(s);
    const balance=rules.coins+earned[s]+g.blessings[s].kills-spent[s];
    if(g.coins[s]<-1e-6||Math.abs(g.coins[s]-balance)>1e-6)throw Error('Extra gold '+s);
   }
  }
  if(g.state!=='ended')throw Error('No settlement');
  for(const s of sides){
   const seen=g.spawnHistory.filter(a=>a.side===s);
   if(seen.some((a,i)=>a.at<3||(i&&a.at-seen[i-1].at<2)))throw Error('Shortcut in deployment timing');
  }
  const hp=g.towers[side].hp,opponent=g.towers[other].hp;
  const history=g.spawnHistory.filter(a=>a.side===side).map(({type,lane,buffed,at})=>({type,lane,buffed,at}));
  return {seed,side,ban,duration,elapsed:g.elapsed,result:hp>opponent?'win':hp<opponent?'loss':'draw',
          hp,opponent,history,rounds,spent,earned,awards:g.crown.awards,orders:receipt.length};
 }finally{
  Math.random=originalRandom;
  Object.assign(g,saved);
  disabled.clear();
 }
};
