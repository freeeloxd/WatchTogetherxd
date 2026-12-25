(()=>{
 const root=document.querySelector('#dedication')
 const button=root.querySelector('button')
 const letter=root.querySelector('#letter')
 const dust=letter.querySelector('.stardust')
 for(let i=0;i<20;i++){
   const star=document.createElement('i')
   const side=i%2?1:-1
   const x=side*(90+(i*17)%47)
   star.textContent=i%3?'✦':'♥'
   star.style.cssText='--x:'+x+'px;--end:'+side*(43+(i*29)%90)+'px;--size:'+(10+i%5*2)+'px;--tint:'+(i%3?'#ffe9b1':'#ff9fc6')+';--turn:'+side*32+'deg;--delay:'+(0.78+i*.105)+'s'
   dust.append(star)
 }
 let timer,pinned=false
 function show(open){
   clearTimeout(timer)
   letter.hidden=!open
   button.setAttribute('aria-expanded',String(open))
   if(!open)pinned=false
 }
 button.addEventListener('pointerenter',e=>{
   if(e.pointerType==='mouse')show(true)
 })
 root.addEventListener('pointerleave',()=>{
   if(!pinned)timer=setTimeout(()=>show(false),500)
 })
 button.onclick=()=>{pinned=!pinned;show(pinned)}
 document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)})
 button.onblur=()=>show(false)
})()
