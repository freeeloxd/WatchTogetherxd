// Keep a local replica so either device can restore state after a server restart.
function siteCollection(path,onChange,onStatus){
 const storage='site:'+path
 const records=new Map()
 const read=k=>JSON.parse(localStorage.getItem(k)||'[]')
 let busy=false,pending=false
 function merge(items){
   let changed=false
   for(const item of items){
     const key=item.id+':'+item.slot,old=records.get(key)
     if(!old||item.at>old.at||(item.at===old.at&&item.deleted&&!old.deleted)){
       records.set(key,item)
       changed=true
     }
   }
   return changed
 }
 function persist(){
   localStorage.setItem(storage,JSON.stringify([...records.values()]))
 }
 merge(read(storage))
 if(!localStorage.getItem(storage)&&localStorage.pairKey){
   const ratings=path==='ratings'
   const legacy=read((ratings?'ratings:':'pair:')+localStorage.pairKey)
   // The old shared shelf had no owner. Give both viewers their own copy.
   merge(ratings?legacy:legacy.filter(m=>!m.deleted).flatMap(m=>[0,1].map(slot=>({...m,slot}))))
   persist()
 }
 async function sync(){
   if(busy){pending=true;return}
   busy=true
   try{
     const response=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({scope:'site',items:[...records.values()]}),signal:AbortSignal.timeout(20000)})
     if(!response.ok)throw Error()
     if(merge(await response.json())){persist();onChange()}
     onStatus(true)
   }catch{onStatus(false)}
   finally{busy=false;if(pending){pending=false;sync()}}
 }
 function change(items){
   merge(items)
   persist()
   onChange()
   sync()
 }
 window.addEventListener('storage',e=>{
   if(e.key===storage&&e.newValue&&merge(JSON.parse(e.newValue))){persist();onChange()}
 })
 window.addEventListener('online',sync)
 window.addEventListener('focus',sync)
 setInterval(()=>{if(!document.hidden&&(!journal.hidden||!shelf.hidden||save.closest('dialog').open))sync()},5000)
 queueMicrotask(sync)
 return {records,change,sync}
}

function setupShelf(refresh){
 let filter=-1
 const {records,change,sync}=siteCollection('bookmarks',refresh,online=>{
   listInfo.textContent=online?'Закладки видны всем посетителям сайта.':'Закладки на устройстве. Повторяем подключение…'
   bookmarkStatus.textContent=online?'':'Закладки сохранены в браузере'
 })
 const has=(m,slot)=>!!records.get(m.id+':'+slot)&&!records.get(m.id+':'+slot).deleted
 const owners=m=>['Александр','Мария'].filter((_,slot)=>has(m,slot)).join(' и ')
 const tabs=shelf.querySelectorAll('[data-owner]')
 for(const tab of tabs)tab.onclick=()=>{
   filter=Number(tab.dataset.owner)
   for(const button of tabs)button.setAttribute('aria-pressed',button===tab)
   refresh()
 }
 const old=JSON.parse(localStorage.favorites||'[]')
 if(old.length&&!localStorage.favoritesImported){
   importFavorites.hidden=false
   importFavorites.querySelectorAll('button').forEach((button,slot)=>{
     button.onclick=()=>{
       change(old.map(({id,n,p,y,c,r})=>({id,n,p,y,c,r,slot,at:1})))
       localStorage.favoritesImported='yes'
       importFavorites.hidden=true
     }
   })
 }
 function movies(){
   const films=new Map()
   for(const item of [...records.values()].sort((a,b)=>b.at-a.at)){
     if(!item.deleted&&(filter===-1||item.slot===filter)&&!films.has(item.id))films.set(item.id,item)
   }
   return [...films.values()]
 }
 function toggle({id,n,p,y,c,r},slot){
   const prev=records.get(id+':'+slot)
   const at=Math.max(Date.now(),(prev?.at||0)+1)
   change([prev&&!prev.deleted?{id,slot,at,deleted:true}:{id,n,p,y,c,r,slot,at}])
 }
 return {has,owners,movies,toggle,sync}
}

