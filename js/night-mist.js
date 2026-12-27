/* Night mist is drawn in local sprite coordinates. It has no simulation state
   and never samples the battle RNG. One soft stamp is shared by all units. */
const NightMist=(()=>{
 let stamp;
 const tau=Math.PI*2;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function puff(ctx,x,y,r,alpha){
  if(!stamp){
   stamp=document.createElement('canvas');stamp.width=stamp.height=96;
   const g=stamp.getContext('2d'),ink=g.createRadialGradient(48,48,0,48,48,48);
   ink.addColorStop(0,'#0c0615');ink.addColorStop(.36,'#140c22ee');
   ink.addColorStop(.7,'#24143677');ink.addColorStop(1,'#30154700');
   g.fillStyle=ink;g.fillRect(0,0,96,96);
  }
  ctx.globalAlpha=alpha;ctx.drawImage(stamp,x-r,y-r,2*r,2*r);
 }
 function draw(ctx,u,hop,elapsed,front){
  const time=reduced.matches?0:elapsed,phase=time*2.7+u.id*2.4;
  const small=u.size<18;
  ctx.save();ctx.scale(u.size,u.size);ctx.translate(0,-.91-hop/u.size);
  if(!front){
   puff(ctx,0,0,1.58,small?.62:.76);
   // Smoke curls rise and spread toward the trailing edge of the unit.
   const count=small?4:9;
   for(let i=0;i<count;i++){
    const t=(time*.78+i*.618+u.id*.17)%1;
    const side=i%2?1:-1;
    const x=side*(.78+.25*Math.sin(phase+i*1.3))+.44*t*t;
    puff(ctx,x,.86-2.34*t,.52+t*.34,.77*Math.sin(Math.PI*(t*.88+.12)));
   }
  }
  // Use depth to send each part of the same spiral behind or in front.
  const n=small?9:17;
  for(let i=0;i<n;i++){
   const a=phase+i*tau/n,z=Math.sin(a);
   if((z>0)!==front)continue;
   const x=Math.cos(a)*1.06,y=.36+z*.45+.23*Math.cos(a+phase*.47);
   const swell=.5+.5*Math.sin(i*2.1+phase*.73);
   puff(ctx,x,y,.27+.24*swell,front?.35+.25*swell:.81);
  }
  if(front&&!small){
   // A tapered wisp travels around the feet, always below the face.
   const tilt=Math.sin(phase*.71)*.28,sway=Math.cos(phase)*.12;
   ctx.globalAlpha=.76;ctx.fillStyle='#261638';
   ctx.beginPath();ctx.moveTo(-1.22,.2-tilt);
   ctx.bezierCurveTo(-1.15,1.16-tilt,1.14,.87+tilt,1.25,.13+tilt);
   ctx.bezierCurveTo(1.16,.85+tilt,.52,1.04+sway,-.35,.9+sway);
   ctx.quadraticCurveTo(-1.38,.77-tilt,-1.22,.2-tilt);ctx.fill();
   ctx.strokeStyle='#ba81e0';ctx.lineWidth=.036;ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(-1.13,.57-tilt);
   ctx.quadraticCurveTo(-.92,.9-tilt,sway-.13,.92+sway);ctx.stroke();
   for(let i=0;i<3;i++){
    const t=(time*.82+i/3+u.id*.29)%1;
    const x=(i===1?-1:1)*(1.08+.15*Math.cos(phase+i)),y=.72-1.72*t;
    ctx.fillStyle='#dbacff';ctx.globalAlpha=Math.sin(Math.PI*t);
    ctx.beginPath();ctx.moveTo(x,y-.115);ctx.lineTo(x+.06,y);
    ctx.lineTo(x,y+.115);ctx.lineTo(x-.06,y);ctx.fill();
   }
  }
  ctx.restore();
 }
 return {draw};
})();
