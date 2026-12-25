const faces=['🐱','🦊','🐼','🐰','🐻','🐸','🐯','🐨','🐧','🐶','🦁','🐹']
const names=['Котик','Лисёнок','Панда','Зайка','Мишка','Лягушонок','Тигр','Коала','Пингвин','Щенок','Лев','Хомяк']
let face=Math.floor(Math.random()*faces.length)
let me=JSON.parse(localStorage.viewer||'null')||{n:names[face],a:face}
function avatar(node,i){
 node.textContent=faces[i]||faces[0]
 node.style.background='hsl('+(255+i*67)%360+' 81% 82%)'
}
function refreshProfile(){
 avatar(profileBtn,me.a)
 profileBtn.title=me.n+' · Изменить профиль'
 localStorage.viewer=JSON.stringify(me)
}
refreshProfile()
function pick(i){
 face=i
 Array.from(avatars.children).forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)))
}
faces.forEach((f,i)=>{
 const b=document.createElement('button')
 b.type='button';b.title=names[i];avatar(b,i);b.onclick=()=>pick(i);avatars.append(b)
})
profileBtn.onclick=()=>{nickname.value=me.n;pick(me.a);profileBox.showModal()}
profileForm.onsubmit=e=>{
 e.preventDefault()
 me={n:nickname.value.trim()||names[face],a:face}
 refreshProfile();profileBox.close();window.dispatchEvent(new Event('viewerchange'))
}
function setupAudience(user,post,read){
 const display=pos=>Number.isFinite(pos)?new Date((pos%86400)*1000).toISOString().slice(pos>=3600?11:14,19):'—:—'
 function local(){
   const card=people.querySelector('[data-self]')
   if(!card)return
   const info=read()
   card.querySelector('strong').textContent=display(info.pos)
   card.querySelector('small').textContent=info.mode||'Ожидает'
 }
 window.addEventListener('playerposition',e=>{
   local()
   if(e.detail)report()
 })
 function report(){
   const info=read()
   post({viewer:{...me,...info,mode:info.mode||'Ожидает'}})
 }
 window.addEventListener('viewerchange',report)
 setInterval(report,1000)
 function draw(list){
   const fragment=document.createDocumentFragment()
   list.sort((a,b)=>Number(b.user===user)-Number(a.user===user))
   for(const person of list){
     const card=document.createElement('div'),photo=document.createElement('span'),label=document.createElement('div'),name=document.createElement('b'),mode=document.createElement('small'),clock=document.createElement('strong')
     if(person.user===user)card.dataset.self='true'
     avatar(photo,person.a)
     name.textContent=person.n+(person.user===user?' · вы':'')
     mode.textContent=person.stale?'Нет связи':person.mode
     clock.textContent=display(person.stale?null:person.pos)
     label.append(name,mode);card.append(photo,label,clock);fragment.append(card)
   }
   if(list.length===1){
     const empty=document.createElement('div')
     empty.className='waiting';empty.textContent='♡   Ждём второго зрителя'
     fragment.append(empty)
   }
   people.replaceChildren(fragment);local()
 }
 return {draw,reset:report}
}
const roomHeading=document.querySelector('#watch .row')
new IntersectionObserver(([entry])=>{
 presence.classList.toggle('compact',entry.boundingClientRect.bottom<=0)
}).observe(roomHeading)
