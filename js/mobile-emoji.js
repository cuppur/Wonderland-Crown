/* Fixed artwork from the phone's Noto Color Emoji 2.051; see assets/emoji/README.md. */
(() => {
 'use strict';
 const SYMBOLS='🐍🦁🐘🐉🧪👑💢🔥⚔💥🌸🌼🍒🟡🏠📊🔇🔊⏸▶🦌🦍🐜🦊';
 const positions=new Map([...SYMBOLS].map((icon,i)=>[icon,{x:i%5,y:Math.floor(i/5)}]));
 const atlas=new Image();
 const ready=new Promise((resolve,reject)=>{atlas.onload=()=>resolve();atlas.onerror=()=>reject(new Error('手机 Emoji 图集加载失败'));});
 atlas.src=new URL('../assets/emoji/mobile-emoji-atlas.png?v=20261128-phone2',document.currentScript.src).href;
 ready.catch(error=>console.error(error.message));
 function span(icon){
  const position=positions.get(icon.replace(/\uFE0F/g,''));if(!position)return document.createTextNode(icon);
  const el=document.createElement('span');el.className='emoji-icon';el.textContent=icon;
  el.style.setProperty('--emoji-x',position.x);el.style.setProperty('--emoji-y',position.y);return el;
 }
 function set(el,icon){el.replaceChildren(span(icon));}
 function decorate(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest('script,style,.emoji-icon'))nodes.push(walker.currentNode);
  const pattern=new RegExp('['+SYMBOLS+']\\uFE0F?','gu');
  for(const node of nodes){
   const text=node.textContent,matches=[...text.matchAll(pattern)];if(!matches.length)continue;
   const fragment=document.createDocumentFragment();let cursor=0;
   for(const match of matches){fragment.append(text.slice(cursor,match.index),span(match[0]));cursor=match.index+match[0].length;}
   fragment.append(text.slice(cursor));node.replaceWith(fragment);
  }
 }
 function draw(ctx,icon,x,y,size=Number.parseFloat(ctx.font)){
  const p=positions.get(icon.replace(/\uFE0F/g,''));
  if(!p||!atlas.complete||!atlas.naturalWidth)return;
  // Atlas cells were rendered at 192px with centered/middle text, matching battle drawing.
  const edge=size*256/192;ctx.drawImage(atlas,p.x*256,p.y*256,256,256,x-edge/2,y-edge/2,edge,edge);
 }
 window.MobileEmoji={draw,set,decorate,ready,isReady:()=>atlas.complete&&atlas.naturalWidth>0};
 decorate(document.body);
})();
