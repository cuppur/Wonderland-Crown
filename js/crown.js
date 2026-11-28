class CrownContest {
 constructor(rules) {
  this.rules=rules;
  this.progress=0;
  this.owner=null;
  this.active=-1;
  this.remaining=0;
  this.cooldown=0;
  this.storm=0;
  this.burst=0;
  this.contested=false;
 }
 update(game,dt) {
  this.burst=Math.max(0,this.burst-dt);
  this.storm=Math.max(0,this.storm-dt);
  if(this.remaining>0){
   this.remaining=Math.max(0,this.remaining-dt);
   if(this.remaining===0){this.active=-1;this.cooldown=this.rules.cooldown}
   return;
  }
  if(this.cooldown>0){this.cooldown=Math.max(0,this.cooldown-dt);return}
  let pressure=0;
  this.contested=false;
  for(const unit of game.units){
   const sign=unit.side==='player'?1:-1;
   if(unit.dead||(unit.t-.5)*sign<=0)continue;
   this.contested=true;
   pressure+=sign*(unit.type==='ant'?this.rules.antWeight:1);
  }
  this.progress+=pressure*this.rules.rate*dt;
  if(Math.abs(this.progress)<100-1e-8)return;
  this.burst=1.4;
  this.owner=this.progress>0?'player':'enemy';
  this.progress=0;
  this.contested=false;
  this.active=Math.floor(Math.random()*this.rules.effects.length);
  game.hint((this.owner==='player'?'我方':'敌方')+'获得王冠 · '+this.rules.effects[this.active]);
  if(this.active===4){
   const target=game.towers[this.owner==='player'?'enemy':'player'];
   game.damageTower(target,target.maxHp*this.rules.lightning);
   this.storm=1.2;this.active=-1;this.cooldown=this.rules.cooldown;
  }else this.remaining=this.rules.duration;
 }
 attackRate(side){return this.active===2&&this.owner===side?this.rules.command:1}
 moveRate(side){return this.active===0&&this.owner!==side?this.rules.frost:this.attackRate(side)}
 regenRate(side){return this.active===1&&this.owner===side?this.rules.renew:1}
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
 label(){
  if(this.remaining>0)return (this.owner==='player'?'我方':'敌方')+' · '+this.rules.effects[this.active]+' '+Math.ceil(this.remaining)+'s';
  if(this.cooldown>0)return '王冠休眠 '+Math.ceil(this.cooldown)+'s';
  const blue=Math.round(this.blueShare()*100);return '蓝 '+blue+'% · 红 '+(100-blue)+'%';
 }
 draw(ctx,game){
  const field=game.field;
  const point=game.paths[1].at(.5);
  const center=CandyField.project(field,point.x,point.y);
  const size=field.rw*.73;
  const locked=this.remaining>0||this.cooldown>0;
  const blueShare=locked?(this.owner==='player'?1:0):this.blueShare();
  const seam=(blueShare*2-1)*.98;
  const pulse=(1+Math.sin(game.elapsed*4))/2;
  const intensity=this.contested||this.remaining>0||this.burst>0?1:.25;
  ctx.save();ctx.translate(center.x,center.y);
  ctx.scale(size,size*.62);
  const outline=CrownContest.outline();
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle='rgba(255,248,221,.54)';ctx.fill(outline,'evenodd');
  for(const [left,right,ink,light] of [[-1.2,seam,'#2685e8','#abf6ff'],[seam,1.2,'#e14a67','#ffe3af']]){
   if((ink==='#2685e8'&&blueShare===0)||(ink==='#e14a67'&&blueShare===1))continue;
   ctx.save();ctx.beginPath();ctx.rect(left,-1,right-left,2);ctx.clip();
   ctx.shadowColor=ink;ctx.shadowBlur=(4+pulse*7)*intensity*size/40;
   ctx.strokeStyle=ink;ctx.lineWidth=.095;ctx.stroke(outline);
   ctx.shadowBlur=0;ctx.strokeStyle=light;ctx.lineWidth=.022;ctx.stroke(outline);ctx.restore();
  }
  ctx.restore();
  if(this.contested||this.remaining>0||this.burst>0){
   ctx.save();ctx.translate(center.x,center.y);ctx.scale(size,size);
   const burst=this.burst/1.4;
   if(burst>0){
    const expansion=1+(1-burst)*1.5;
    ctx.globalAlpha=burst*.66;
    ctx.strokeStyle=this.owner==='player'?'#8cecff':'#ffad92';
    ctx.lineWidth=.028;
    ctx.beginPath();ctx.ellipse(0,.08,expansion,.36*expansion,0,0,Math.PI*2);ctx.stroke();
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
    ctx.fillStyle=start<seam?'#70dfff':'#ffa09a';ctx.beginPath();
    const radius=.018+(i%3)*.009;ctx.moveTo(x,y-radius*2.2);ctx.lineTo(x+radius,y);ctx.lineTo(x,y+radius*2.2);ctx.lineTo(x-radius,y);ctx.closePath();ctx.fill();
   }
   ctx.restore();
  }
  if(this.active===3){
   const exits=game.paths.map(path=>path.at(this.owner==='player'?.97:.03));
   for(const portal of [point,...exits]){
    const p=CandyField.project(field,portal.x,portal.y);
    ctx.save();ctx.strokeStyle='#946af9';ctx.lineWidth=size*.09;ctx.beginPath();ctx.ellipse(p.x,p.y,size*.95,size*.46,0,0,Math.PI*2);ctx.stroke();ctx.restore();
   }
  }
  if(this.storm>0){
   const w=ctx.canvas.clientWidth,h=ctx.canvas.clientHeight;
   ctx.save();ctx.globalAlpha=Math.min(1,this.storm*2);ctx.fillStyle='rgba(37,25,75,.30)';ctx.fillRect(0,0,w,h);
   ctx.strokeStyle='#d2cdfa';ctx.beginPath();for(let i=0;i<60;i++){const x=(i*137)%w,y=(i*67+game.elapsed*320)%h;ctx.moveTo(x,y);ctx.lineTo(x-3,y+10)}ctx.stroke();
   const x=game.towers[this.owner==='player'?'enemy':'player'].x;
   for(const [paint,width] of [['#9d61e6',9],['#ffe575',4]]){ctx.strokeStyle=paint;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x-size,0);ctx.lineTo(x+size*.3,h*.16);ctx.lineTo(x-size*.4,h*.18);ctx.lineTo(x,h*.43);ctx.stroke()}ctx.restore();
  }
 }
}
