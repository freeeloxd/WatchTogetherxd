(()=>{
 const button=document.querySelector('#forMaria')
 const group=document.querySelector('#mariaHeart g')
 const motion=matchMedia('(prefers-reduced-motion:reduce)')
 const random=(min,max)=>min+Math.random()*(max-min)
 const pink=['#ff457e','#ff719d','#ffb3cf','#ff4462','#ffe0ec','#ff87b1']
 const aqua=['#49eddb','#76ddff','#92fcf4','#53acff','#d0f9ff','#37c7f5']
 const cool=[...aqua,'#6bfbd6','#55e1f4','#64aaff','#48d5ca','#8dceff','#b2f6ff']
 const warm=[...pink,'#ffc056','#ff985e','#bb91ff','#71eacb','#77cfff','#ff66d9']
 const root=document.documentElement
 const isGraphite=()=>root.dataset.theme==='graphite'
 let colors=isGraphite()?cool:warm
 function svg(name){return document.createElementNS('http://www.w3.org/2000/svg',name)}
 function petal(){
   const el=svg('use')
   el.setAttribute('href','#petal')
   el.dataset.tone=Math.floor(random(0,pink.length))
   el.setAttribute('fill',colors[el.dataset.tone])
   return el
 }
 // Stagger the rows so each tiny heart remains distinct inside the silhouette.
 const shape=new Path2D('M180 248 C145 218 51 149 64 87 C74 29 144 25 180 78 C216 25 286 29 296 87 C309 149 215 218 180 248Z')
 const ctx=document.createElement('canvas').getContext('2d')
 for(let row=0;row<20;row++){
   const y=43+row*11
   for(let x=63+row%2*6.5;x<=298;x+=13){
     if(!ctx.isPointInPath(shape,x,y))continue
     const el=petal()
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
 const pieces=[
   'M0-4C-2-7-6-6-6-2.6L-2 0L-1-2Z',
   'M0-4C2-7 6-6 6-2.6L2 0L-1-2Z',
   'M-6-2.6C-6 0-2 3 0 5L1 1L-1-2L-2 0Z',
   'M6-2.6C6 0 2 3 0 5L1 1L-1-2L2 0Z'
 ]
 // One cached sprite sheet for all colours. No new nodes or paths at impact.
 const cell=56
 function makeSprites(){
   const paths=[document.querySelector('#petal').getAttribute('d'),...pieces].map(d=>new Path2D(d))
   const sheet=document.createElement('canvas')
   sheet.width=cell*7
   sheet.height=cell*colors.length
   const c=sheet.getContext('2d')
   colors.forEach((color,row)=>{
     const y=(row+.5)*cell
     c.fillStyle=color
     paths.forEach((path,col)=>{
       c.setTransform(4,0,0,4,(col+.5)*cell,y)
       c.fill(path)
     })
     c.setTransform(cell,0,0,cell/2,cell*6,y)
     const glow=c.createRadialGradient(0,0,0,0,0,1)
     glow.addColorStop(0,color+'aa')
     glow.addColorStop(.4,color+'35')
     glow.addColorStop(1,color+'00')
     c.fillStyle=glow
     c.fillRect(-1,-1,2,2)
     c.scale(1,.085)
     c.fillRect(-1,-1,2,2)
   })
   return sheet
 }
 let sprites
 let rain
 new MutationObserver(()=>{
   colors=isGraphite()?cool:warm
   for(const el of group.children)el.setAttribute('fill',colors[el.dataset.tone])
   sprites=rain?makeSprites():undefined
 }).observe(root,{attributes:true,attributeFilter:['data-theme']})
 function shower(){
   if(motion.matches||rain)return
   sprites??=makeSprites()
   rain=document.createElement('canvas')
   rain.id='heartRain'
   rain.setAttribute('aria-hidden','true')
   const c=rain.getContext('2d')
   const count=Math.max(80,Math.min(190,Math.round(innerWidth/8)))
   const drops=[]
   for(let i=0;i<count;i++){
     const size=random(12,32)
     drops.push({
       row:Math.floor(random(0,colors.length))*cell,
       shards:pieces.map((_,j)=>({
         vx:(j%2?1:-1)*random(40,135),vy:random(90,145)+(j<2?60:0),
         spin:(j%2?1:-1)*random(4,13)
       })),
       size,x:(i+Math.random())/count*innerWidth,y:-size,
       vx:random(-55,55),vy:innerHeight*random(.08,.2),
       angle:random(-.6,.6),spin:random(-2,2),phase:random(0,Math.PI*2),
       drag:random(3.2,3.8)-size*.03,delay:random(0,.82)
     })
   }
   document.body.append(rain)
   let ratio
   function draw(row,col,x,y,size,angle){
     const u=Math.cos(angle)*ratio,v=Math.sin(angle)*ratio
     c.setTransform(u,v,-v,u,x*ratio,y*ratio)
     c.drawImage(sprites,col*cell,row,cell,cell,-size/2,-size/2,size,size)
   }
   const start=performance.now()
   let previous=start
   function frame(now){
     const time=(now-start)/1000
     const dt=Math.max(0,Math.min(.05,(now-previous)/1000))
     previous=now
     const height=innerHeight
     const bounds=footer.getBoundingClientRect()
     const edge=bounds.top
     const width=innerWidth
     ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(3000000/(width*height)))
     const w=Math.round(width*ratio),h=Math.round(height*ratio)
     if(rain.width!==w||rain.height!==h){rain.width=w;rain.height=h}
     c.setTransform(ratio,0,0,ratio,0,0)
     c.clearRect(0,0,width,height)
     c.save()
     c.beginPath()
     c.rect(0,0,width,Math.max(0,edge))
     c.clip()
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
           drop.hit=time
         }else if(drop.y>height){
           drop.done=true
           continue
         }else{
           c.globalAlpha=1
           draw(drop.row,0,drop.x+drop.size/2,drop.y+drop.size/2,drop.size,drop.angle)
           continue
         }
       }
       const age=time-drop.hit
       if(age>=.54){drop.done=true;continue}
       if(age>=.42)continue
       const fade=1-age/.42
       c.globalAlpha=fade
       for(let j=0;j<drop.shards.length;j++){
         const shard=drop.shards[j]
         const x=drop.x+drop.size/2+(shard.vx+drop.vx*.3)*age
         const y=edge-drop.size*.36+390*age*age-shard.vy*age
         draw(drop.row,j+1,x,y,drop.size*fade,drop.angle+shard.spin*age)
       }
     }
     c.restore()
     // Only the light crosses the border. Clip the entire pass once.
     const span=Math.max(38,Math.min(68,width*.05))
     c.save()
     c.beginPath()
     c.rect(bounds.left,edge-11,bounds.width,23)
     c.clip()
     for(const drop of drops){
       if(drop.done||drop.hit===undefined)continue
       const x=drop.x+drop.size/2
       if(x<bounds.left||x>bounds.right)continue
       const fade=1-(time-drop.hit)/.54
       const size=span*(1.1-.78*fade*fade)
       c.globalAlpha=.78*fade*fade
       c.drawImage(sprites,5*cell,drop.row,2*cell,cell,x-size/2,edge-10,size,21)
     }
     c.restore()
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
