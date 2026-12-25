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
 const footer=button.closest('footer')
 const highlights=document.createElement('div')
 highlights.id='heartImpacts'
 highlights.setAttribute('aria-hidden','true')
 footer.append(highlights)
 function lightBorder(x,color,bounds){
   if(x<bounds.left||x>bounds.right)return
   const spot=document.createElement('div')
   spot.style.left=(x-bounds.left)+'px'
   spot.style.color=color
   highlights.append(spot)
   const flash=spot.animate([
     {opacity:.85,transform:'translateX(-50%) scaleX(.32)'},
     {opacity:.56,transform:'translateX(-50%) scaleX(.78)',offset:.22},
     {opacity:0,transform:'translateX(-50%) scaleX(1.1)'}
   ],{duration:540,easing:'ease-out',fill:'forwards'})
   flash.onfinish=flash.oncancel=()=>spot.remove()
 }
 const pieces=[
   'M0-4C-2-7-6-6-6-2.6L-2 0L-1-2Z',
   'M0-4C2-7 6-6 6-2.6L2 0L-1-2Z',
   'M-6-2.6C-6 0-2 3 0 5L1 1L-1-2L-2 0Z',
   'M6-2.6C6 0 2 3 0 5L1 1L-1-2L2 0Z'
 ]
 function shatter(drop,time,bounds){
   drop.hit=time
   const color=drop.heart.firstElementChild.getAttribute('fill')
   lightBorder(drop.x+drop.size/2,color,bounds)
   drop.heart.style.overflow='visible'
   drop.shards=pieces.map((path,i)=>{
     const el=svg('path')
     el.setAttribute('d',path)
     el.setAttribute('fill',color)
     const side=i%2?1:-1
     return {el,vx:side*random(40,135)+drop.vx*.3,vy:random(90,145)+(i<2?60:0),spin:side*random(4,13)}
   })
   drop.heart.replaceChildren(...drop.shards.map(s=>s.el))
 }
 let rain
 function shower(){
   if(motion.matches||rain)return
   rain=document.createElement('div')
   rain.id='heartRain'
   rain.setAttribute('aria-hidden','true')
   rain.style.bottom='auto'
   const count=Math.max(80,Math.min(190,Math.round(innerWidth/8)))
   const drops=[]
   for(let i=0;i<count;i++){
     const heart=svg('svg')
     heart.setAttribute('viewBox','-7 -7 14 14')
     heart.append(petal(colors))
     const size=random(12,32)
     heart.style.setProperty('--size',size+'px')
     drops.push({
       heart,size,x:(i+Math.random())/count*innerWidth,y:-size,
       vx:random(-55,55),vy:innerHeight*random(.08,.2),
       angle:random(-.6,.6),spin:random(-2,2),phase:random(0,Math.PI*2),
       drag:random(3.2,3.8)-size*.03,delay:random(0,.82)
     })
     rain.append(heart)
   }
   document.body.append(rain)
   const start=performance.now()
   let previous=start
   function frame(now){
     const time=(now-start)/1000
     const dt=Math.max(0,Math.min(.05,(now-previous)/1000))
     previous=now
     const height=innerHeight
     const bounds=footer.getBoundingClientRect()
     const edge=bounds.top
     rain.style.height=Math.max(0,Math.min(edge,height))+'px'
     const gravity=height*1.76
     let alive=false
     for(const drop of drops){
       if(drop.done)continue
       alive=true
       if(time<drop.delay)continue
       if(drop.hit===undefined){
         // Wind varies across the screen. Drag limits the falling speed.
         const wind=95*Math.sin(3*time+drop.y/240)+42*Math.cos(5*time+drop.x/180)
         const flutter=Math.sin(drop.phase+time*(4+drop.drag))
         drop.vx+=(wind+95*flutter-drop.vx)*3.2*dt
         drop.vy+=(gravity-drop.drag*drop.vy)*dt
         drop.x+=drop.vx*dt
         drop.y+=drop.vy*dt
         drop.spin+=(12*flutter+.05*drop.vx-14*drop.angle-3*drop.spin)*dt
         drop.angle+=drop.spin*dt
         if(drop.y+drop.size*.86>=edge){
           shatter(drop,time,bounds)
         }else if(drop.y>height){
           drop.done=true
           drop.heart.remove()
           continue
         }else{
           drop.heart.style.opacity=1
           drop.heart.style.transform='translate3d('+drop.x+'px,'+drop.y+'px,0) rotate('+drop.angle+'rad)'
           continue
         }
       }
       // Keep the impact on the footer border even while the page scrolls.
       const age=time-drop.hit
       const fade=Math.max(0,1-age/.42)
       drop.heart.style.transform='translate3d('+drop.x+'px,'+(edge-drop.size*.86)+'px,0)'
       for(const shard of drop.shards){
         const x=shard.vx*age
         const y=390*age*age-shard.vy*age
         shard.el.style.transform='translate('+x+'px,'+y+'px) rotate('+(drop.angle+shard.spin*age)+'rad) scale('+fade+')'
       }
       drop.heart.style.opacity=fade
       drop.done=fade===0
     }
     if(alive&&!motion.matches&&time<5)requestAnimationFrame(frame)
     else{rain.remove();rain=null}
   }
   requestAnimationFrame(frame)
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
