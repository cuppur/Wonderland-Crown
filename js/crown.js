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
  this.pressure=[0,0];
  this.invasion=[false,false];
  this.split=0;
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
  const pressure=[0,0];
  for(const unit of game.units){
   const sign=unit.side==='player'?1:-1;
   if(unit.dead||(unit.t-.5)*sign<=0)continue;
   pressure[sign>0?0:1]+=unit.type==='ant'?this.rules.antWeight:1;
  }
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
  this.progress=0;
  this.contested=false;
  this.invasion=[false,false];
  this.pressure=[0,0];
  this.split=0;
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
  if(this.storm>0)return this.rules.effects[4];
  if(this.remaining>0)return (this.owner==='player'?'我方':'敌方')+' · '+this.rules.effects[this.active]+' '+Math.ceil(this.remaining)+'s';
  if(this.cooldown>0)return '王冠休眠 '+Math.ceil(this.cooldown)+'s';
  if(!this.invasion.some(Boolean))return '王冠待争夺';
  const blue=Math.round(this.blueShare()*100);return '蓝 '+blue+'% · 红 '+(100-blue)+'%';
 }
 draw(ctx,game){
  const field=game.field;
  const point=game.paths[1].at(.5);
  const center=CandyField.project(field,point.x,point.y);
  const size=field.rw*.73;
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
 drawEffects(ctx,game,point,center,size){
  if(this.active<0)return;
  const time=game.elapsed;
  const scale=size/60;
  if(this.active===3){
   const exits=game.paths.map(path=>path.at(this.owner==='player'?.97:.03));
   for(const portal of [point,...exits]){
    const p=CandyField.project(game.field,portal.x,portal.y);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale);
    const gate=ctx.createRadialGradient(0,0,0,0,0,43);
    gate.addColorStop(0,'#391674');gate.addColorStop(.7,'#7555d8');gate.addColorStop(1,'#e8bcff');
    ctx.scale(1,.52);ctx.fillStyle=gate;ctx.beginPath();ctx.arc(0,0,43,0,Math.PI*2);ctx.fill();
    ctx.rotate(time*1.7);ctx.strokeStyle='#f2d4ff';ctx.lineWidth=3;
    for(let i=0;i<3;i++){ctx.rotate(Math.PI*2/3);ctx.beginPath();ctx.arc(0,0,34,.1,1.31);ctx.stroke()}
    ctx.restore();
   }
   return;
  }
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(scale,scale);
  const colors=['#278bd5','#20965a','#c57a18'];
  ctx.strokeStyle=colors[this.active];ctx.fillStyle=colors[this.active];
  ctx.lineWidth=3.9;
  for(let i=0;i<3;i++)this.effectMark(ctx,Math.cos(time*.75+i*2.094)*96,Math.sin(time*.75+i*2.094)*56-9,12);
  ctx.restore();
  for(const unit of game.units){
   if(unit.dead||(this.active===0?unit.side===this.owner:unit.side!==this.owner))continue;
   const p=CandyField.project(game.field,unit.x,unit.y);
   const r=unit.size*game.unitScale()*p.k*.52;
   ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=colors[this.active];ctx.fillStyle=colors[this.active];
   ctx.globalAlpha=.76;ctx.lineWidth=Math.max(1.2,r*.14);
   ctx.beginPath();ctx.ellipse(0,1,r*1.3,r*.49,0,0,Math.PI*2);ctx.stroke();
   const travel=(time+unit.id*.17)%1;
   const badge=Math.max(4.5,r*.42), x=r*1.42, y=-r*(1.55+travel*.36);
   ctx.globalAlpha=.93;ctx.fillStyle=['#e8f9ff','#e4ffeb','#fff1c6'][this.active];
   ctx.beginPath();ctx.arc(x,y,badge*1.35,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.fillStyle=colors[this.active];this.effectMark(ctx,x,y,badge*.72);ctx.restore();
  }
 }
 effectMark(ctx,x,y,r){
  if(this.active===1){ctx.fillRect(x-r,y-r*.23,r*2,r*.46);ctx.fillRect(x-r*.23,y-r,r*.46,r*2);return}
  ctx.beginPath();
  if(this.active===0){
   for(let i=0;i<3;i++){const a=i*Math.PI/3,dx=Math.cos(a)*r,dy=Math.sin(a)*r;ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy)}
  }else{
   for(let i=0;i<2;i++){const top=y+i*r*.67;ctx.moveTo(x-r,top+r*.55);ctx.lineTo(x,top-r*.18);ctx.lineTo(x+r,top+r*.55)}
  }
  ctx.stroke();
 }
 drawStorm(ctx,game,w,h){
  if(this.storm>0){
   const size=game.field.rw*.73;
   ctx.save();ctx.globalAlpha=Math.min(1,this.storm*2);ctx.fillStyle='rgba(37,25,75,.30)';ctx.fillRect(0,0,w,h);
   ctx.strokeStyle='#d2cdfa';ctx.beginPath();for(let i=0;i<60;i++){const x=(i*137)%w,y=(i*67+game.elapsed*320)%h;ctx.moveTo(x,y);ctx.lineTo(x-3,y+10)}ctx.stroke();
   const tower=game.towers[this.owner==='player'?'enemy':'player'];
   const target=CandyField.project(game.field,tower.x,tower.y);
   const x=target.x;
   for(const [paint,width] of [['#9d61e6',9],['#ffe575',4]]){ctx.strokeStyle=paint;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x-size,0);ctx.lineTo(x+size*.3,h*.16);ctx.lineTo(x-size*.4,h*.18);ctx.lineTo(x,target.y-size*.55);ctx.stroke()}ctx.restore();
  }
 }
}
