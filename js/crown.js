const CROWN_ANNOUNCEMENTS=[
 ['❄','敌军移动速度降低 30%','#50cbff'],
 ['✚','己方生命回复速度 ×3','#57e798'],
 ['»','己方移动与攻击速度提高 30%','#ffc445'],
 ['✧','穿越中央传送门，直达敌方城门','#bc91ff'],
 ['ϟ','敌方城堡失去 20% 最大生命','#ffe184'],
 ['✹','三条道路同时齐射爆裂炮阵','#ff9a5c']
];
// Instant effects never occupy the sustained slot; they resolve on award.
const CROWN_INSTANT=new Set([4,5]);
const CROWN_INTRO_SECONDS=2.8;
class CrownContest {
 static reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
 constructor(rules) {
  this.rules=rules;
  this.progress=0;
  this.owner=null;
  this.awards={player:0,enemy:0};
  this.active=-1;
  this.remaining=0;
  this.awardEffects=[];
  this.cooldown=0;
  this.storm=0;
  this.volley=0;
  this.intro=0;
  this.effectIndex=-1;
  this.burst=0;
  this.contested=false;
  this.pressure=[0,0];
  this.invasion=[false,false];
  this.split=0;
 }
 update(game,dt) {
  this.intro=Math.max(0,this.intro-dt);
  this.burst=Math.max(0,this.burst-dt);
  this.storm=Math.max(0,this.storm-dt);
  this.volley=Math.max(0,this.volley-dt);
  if(this.remaining>0){
   this.remaining=Math.max(0,this.remaining-dt);
   if(this.remaining===0){this.active=-1;this.cooldown=this.rules.cooldown}
   return;
  }
  if(this.cooldown>0){this.cooldown=Math.max(0,this.cooldown-dt);return}
  const pressure=[0,0];
  for(const unit of game.units){
   const sign=unit.side==='player'?1:-1;
   if(unit.dead||(unit.t-.5)*sign<=0)continue;
   pressure[sign>0?0:1]+=unit.type==='ant'?this.rules.antWeight:1;
  }
  if(game.has?.('player','crown_thirst'))pressure[0]*=1.2;
  if(game.has?.('enemy','crown_thirst'))pressure[1]*=1.2;
  this.pressure=pressure;
  this.contested=pressure.some(Boolean);
  this.invasion=this.invasion.map((seen,i)=>seen||pressure[i]>0);
  this.progress+=(pressure[0]-pressure[1])*this.rules.rate*dt;
  // A short first claim leads into the split once both armies have contributed
  // or one army has established a quarter of the energy needed to win.
  if(this.invasion.every(Boolean)||Math.abs(this.progress)>=25||this.split>0){
   this.split=Math.min(1,this.split+dt/.45);
  }
  if(Math.abs(this.progress)<100-1e-8)return;
  this.burst=1.4;
  this.owner=this.progress>0?'player':'enemy';
  this.awards[this.owner]++;
  this.progress=0;
  this.contested=false;
  this.invasion=[false,false];
  this.pressure=[0,0];
  this.split=0;
  this.active=Math.floor(Math.random()*this.rules.effects.length);
  this.effectIndex=this.active;
  this.intro=CROWN_INTRO_SECONDS;
  this.awardEffects=[this.active];
  const dual=game.has?.(this.owner,'dual_sovereignty');
  if(dual){
   const others=this.rules.effects.map((_,i)=>i).filter(i=>i!==this.active);
   this.awardEffects.push(others[Math.floor(Math.random()*others.length)]);
  }
  if(this.awardEffects.includes(4)){
   const target=game.towers[this.owner==='player'?'enemy':'player'];
   game.damageTower(target,target.maxHp*this.rules.lightning,null,{strike:'雷霆'});
   this.storm=2.3;
  }
  if(this.awardEffects.includes(5)&&game.crownBarrage){
   game.crownBarrage(this.owner);
   this.volley=2.3;
  }
  this.active=this.awardEffects.find(i=>!CROWN_INSTANT.has(i))??-1;
  if(this.active>=0)this.remaining=this.rules.duration;
  else this.cooldown=this.rules.cooldown;
 }
 hasEffect(index){return this.active===index||(this.active>=0&&this.awardEffects.length===2&&this.awardEffects.includes(index)&&!CROWN_INSTANT.has(index))}
 attackRate(side){return this.hasEffect(2)&&this.owner===side?this.rules.command:1}
 moveRate(side){return this.hasEffect(0)&&this.owner!==side?this.rules.frost:this.attackRate(side)}
 regenRate(side){return this.hasEffect(1)&&this.owner===side?this.rules.renew:1}
 blueShare(){return Math.max(0,Math.min(1,.5+this.progress/200))}
 static outline(){
  if(this.path)return this.path;
  const p=new Path2D();
  p.moveTo(-.86,-.29);p.quadraticCurveTo(-.48,.25,-.5,-.57);p.quadraticCurveTo(-.18,.05,0,-.76);p.quadraticCurveTo(.18,.05,.5,-.57);p.quadraticCurveTo(.48,.25,.86,-.29);
  p.lineTo(.62,.48);p.quadraticCurveTo(0,.63,-.62,.48);p.closePath();
  for(const [x,y] of [[-.86,-.37],[-.5,-.65],[0,-.84],[.5,-.65],[.86,-.37],[-.41,.18],[.41,.18]]){
   const r=y>0?.063:.092;p.moveTo(x+r,y);p.arc(x,y,r,0,Math.PI*2);
  }
  p.moveTo(0,-.07);p.lineTo(.14,.14);p.lineTo(0,.35);p.lineTo(-.14,.14);p.closePath();
  p.moveTo(-.63,.39);p.quadraticCurveTo(0,.52,.63,.39);
  this.path=p;return p;
 }
 updateBanner(inBattle,nightmare=false){
  const banner=document.getElementById('crownBanner');
  const show=inBattle&&(this.intro>0||this.remaining>0);
  if(!show){
   if(!banner.hidden){
    banner.hidden=true;
    document.getElementById('crownAnnouncement').textContent='';
   }
   return;
  }
  const team=this.owner==='player'?'蓝方 · 曙光王庭':nightmare?'红方 · 噩梦王庭':'红方 · 暮影王庭';
  const stage=this.intro>0?'onset':'active';
  const indices=this.awardEffects.length?this.awardEffects:[this.effectIndex];
  const effect=indices.map(i=>this.rules.effects[i]).join(" ＋ ");
  const [icon]=CROWN_ANNOUNCEMENTS[this.effectIndex],detail=indices.map(i=>CROWN_ANNOUNCEMENTS[i][1]).join(" · ");
  if(banner.querySelector(".crown-banner-name").textContent!==effect||banner.hidden||banner.dataset.effect!==String(this.effectIndex)||banner.dataset.side!==this.owner){
   banner.dataset.effect=this.effectIndex;
   banner.dataset.side=this.owner;
   banner.querySelector('.crown-banner-badge').textContent=icon;
   banner.querySelector('.crown-banner-team').textContent=team;
   banner.querySelector('.crown-banner-name').textContent=effect;
   banner.querySelector('.crown-banner-detail').textContent=detail;
   document.getElementById('crownAnnouncement').textContent=team+'发动'+effect+'。'+detail;
  }
  banner.hidden=false;
  if(banner.dataset.stage!==stage)banner.dataset.stage=stage;
  const clock=banner.querySelector('.crown-banner-clock');
  const time=this.remaining>0?Math.ceil(this.remaining)+'s':'即发';
  if(clock.textContent!==time)clock.textContent=time;
 }
 label(testMatch=false){
  if(this.remaining>0&&this.awardEffects.length===2)return (this.owner==="player"?"蓝方":"红方")+" · "+this.awardEffects.map(i=>this.rules.effects[i]).join(" ＋ ")+" "+Math.ceil(this.remaining)+"s";
  if(this.storm>0)return this.rules.effects[4];
  if(this.volley>0)return this.rules.effects[5];
  if(this.remaining>0)return (this.owner==='player'?(testMatch?'蓝方':'我方'):(testMatch?'红方':'敌方'))+' · '+this.rules.effects[this.active]+' '+Math.ceil(this.remaining)+'s';
  if(this.cooldown>0)return '王冠休眠 '+Math.ceil(this.cooldown)+'s';
  if(!this.invasion.some(Boolean))return '王冠待争夺';
  const blue=Math.round(this.blueShare()*100);return '蓝 '+blue+'% · 红 '+(100-blue)+'%';
 }
 draw(ctx,game){
  const field=game.field;
  const point=game.paths[1].at(.5);
  const center=CandyField.project(field,point.x,point.y);
  const size=field.rw*.73;
  this.drawActivation(ctx,game,center,size);
  this.drawEffects(ctx,game,point,center,size);
  const locked=this.remaining>0||this.cooldown>0;
  const blueShare=locked?(this.owner==='player'?1:0):this.blueShare();
  const seam=(blueShare*2-1)*.98;
  const intensity=Math.min(1.7,.3+(this.pressure[0]+this.pressure[1])*.26+(this.remaining>0?.6:0));
  const pulse=(1+Math.sin(game.elapsed*(3+intensity*3)))/2;
  const blue=['#2379d8','#e7fcff','#46cfff'],red=['#d83e61','#fff1dc','#ff627f'];
  const plain=['#827669','#fff3d8','#e5cea6'];
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(size,size*.83);
  const outline=CrownContest.outline();
  const ring=CrownContest.ring??=new Path2D();
  if(!CrownContest.ringReady){ring.ellipse(0,-.19,1.34,1,0,0,Math.PI*2);CrownContest.ringReady=true;}
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle='rgba(255,248,221,.40)';ctx.fill(outline,'evenodd');
  const paint=(colors,opacity,from=-1.5,to=1.5,edgeFrom=from,edgeTo=to)=>{
   if(opacity<=0||to<=from)return;
   ctx.save();ctx.globalAlpha=opacity;
   for(const [path,left,right,width] of [[outline,from,to,.084],[ring,edgeFrom,edgeTo,.046]]){
    ctx.save();ctx.beginPath();ctx.rect(left,-1.4,right-left,2.8);ctx.clip();
    const shimmer=ctx.createLinearGradient(-1,-1,1,.75);
    const sweep=.27+pulse*.46;
    shimmer.addColorStop(0,colors[2]);
    shimmer.addColorStop(sweep,colors[1]);
    shimmer.addColorStop(1,colors[2]);
    ctx.shadowColor=colors[2];ctx.shadowBlur=(3+pulse*10)*intensity*size/40;
    ctx.strokeStyle=colors[0];ctx.lineWidth=width*1.22;ctx.stroke(path);
    ctx.shadowBlur=0;ctx.strokeStyle=shimmer;ctx.lineWidth=width*.48;ctx.stroke(path);
    if(path===ring&&intensity>.4){
     ctx.strokeStyle=colors[1];ctx.lineWidth=.035;
     ctx.setLineDash([.085,1.05]);ctx.lineDashOffset=-game.elapsed*.74;ctx.stroke(path);
    }
    ctx.restore();
   }
   ctx.restore();
  };
  if(locked)paint(this.owner==='player'?blue:red,1);
  else{
   const tint=Math.min(1,Math.abs(this.progress)/25);
   paint(plain,1-this.split);
   paint(this.progress>=0?blue:red,tint*(1-this.split));
   const rimSeam=(blueShare*2-1)*1.34;
   if(blueShare>0)paint(blue,this.split,-1.5,seam,-1.5,rimSeam);
   if(blueShare<1)paint(red,this.split,seam,1.5,rimSeam,1.5);
  }
  ctx.restore();
  if(this.contested||this.remaining>0||this.burst>0){
   ctx.save();ctx.translate(center.x,center.y);ctx.scale(size,size);
   if(intensity>.45){
    for(let i=0;i<7;i++){
     const a=i*Math.PI*2/7+game.elapsed*.78, x=Math.cos(a)*1.30, y=Math.sin(a)*.79-.16;
     const bright=.28+.58*Math.pow(Math.max(0,Math.sin(game.elapsed*4+i)),3);
     const gold=locked?this.owner==='enemy':this.split<.5?this.progress<0:x<seam?false:true;
     const sparkle=gold?'#ffaf95':'#7de8ff';
     const r=.028+bright*.032;
     ctx.globalAlpha=bright;ctx.shadowBlur=size*.12;ctx.shadowColor=sparkle;
     ctx.fillStyle='#fff9dd';ctx.beginPath();
     ctx.moveTo(x,y-r*2);ctx.quadraticCurveTo(x,y,x+r,y);ctx.quadraticCurveTo(x,y,x,y+r*2);
     ctx.quadraticCurveTo(x,y,x-r,y);ctx.quadraticCurveTo(x,y,x,y-r*2);ctx.fill();
    }
    ctx.shadowBlur=0;
   }
   const burst=this.burst/1.4;
   if(burst>0){
    const rays=ctx.createLinearGradient(0,-1.6,0,.05);
    rays.addColorStop(0,'transparent');
    rays.addColorStop(1,this.owner==='player'?'#a4efff':'#ffe3ac');
    ctx.fillStyle=rays;
    for(let ray=-2;ray<=2;ray++){
     ctx.beginPath();ctx.moveTo(ray*.19-.06,.01);ctx.lineTo(ray*.45-.10,-1.25);ctx.lineTo(ray*.45+.10,-1.25);ctx.lineTo(ray*.19+.06,.01);ctx.closePath();ctx.fill();
    }
   }
   for(let i=0;i<(burst>0?32:12);i++){
    const phase=(game.elapsed*(.42+(i%4)*.08)+i*.618)%1;
    const start=Math.sin(i*2.4)*.87;
    const x=start*(.8+phase*(.3+burst*.9)),y=-.14-phase*(.38+(i%5)*.12+burst*.8);
    ctx.globalAlpha=Math.sin(Math.PI*phase)*(.55+burst*.35);
    ctx.fillStyle=locked?(this.owner==='player'?'#70dfff':'#ffa09a'):(this.split<.5?this.progress>=0:start<seam)?'#70dfff':'#ffa09a';ctx.beginPath();
    const radius=.018+(i%3)*.009;ctx.moveTo(x,y-radius*2.2);ctx.lineTo(x+radius,y);ctx.lineTo(x,y+radius*2.2);ctx.lineTo(x-radius,y);ctx.closePath();ctx.fill();
   }
   ctx.restore();
  }
 }
 drawActivation(ctx,game,center,size){
  if(this.intro<=0||CROWN_INSTANT.has(this.effectIndex))return;
  const index=this.effectIndex, color=CROWN_ANNOUNCEMENTS[index][2];
  const elapsed=CROWN_INTRO_SECONDS-this.intro;
  const motion=!CrownContest.reduceMotion.matches;
  const fade=Math.min(1,this.intro/.9);
  const wave=motion?1-Math.exp(-elapsed*2.3):.85;
  const reach=game.field.w*(index===3?.54:.48);
  ctx.save();
  const sky=ctx.createLinearGradient(0,0,0,game.field.h*.75);
  sky.addColorStop(0,color+'72');sky.addColorStop(1,color+'00');
  ctx.fillStyle=sky;ctx.globalAlpha=fade*.64;ctx.fillRect(0,0,game.field.w,game.field.h*.75);
  ctx.translate(center.x,center.y);
  ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=size*.19;
  for(let i=0;i<3;i++){
   const radius=Math.max(size*.45,reach*wave-i*size*.43);
   ctx.globalAlpha=fade*(.63-i*.14)*(1-wave*.45);
   ctx.lineWidth=Math.max(2,size*(.105-i*.018));
   ctx.beginPath();ctx.ellipse(0,0,radius,radius*.39,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.shadowBlur=0;ctx.lineWidth=Math.max(1.7,size*.045);
  ctx.fillStyle=color;
  for(let i=0;i<(motion?48:14);i++){
   const angle=i*2.399;
   const q=motion?(elapsed*.57+i*.137)%1:.68;
   const x=Math.cos(angle)*reach*q;
   const y=Math.sin(angle)*reach*q*.46-(index===1?q*size*.6:0);
   const radius=size*(.075+i%4*.022);
   ctx.globalAlpha=Math.sin(Math.PI*q)*fade*.93;
   if(index<3)this.effectMark(ctx,x,y,radius,index);
   else{
    ctx.beginPath();ctx.moveTo(x,y-radius*1.6);ctx.lineTo(x+radius,y);
    ctx.lineTo(x,y+radius*1.6);ctx.lineTo(x-radius,y);ctx.closePath();ctx.fill();
   }
  }
  ctx.restore();
 }
 drawEffects(ctx,game,point,center,size){
  if(this.active<0)return;
  const effects=this.awardEffects.length===2?this.awardEffects:[this.active];
  for(const effect of effects)if(!CROWN_INSTANT.has(effect))this.drawEffect(ctx,game,point,center,size,effect);
 }
 drawEffect(ctx,game,point,center,size,effect){
  if(effect<0)return;
  const time=game.elapsed;
  const scale=size/60;
  const emphasis=this.intro>0?1+this.intro/CROWN_INTRO_SECONDS*.8:1;
  if(effect===3){
   const exits=game.paths.map(path=>path.at(this.owner==='player'?.97:.03));
   for(const portal of [point,...exits]){
    const p=CandyField.project(game.field,portal.x,portal.y);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale*1.45*emphasis,scale*1.45*emphasis);
    const gate=ctx.createRadialGradient(0,0,0,0,0,43);
    gate.addColorStop(0,'#391674');gate.addColorStop(.7,'#7555d8');gate.addColorStop(1,'#e8bcff');
    ctx.scale(1,.57);ctx.shadowColor='#aa65ff';ctx.shadowBlur=scale*18;ctx.fillStyle=gate;ctx.beginPath();ctx.arc(0,0,43,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;ctx.strokeStyle='#d9b4ff';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(0,0,47,0,Math.PI*2);ctx.stroke();
    ctx.rotate(time*1.7);ctx.strokeStyle='#fff0ff';ctx.lineWidth=4;
    for(let i=0;i<3;i++){ctx.rotate(Math.PI*2/3);ctx.beginPath();ctx.arc(0,0,34,.1,1.31);ctx.stroke()}
    ctx.restore();
   }
   return;
  }
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(scale,scale);
  const colors=['#278bd5','#20965a','#c57a18'];
  ctx.strokeStyle=colors[effect];ctx.fillStyle=colors[effect];
  ctx.lineWidth=3.9;
  for(let i=0;i<3;i++)this.effectMark(ctx,Math.cos(time*.75+i*2.094)*96,Math.sin(time*.75+i*2.094)*56-9,12,effect);
  ctx.restore();
  for(const unit of game.units){
   if(unit.dead||(effect===0?unit.side===this.owner:unit.side!==this.owner))continue;
   const p=CandyField.project(game.field,unit.x,unit.y);
   const r=unit.size*game.unitScale()*p.k*.66;
   ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=colors[effect];ctx.fillStyle=colors[effect];
   ctx.globalAlpha=.76;ctx.lineWidth=Math.max(1.2,r*.14);
   ctx.beginPath();ctx.ellipse(0,1,r*1.3*emphasis,r*.49*emphasis,0,0,Math.PI*2);ctx.stroke();
   const travel=(time+unit.id*.17)%1;
   const badge=Math.max(6,r*.46)*Math.sqrt(emphasis), x=r*1.42, y=-r*(1.55+travel*.36);
   ctx.globalAlpha=.93;ctx.fillStyle=['#e8f9ff','#e4ffeb','#fff1c6'][effect];
   ctx.beginPath();ctx.arc(x,y,badge*1.35,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.fillStyle=colors[effect];this.effectMark(ctx,x,y,badge*.72,effect);ctx.restore();
  }
 }
 effectMark(ctx,x,y,r,effect=this.active){
  if(effect===1){ctx.fillRect(x-r,y-r*.23,r*2,r*.46);ctx.fillRect(x-r*.23,y-r,r*.46,r*2);return}
  ctx.beginPath();
  if(effect===0){
   for(let i=0;i<3;i++){const a=i*Math.PI/3,dx=Math.cos(a)*r,dy=Math.sin(a)*r;ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy)}
  }else{
   for(let i=0;i<2;i++){const top=y+i*r*.67;ctx.moveTo(x-r,top+r*.55);ctx.lineTo(x,top-r*.18);ctx.lineTo(x+r,top+r*.55)}
  }
  ctx.stroke();
 }
 drawStorm(ctx,game,w,h){
  if(this.storm<=0)return;
  const fade=Math.min(1,this.storm/.85);
  const motion=!CrownContest.reduceMotion.matches;
  const time=motion?game.elapsed:0;
  const tower=game.towers[this.owner==='player'?'enemy':'player'];
  const target=CandyField.project(game.field,tower.x,tower.y);
  const size=game.field.rw*.73, hitY=target.y-size*.55;
  ctx.save();ctx.globalAlpha=fade;
  const skies=ctx.createLinearGradient(0,0,0,h);
  skies.addColorStop(0,'rgba(30,16,71,.76)');skies.addColorStop(.72,'rgba(38,24,87,.45)');skies.addColorStop(1,'rgba(66,34,98,.35)');
  ctx.fillStyle=skies;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#bbd9ffb8';ctx.lineWidth=Math.max(1,w/1250);ctx.beginPath();
  for(let i=0;i<(motion?110:44);i++){
   const x=(i*137)%w,y=(i*67+time*450)%h;
   ctx.moveTo(x,y);ctx.lineTo(x-size*.15,y+size*.32);
  }
  ctx.stroke();
  const dir=this.owner==='player'?1:-1;
  const bolt=new Path2D();
  bolt.moveTo(target.x-size*2.3*dir,0);
  bolt.lineTo(target.x-size*.34*dir,hitY*.30);
  bolt.lineTo(target.x-size*.96*dir,hitY*.39);
  bolt.lineTo(target.x+size*.55*dir,hitY*.61);
  bolt.lineTo(target.x-size*.23*dir,hitY*.7);
  bolt.lineTo(target.x,hitY);
  const branch=new Path2D();
  for(const offset of [-1,1]){
   branch.moveTo(target.x-size*.96*dir,hitY*.39);
   branch.lineTo(target.x+size*offset*1.7,hitY*.53);
   branch.lineTo(target.x+size*offset*1.35,hitY*.61);
   branch.lineTo(target.x+size*offset*2.4,hitY*.80);
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.shadowColor='#bb6aff';ctx.shadowBlur=size*.54;
  ctx.strokeStyle='#bb74ff';ctx.lineWidth=size*.25;ctx.stroke(bolt);
  ctx.lineWidth=size*.073;ctx.stroke(branch);
  ctx.shadowBlur=0;ctx.strokeStyle='#fff4a3';ctx.lineWidth=size*.088;ctx.stroke(bolt);
  ctx.strokeStyle='#fffbe0';ctx.lineWidth=size*.035;ctx.stroke(bolt);
  const impact=ctx.createRadialGradient(target.x,hitY,0,target.x,hitY,size*1.75);
  impact.addColorStop(0,'#fff6afcf');impact.addColorStop(.39,'#eed08b63');impact.addColorStop(1,'#e589ff00');
  ctx.fillStyle=impact;ctx.fillRect(target.x-size*1.75,hitY-size*1.75,size*3.5,size*3.5);
  ctx.restore();
 }
}
