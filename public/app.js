const $=s=>document.querySelector(s)
const icon=k=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+({
 star:'<path d="m12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1Z"/>',
 house:'<path d="M3 10 12 3l9 7v11h-7v-7h-4v7H3z"/>',
 link:'<path d="m9 15 6-6m-5-2 2-2a5 5 0 0 1 7 7l-2 2m-3 3-2 2a5 5 0 0 1-7-7l2-2"/>',
 send:'<path d="M3 3 22 12 3 21l3-9zm3 9h15"/>',
 pair:'<path d="M12 21 3.8 13A5.6 5.6 0 0 1 12 5.5 5.6 5.6 0 0 1 20.2 13Z"/>',
 all:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
 film:'<path d="M3 3h18v18H3zM7 3v18M17 3v18M3 8h4m10 0h4M3 16h4m10 0h4M7 12h10"/>',
 tv:'<rect x="2" y="6" width="20" height="15" rx="3"/><path d="m8 2 4 4 4-4"/>',
 spark:'<path d="M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6"/>',
 face:'<circle cx="12" cy="12" r="9"/><path d="M9 10v1m6-1v1m-7 3q4 5 8 0"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',plus:'<path d="M4 12h16M12 4v16"/>',play:'<path fill="currentColor" d="M6 4v16l13-8Z"/>',save:'<path d="M6 3h12v18l-6-4-6 4Z"/>',yes:'<path d="m4 12 5 5L20 6"/>',left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>'}[k])+'</svg>'
document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.i))
function decorateButton(b,key,label){
 b.innerHTML=icon(key)
 if(label)b.append(label)
}
for(const [b,key] of [[rated,'star'],[home,'house'],[saved,'save'],[invite,'link'],[kbOpen,'play'],[start,'play']])decorateButton(b,key,b.textContent)
decorateButton($('#chat .mint'),'send')
const types=['Фильмы','Сериалы','Аниме','Мультфильмы']
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
function createRoom(m){location.href='/?room='+uid()+'&film='+(m?.id||'')+'&title='+encodeURIComponent(m?.n||'Комната для двоих')}
create.onclick=()=>createRoom()
const params=new URLSearchParams(location.search),room=params.get('room')
let only=false,category=-1,selected,slide=0,request=0
const shelfState=setupShelf(()=>{if(only)render();else if(!room&&journal.hidden)banner();if(selected)updateSave()})
const ratings=setupRatings(details,()=>selected)
function navigate(hash){
 if(room){location.href='/'+hash;return}
 if(location.hash!==hash)history.pushState(null,'','/'+hash)
 only=hash==='#saved'
 journal.hidden=hash!=='#ratings'
 catalog.hidden=!journal.hidden
 rated.classList.toggle('active',!journal.hidden)
 category=-1;query.value=''
 query.placeholder=journal.hidden?'Поиск фильмов и сериалов':'Поиск по оценкам'
 render()
 if(!journal.hidden)ratings.sync()
 if(only)shelfState.sync()
}
home.onclick=()=>navigate('')
saved.onclick=()=>navigate('#saved')
rated.onclick=()=>navigate('#ratings')
addScore.onclick=()=>{navigate('');query.focus()}
if(!room)window.addEventListener('popstate',()=>navigate(location.hash))
function updateSave(){
 if(!selected)return
 ;[save,pairSave].forEach((button,slot)=>{
   const active=shelfState.has(selected,slot)
   const name=slot?'Мария':'Александр'
   decorateButton(button,active?'yes':'save',name)
   button.setAttribute('aria-pressed',active)
   button.title=(active?'Убрать из закладок':'Добавить в закладки')+' · '+name
 })
}
let available=[]
async function loadLibrary(){
 try{
   const r=await fetch('/library',{signal:AbortSignal.timeout(12000)})
   const data=await r.json()
   if(!Array.isArray(data))return
   available=data
   if(!room)render()
 }catch{}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
if(document.documentElement.dataset.mariaShell==='cached'){
 const notice=document.createElement('div')
 notice.setAttribute('role','status')
 notice.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:var(--base);border:var(--rim);border-radius:16px;padding:12px 18px;font-size:14px;z-index:100;max-width:90vw;width:max-content'
 document.body.append(notice)
 let checking=false
 async function recover(){
   if(checking||!notice.isConnected||document.hidden)return
   checking=true
   notice.textContent='Открыта сохранённая версия. Подключаемся к серверу…'
   try{
     const r=await fetch('/ready',{cache:'no-store',signal:AbortSignal.timeout(15000)})
     if(r.status!==204)throw Error()
     notice.remove()
     loadLibrary()
     shelfState.sync()
     ratings.sync()
   }catch{
     notice.textContent='Сервер пока недоступен. Повторяем подключение…'
     setTimeout(recover,5000)
   }finally{checking=false}
 }
 window.addEventListener('online',recover)
 document.addEventListener('visibilitychange',recover)
 recover()
}else loadLibrary()
function details(m){
 const ready=available.some(x=>x.id===m.id)
 availability.textContent=ready?'Видео готово. Выберите озвучку в комнате.':'В комнате можно выбрать плеер Kinobox.'
 decorateButton(start,'play',ready?'Смотреть вместе':'Выбрать плеер')
 selected=m;ratings.edit();cover.src=m.p;titleText.textContent=m.n
 meta.textContent=[m.r&&'★ '+m.r,m.y,types[m.c]].filter(Boolean).join(' · ')
 glow(m,$('dialog'));updateSave();$('dialog').showModal()
}
pairSave.onclick=()=>shelfState.toggle(selected,1)
save.onclick=()=>shelfState.toggle(selected,0)
closeDialog.onclick=()=>$('dialog').close()
start.onclick=()=>createRoom(selected)
const features=[
 [0,'Фантастика','2 ч 49 мин','Когда Земля становится непригодной для жизни, команда исследователей отправляется сквозь червоточину на поиски нового дома для человечества.'],
 [1,'Фантастика','2 ч 46 мин','Пол Атрейдес присоединяется к фременам и оказывается перед выбором между любовью и судьбой целой вселенной.'],
 [3,'Аниме','1 ч 46 мин','Школьница из горной деревни и парень из Токио обнаруживают, что во сне они меняются телами.']]
function banner(){
 const [idx,genre,time,desc]=features[slide],m=titles[idx]
 if(!only)glow(m,document.documentElement)
 hero.style.setProperty('--pic','url(/'+(slide?m.id:'hero')+'.jpg)')
 hero.style.setProperty('--flip',slide?1:-1)
 hero.innerHTML='<div class="eyebrow">ВЫБОР ВЕЧЕРА</div><h1>'+m.n+'</h1><div class="info"><b>★ '+m.r+'</b> · '+m.y+' · '+genre+' · '+time+'</div><p>'+desc+'</p><div class="actions"><button class="mint">'+icon('play')+'Смотреть вместе</button><button class="square" aria-label="Избранное">'+icon(shelfState.owners(m)?'yes':'save')+'</button></div><div class="dots">'+features.map((_,i)=>'<button aria-label="Слайд '+(i+1)+'" class="'+(i===slide?'active':'')+'"></button>').join('')+'</div><div class="arrows"><button aria-label="Назад">'+icon('left')+'</button><button aria-label="Далее">'+icon('right')+'</button></div>'
 document.querySelectorAll('.dots button').forEach((button,i)=>{
   const movie=titles[features[i][0]]
   button.title=movie.n
   button.setAttribute('aria-label',movie.n)
   button.setAttribute('aria-pressed',String(i===slide))
   button.style.backgroundImage='url('+movie.p+')'
 })
 $('.actions .mint').onclick=()=>details(m)
 $('.square').onclick=()=>details(m)
 document.querySelectorAll('.dots button,.arrows button').forEach((el,i)=>el.onclick=()=>{slide=i<3?i:(slide+(i===3?2:1))%3;banner()})
}
function cards(list){
 grid.replaceChildren()
 for(const m of list){
 const el=document.createElement('button'),img=new Image(),small=document.createElement('small')
 el.className='card';img.src=m.p;img.loading='lazy';small.textContent=[m.y,types[m.c]].filter(Boolean).join(' · ')
 if(available.some(x=>x.id===m.id))small.textContent+=' · ▶ В наличии'
 el.append(img,m.n,small)
 if(only){
   const badge=document.createElement('small')
   badge.className='owners'
   badge.textContent='♥  '+shelfState.owners(m)
   el.append(badge)
 }
 if(m.r){const rating=document.createElement('span');rating.textContent='★ '+m.r;el.append(rating)}
 el.onclick=()=>details(m);grid.append(el)
 }
}
function note(msg){const p=document.createElement('p');p.className='empty';p.textContent=msg;grid.append(p)}
async function render(){
 const seq=++request,q=query.value.trim().toLowerCase()
 home.classList.toggle('active',journal.hidden&&!only);saved.classList.toggle('active',only)
 if(!journal.hidden){ratings.draw();return}
 hero.style.display=only||q?'none':'flex';banner()
 shelf.hidden=!only
 heading.textContent=only?'Избранное':q?'Результаты поиска':'Популярное'
 filters.replaceChildren()
 ;['Все',...types].forEach((t,i)=>{
 const b=document.createElement('button');decorateButton(b,['all','film','tv','spark','face'][i],t);b.className=category===i-1?'active':''
 b.onclick=()=>{category=i-1;render()};filters.append(b)
 })
 const fits=m=>category<0||m.c===category
 const norm=s=>s.toLowerCase().replaceAll('ё','е')
 const list=(only?shelfState.movies():q?titles:titles.slice(1)).filter(m=>fits(m)&&norm(m.n).includes(norm(q)))
 cards(list)
 if(q.length>=2&&!only){
 note('Ищем в Cinemeta…')
 await new Promise(resolve=>setTimeout(resolve,350))
 if(seq!==request)return
 try{
 const more=await (await fetch('/search?q='+encodeURIComponent(q))).json()
 if(seq!==request)return
 for(const m of more){
 const x=titles.find(t=>t.id===m.id)||m
 if(fits(x)&&!list.some(t=>t.id===m.id))list.push(x)
 }
 cards(list)
 }catch{if(seq===request){cards(list);note('Внешний поиск недоступен. Показаны совпадения из подборки.')}return}
 }
 if(!list.length)note(only&&!q?'Добавьте фильм в избранное из его карточки.':'Ничего не найдено. Попробуйте оригинальное название или другой фильтр.')
}
query.oninput=render
if(!room)navigate(location.hash)
else setup()
function setup(){
 const film=params.get('film')
 if(/^\d{5,12}$/.test(film))glow(titles.find(m=>m.id===film)||{p:'https://images.metahub.space/poster/small/tt'+film+'/img'},document.documentElement)
 catalog.hidden=true;watch.hidden=false;searchBox.style.display='none'
 roomTitle.textContent=params.get('title')||'Комната для двоих'
 const v=$('video'),status=$('#status'),user=uid(),path='/room?id='+encodeURIComponent(room)+'&film='+encodeURIComponent(params.get('film')||'')
 let state,local,tracks=[],session,events,lastEvent,reporting=false,retry
 setupControls(v)
 voices.onchange=()=>post({voice:Number(voices.value)})
 const post=async data=>{
 if(!session||(data.viewer&&reporting))return false
 if(data.viewer)reporting=true
 const connection=events
 try{
   const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,session,...data}),signal:AbortSignal.timeout(10000)})
   if(r.status===403&&connection===events)connect()
   if(!r.ok)throw Error()
   return true
 }catch{if(!data.viewer)drift.textContent='Не удалось передать команду';return false}
 finally{if(data.viewer)reporting=false}
 }
 const kino=setupKinobox(post,params.get('film'),()=>state)
 other.hidden=!!params.get('film')
 const ru=setupRutube(post,()=>state)
 const audience=setupAudience(user,post,()=>{
   if(!state)return {}
   if(kino.active())return kino.read()
   if(ru.active())return ru.read()
   return v.readyState&&!v.error?{pos:v.currentTime,mode:v.paused?'Пауза':v.readyState<3?'Загрузка':'Смотрит'}:{}
 })
 invite.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);decorateButton(invite,'yes','Скопировано')}catch{prompt('Ссылка на комнату',location.href)}}
 source.onsubmit=e=>{e.preventDefault();const url=source.querySelector('input').value
 if(ru.link(url))return
 if(/^https?:\/\//i.test(url))post({url,name:'Видео по ссылке'})
 else status.textContent='Нужна ссылка HTTP или HTTPS'}
 file.onchange=()=>{
 const f=file.files[0];if(!f)return
 if(local)URL.revokeObjectURL(local)
 local=URL.createObjectURL(f)
 if(state?.name===f.name&&!state.url)apply()
 else post({url:'',name:f.name})
 }
 function apply(){
 drift.textContent=''
 const external=kino.open(state)
 if(ru.open(state)||external){
 deck.hidden=true
 if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}
 return
 }
 if(state.name)other.hidden=false
 other.open=!!state.name
 const src=state.url||(file.files[0]?.name===state.name&&local)
 voices.value=String(tracks.findIndex(x=>x.url===state.url))
 deck.hidden=!src
 if(!src){
   v.removeAttribute('src');v.load()
   status.textContent=state.name?'Откройте файл «'+state.name+'»':'Выберите видео'
   return
 }
 if(v.getAttribute('src')!==src)v.src=src
 status.textContent=state.name
 }
 v.onerror=()=>status.textContent='Не удалось открыть видео. Проверьте формат и прямую ссылку.'
 const toggle=$('#toggleChat')
 const badge=document.createElement('span')
 badge.id='unreadCount'
 badge.setAttribute('role','status')
 badge.setAttribute('aria-live','polite')
 const screenButton=document.createElement('button')
 screenButton.id='screenChat'
 screenButton.textContent='⛶  На весь экран с чатом'
 screenButton.title='Показывать новые сообщения поверх видео'
 $('#syncRow').append(screenButton)
 const screenHost=()=>$('#kbScreen iframe')?.parentElement||$('#remote iframe')?.parentElement||deck
 function updateScreenButton(){
   screenButton.hidden=screenHost()===deck||!document.fullscreenEnabled
 }
 for(const target of [$('#kbScreen'),$('#remote')]){
   new MutationObserver(updateScreenButton).observe(target,{childList:true})
 }
 updateScreenButton()
 const expand=async()=>{
   try{
     if(document.fullscreenElement)await document.exitFullscreen()
     else await screenHost().requestFullscreen()
   }catch{drift.textContent='Браузер не разрешил полноэкранный режим'}
 }
 screenButton.onclick=expand
 if(document.fullscreenEnabled)expandBtn.onclick=expand
 function notifyVideo(item){
   const host=screenHost()
   if(document.fullscreenElement!==host&&(!watch.classList.contains('wide')||document.fullscreenElement))return
   if(host.hidden)return
   let overlay=host.querySelector('.videoNotices')
   if(!overlay){
     overlay=document.createElement('div')
     overlay.className='videoNotices'
     overlay.setAttribute('aria-hidden','true')
     host.append(overlay)
   }
   const note=document.createElement('div')
   const author=document.createElement('b')
   author.textContent=(item.n||'Собеседник')+' · '
   note.append(author,item.msg)
   if(overlay.childElementCount>=2)overlay.firstElementChild.remove()
   overlay.append(note)
   setTimeout(()=>note.remove(),2500)
 }
 const chatStyles=document.createElement('style')
 chatStyles.textContent=`
 #screenChat{margin-left:auto;color:#dfd1ff;border:1px solid #ffffff25;background:#271f38;border-radius:12px;padding:11px 14px;font-size:14px}
 #screenChat:hover{background:#403254}
 #kbScreen,#remote{position:relative}
 #watch :is(#kbScreen,#remote,#deck):fullscreen{width:100%;height:100%;background:black;border-radius:0}
 #watch :is(#kbScreen,#remote):fullscreen iframe{display:block;width:100%;height:100%;border-radius:0}
 #remote:fullscreen p{display:none}
 .videoNotices{position:absolute;inset:5% auto auto 3%;z-index:10;pointer-events:none;user-select:none;display:grid;justify-items:start;gap:5px;width:min(78%,440px)}
 .videoNotices>div{max-width:100%;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;padding:5px 10px;border-radius:10px;background:rgba(12,9,23,.28);color:rgba(255,255,255,.82);font-size:clamp(13px,1.25vw,19px);line-height:1.35;text-shadow:0 1px 3px #000b;animation:videoNotice 2.5s ease both}
 .videoNotices b{color:rgba(170,255,237,.85)}
 @keyframes videoNotice{0%,100%{opacity:0}7%,80%{opacity:1}}
 @media(max-width:600px){#screenChat{margin-left:0}.videoNotices>div{-webkit-line-clamp:1}}

 #toggleChat{position:relative}
 #unreadCount{position:absolute;top:-8px;right:-7px;min-width:21px;padding:0 5px;line-height:21px;border-radius:20px;background:#ff92bf;color:#301025;font-size:12px;font-weight:800;box-shadow:0 0 0 2px #15111e;font-variant-numeric:tabular-nums}
 #messages{margin:12px 0;padding-right:3px}
 #messages p{box-sizing:border-box;width:95%;margin:8px 0;padding:9px 13px;font-size:15px;line-height:1.4;overflow-wrap:anywhere;white-space:pre-wrap}
 #messages p.mine{margin-left:auto;background:#503979;color:#fff6ff;border-radius:16px 16px 4px 16px}
 #messages p.theirs{margin-right:auto;background:#193e42;color:#effffd;border-radius:16px 16px 16px 4px}
 #messages p b{display:block;color:#86e6d9;font-size:12px;margin-bottom:3px}
 #messages p b::after{content:"";display:block;clear:both}
 #messages p.mine b{color:#e7ceff}
 `
 document.head.append(chatStyles)
 toggle.append(badge)
 let unread=0
 function showUnread(count){
   unread=count
   badge.hidden=!count
   badge.textContent=count?String(count):''
   badge.setAttribute('aria-label','Новых сообщений: '+count)
 }
 showUnread(0)
 toggle.addEventListener('click',()=>{
   if(toggle.getAttribute('aria-expanded')==='false'){
     showUnread(0)
     requestAnimationFrame(()=>messages.scrollTop=messages.scrollHeight)
   }
 })
 const conversation=setupConversation(user,post)
 function connect(){
   clearTimeout(retry)
   events?.close()
   session=undefined
   lastEvent=Date.now()
   const stream=events=new EventSource(path+'&viewer='+user)
   stream.onmessage=e=>{
     if(stream!==events)return
     lastEvent=Date.now()
     receiveEvent(e)
   }
   stream.onerror=()=>{
     if(stream!==events)return
     stream.close()
     session=undefined
     people.replaceChildren()
     online.textContent='Переподключение…'
     drift.textContent='Нет связи'
     retry=setTimeout(connect,4000)
   }
 }
 function resume(){
   if(!document.hidden&&navigator.onLine&&Date.now()-lastEvent>18000)connect()
 }
 window.addEventListener('online',connect)
 document.addEventListener('visibilitychange',resume)
 window.addEventListener('pagehide',()=>{clearTimeout(retry);events?.close();session=undefined})
 window.addEventListener('pageshow',e=>{if(e.persisted)connect()})
 setInterval(resume,6000)
 connect()
 function receiveEvent(e){
 const d=JSON.parse(e.data)
 if(d.session){
   session=d.session
   if(drift.textContent==='Нет связи')drift.textContent='Подключено'
   queueMicrotask(audience.reset)
 }
 conversation.receive(d)
 if(d.people)audience.draw(d.people)
 if(d.tracks){
 tracks=d.tracks
 voices.replaceChildren(new Option('Свой источник','-1'),...tracks.map((x,i)=>new Option(x.voice,i)))
 voices.options[0].disabled=true
 voices.disabled=!tracks.length
 }
 if(d.count)online.textContent='В сети '+d.count
 if(d.s){
 if(!d.user)messages.replaceChildren()
 const change=!state||state.kinobox!==d.s.kinobox||d.s.url!==state.url||d.s.name!==state.name
 state=d.s
 if(change)apply()
 if(change)audience.reset()

 }
 if(d.chat&&!d.s&&watch.classList.contains('wide')){
   showUnread(unread+d.chat.filter(item=>item.user!==user).length)
 }
 for(const item of d.chat||[]){
   const mine=item.user===user
   if(!mine&&!d.s)notifyVideo(item)
   const bubble=document.createElement('p')
   const author=document.createElement('b')
   bubble.className=mine?'mine':'theirs'
   author.textContent=mine?'Вы':item.n||'Собеседник'
   conversation.decorate(bubble,item,author)
   messages.append(bubble)
   messages.scrollTop=messages.scrollHeight
 }
 }
}
