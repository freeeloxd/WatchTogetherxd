(()=>{
 const button=document.querySelector('#forMaria')
 const group=document.querySelector('#mariaHeart g')
 const motion=matchMedia('(prefers-reduced-motion:reduce)')
 const random=(min,max)=>min+Math.random()*(max-min)
 const pink=['#ff457e','#ff719d','#ffb3cf','#ff4462','#ffe0ec','#ff87b1']
 const colors=[...pink,'#ffc056','#ff985e','#bb91ff','#71eacb','#77cfff','#ff66d9']
 function svg(name){return document.createElementNS('http://www.w3.org/2000/svg',name)}
 function petal(palette){
   const el=svg('use')
   el.setAttribute('href','#petal')
   el.setAttribute('fill',palette[Math.floor(random(0,palette.length))])
   return el
 }
 // Stagger the rows so each tiny heart remains distinct inside the silhouette.
 const shape=new Path2D('M180 248 C145 218 51 149 64 87 C74 29 144 25 180 78 C216 25 286 29 296 87 C309 149 215 218 180 248Z')
 const ctx=document.createElement('canvas').getContext('2d')
 for(let row=0;row<20;row++){
   const y=43+row*11
   for(let x=63+row%2*6.5;x<=298;x+=13){
     if(!ctx.isPointInPath(shape,x,y))continue
     const el=petal(pink)
     const angle=Math.atan2(y-144,x-180)+random(-.65,.65)
     const d=random(55,140)
     el.style.setProperty('--home','translate('+x+'px,'+y+'px) rotate('+random(-14,14)+'deg) scale('+random(.68,1.04)+')')
     el.style.setProperty('--away','translate('+(x+Math.cos(angle)*d)+'px,'+(y+Math.sin(angle)*d+32)+'px) rotate('+random(-240,240)+'deg) scale(.25)')
     el.style.setProperty('--time',random(600,930)+'ms')
     el.style.setProperty('--delay',random(0,220)+'ms')
     group.append(el)
   }
 }
 let rain
 function shower(){
   if(motion.matches||rain)return
   rain=document.createElement('div')
   rain.id='heartRain'
   rain.setAttribute('aria-hidden','true')
   const count=Math.max(80,Math.min(190,Math.round(innerWidth/8)))
   for(let i=0;i<count;i++){
     const heart=svg('svg')
     heart.setAttribute('viewBox','-7 -7 14 14')
     heart.append(petal(colors))
     heart.style.cssText='--x:'+((i+Math.random())/count*100)+'%;--size:'+random(12,32)+'px;--wind:'+random(-65,65)+'px;--speed:'+random(900,1580)+'ms;--wait:'+random(0,830)+'ms'
     rain.append(heart)
   }
   document.body.append(rain)
   setTimeout(()=>{rain.remove();rain=null},2500)
 }
 function show(on){
   if(on===button.matches('[aria-pressed=true]'))return
   button.setAttribute('aria-pressed',String(on))
   if(on)shower()
 }
 button.onpointerenter=e=>{if(e.pointerType==='mouse')show(true)}
 button.onpointerleave=e=>{if(e.pointerType==='mouse')show(false)}
 button.onclick=e=>{
   if(e.detail===0||e.pointerType!=='mouse')show(button.getAttribute('aria-pressed')!=='true')
 }
 button.onblur=()=>show(false)
 document.addEventListener('pointerdown',e=>{if(!button.contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)})
})()
