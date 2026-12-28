function setupShelf(uid,refresh){
 const incoming=location.hash.match(/^#(?:list|ratings)=([a-f0-9]{32})$/)?.[1]
 const previous=localStorage.pairKey
 const key=incoming||previous||uid()
 if(incoming&&previous&&previous!==incoming&&['pair:','ratings:'].some(prefix=>JSON.parse(localStorage.getItem(prefix+previous)||'[]').some(m=>!m.deleted))){
   localStorage.previousShelf=previous
 }
 localStorage.pairKey=key
 if(incoming)history.replaceState(null,'',location.hash.startsWith('#ratings=')?'/#ratings':'/#saved')
 const storage='pair:'+key
 let common=!!incoming||localStorage.shelfMode==='pair'
 const records=new Map()
 let busy=false,pending=false,started=false
 const hint='Все, у кого есть ссылка на список, могут менять закладки и оценки.'
 function merge(items){
   let changed=false
   for(const m of items){
     const old=records.get(m.id)
     if(!old||old.at<m.at||(old.at===m.at&&m.deleted&&!old.deleted)){
       records.set(m.id,m);changed=true
     }
   }
   return changed
 }
 merge(JSON.parse(localStorage.getItem(storage)||'[]'))
 function persist(){
   localStorage.setItem(storage,JSON.stringify([...records.values()]))
   refresh()
 }
 async function sync(){
   if(busy){pending=true;return}
   busy=true
   try{
     const response=await fetch('/bookmarks',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({key,items:[...records.values()]})})
     if(!response.ok)throw Error()
     if(merge(await response.json()))persist()
     listInfo.textContent=hint
   }catch{listInfo.textContent='Список сохранён в браузере. Повторяем подключение…'}
   finally{busy=false;if(pending){pending=false;sync()}}
 }
 function activate(){
   if(started)return
   started=true
   sync()
   setInterval(()=>{if(!document.hidden&&(!shelf.hidden&&common||pairSave.closest('dialog').open))sync()},4000)
   window.addEventListener('focus',sync)
 }
 function mode(value){
   common=value
   localStorage.shelfMode=value?'pair':'personal'
   personal.setAttribute('aria-pressed',String(!value))
   shared.setAttribute('aria-pressed',String(value))
   shareList.hidden=listInfo.hidden=!value
   if(value)activate()
 }
 if(localStorage.previousShelf&&localStorage.previousShelf!==key){
   const back=document.createElement('button')
   back.textContent='Предыдущий список'
   back.onclick=()=>{location.hash='list='+localStorage.previousShelf;location.reload()}
   shelf.append(back)
 }
 mode(common)
 personal.onclick=()=>{mode(false);refresh()}
 shared.onclick=()=>{mode(true);sync();refresh()}
 shareList.onclick=async()=>{
   const link=location.origin+'/#list='+key
   try{await navigator.clipboard.writeText(link);shareList.textContent='Ссылка скопирована'
     setTimeout(()=>shareList.textContent='Скопировать ссылку на список',2200)
   }catch{prompt('Ссылка на общие закладки',link)}
 }
 window.addEventListener('storage',e=>{if(e.key===storage&&e.newValue&&merge(JSON.parse(e.newValue)))refresh()})
 const has=m=>records.has(m.id)&&!records.get(m.id).deleted
 return {key,has,shared:()=>common,activate,
   movies:()=>[...records.values()].filter(x=>!x.deleted).sort((a,b)=>b.at-a.at),
   toggle(m){
     const at=Math.max(Date.now(),(records.get(m.id)?.at||0)+1)
     records.set(m.id,has(m)?{id:m.id,deleted:true,at}:{...m,at})
     mode(true);persist();sync()
   }}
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