function setupConversation(user,post){
 const writers=new Map()
 let reply,last=0,stopTimer
 function typing(active){
   clearTimeout(stopTimer)
   if(active)stopTimer=setTimeout(()=>typing(false),2200)
   if(active?Date.now()-last<1000:!last)return
   last=active?Date.now():0
   post({typing:active})
 }
 message.oninput=()=>typing(!!message.value.trim())
 message.onblur=()=>typing(false)
 function menu(open){
   emojiMenu.hidden=!open
   smiley.setAttribute('aria-expanded',String(open))
 }
 for(const emoji of '❤️ 😂 🥹 😍 😘 🥰 😊 😅 🤣 😭 😳 😱 🤔 🫣 🙈 😴 👍 👎 🫶 👀 🔥 🍿 🎬 💩'.split(' ')){
   const button=document.createElement('button')
   button.type='button';button.textContent=emoji
   button.onclick=()=>{
     if(message.value.length-message.selectionEnd+message.selectionStart+emoji.length<=500)
       message.setRangeText(emoji,message.selectionStart,message.selectionEnd,'end')
     menu(false);message.focus();message.oninput()
   }
   emojiMenu.append(button)
 }
 smiley.onclick=()=>menu(emojiMenu.hidden)
 document.addEventListener('click',e=>{if(!emojiMenu.contains(e.target)&&e.target!==smiley)menu(false)})
 const nameOf=m=>m.user===user?'Вы':m.n||'Собеседник'
 function choose(item){
   reply=item
   replyLine.hidden=!item
   replyLine.firstElementChild.textContent=item?nameOf(item)+' · '+item.msg:''
   message.focus()
 }
 replyLine.lastElementChild.onclick=()=>choose(null)
 chat.onkeydown=e=>{if(e.key==='Escape'){if(!emojiMenu.hidden)menu(false);else choose(null)}}
 chat.onsubmit=async e=>{
   e.preventDefault()
   const msg=message.value.trim()
   if(!msg)return
   typing(false);menu(false)
   const replyId=reply?.id
   message.value='';choose(null)
   if(!await post({msg,replyId})){
     if(!message.value)message.value=msg
     typingHint.textContent='Не удалось отправить сообщение'
   }
 }
 function update(){
   typingHint.textContent=[...writers.values()].map(w=>w.n).join(', ')+(writers.size>1?' печатают…':writers.size?' печатает…':'')
 }
 function clear(id){clearTimeout(writers.get(id)?.timer);writers.delete(id);update()}
 return {
   receive(d){
     if(d.session)for(const id of writers.keys())clear(id)
     if(d.user!==user&&typeof d.typing==='boolean'){
       clear(d.user)
       if(d.typing)writers.set(d.user,{n:d.n||'Собеседник',timer:setTimeout(()=>clear(d.user),3500)})
       update()
     }
     for(const m of d.chat||[])clear(m.user)
   },
   decorate(bubble,item,author){
     const answer=document.createElement('button')
     answer.type='button';answer.textContent='↩';answer.title='Ответить'
     answer.setAttribute('aria-label','Ответить')
     answer.onclick=()=>choose(item)
     bubble.append(answer,author)
     if(item.reply){
       const quote=document.createElement('q')
       quote.textContent=nameOf(item.reply)+' · '+item.reply.msg
       bubble.append(quote)
     }
     bubble.append(item.msg)
     while(messages.childElementCount>=60)messages.firstElementChild.remove()
   }
 }
}

function glow(movie,target){
 if(target.dataset.poster===movie.p)return
 target.dataset.poster=movie.p
 target.style.removeProperty('--poster')
 const image=new Image()
 image.crossOrigin='anonymous'
 image.onload=()=>{
   if(target.dataset.poster!==movie.p)return
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=12
   const ctx=canvas.getContext('2d')
   ctx.drawImage(image,0,0,12,12)
   const pixels=ctx.getImageData(0,0,12,12).data
   const rgb=[0,0,0]
   for(let i=0;i<pixels.length;i+=4){
     const color=pixels.slice(i,i+3)
     const weight=1+Math.max(...color)-Math.min(...color)
     color.forEach((v,j)=>rgb[j]+=v*weight)
   }
   target.style.setProperty('--poster',rgb.map(v=>Math.round(v*240/Math.max(1,...rgb))).join(' '))
 }
 image.src=movie.p
}
