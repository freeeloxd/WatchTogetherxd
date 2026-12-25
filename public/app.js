const $=s=>document.querySelector(s)
const icon=k=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+({
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',plus:'<path d="M4 12h16M12 4v16"/>',play:'<path fill="currentColor" d="M6 4v16l13-8Z"/>',save:'<path d="M6 3h12v18l-6-4-6 4Z"/>',yes:'<path d="m4 12 5 5L20 6"/>',left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>'}[k])+'</svg>'
document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.i))
const types=['Фильмы','Сериалы','Аниме','Мультфильмы'],favorites=JSON.parse(localStorage.favorites||'[]')
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
function createRoom(m){location.href='/?room='+uid()+'&film='+(m?.id||'')+'&title='+encodeURIComponent(m?.n||'Комната для двоих')}
create.onclick=()=>createRoom()
const params=new URLSearchParams(location.search),room=params.get('room')
let only=false,category=-1,selected,slide=0,request=0
function navigate(fav){if(room){location.href=fav?'/#saved':'/';return}
 only=fav;category=-1;query.value='';render()}
home.onclick=()=>navigate(false)
saved.onclick=()=>navigate(true)
const liked=m=>favorites.some(x=>x.id===m.id)
function toggle(m){
 if(liked(m))favorites.splice(favorites.findIndex(x=>x.id===m.id),1)
 else favorites.push(m)
 localStorage.favorites=JSON.stringify(favorites);render();updateSave()
}
function updateSave(){save.textContent=liked(selected)?'Убрать из избранного':'В избранное'}
let available=[]
fetch('/library').then(r=>r.json()).then(data=>{available=data;if(!room)render()}).catch(()=>{})
function details(m){
 const ready=available.some(x=>x.id===m.id)
 availability.textContent=ready?'Видео готово. Выберите озвучку в комнате.':'В комнате можно выбрать плеер Kinobox.'
 start.textContent=ready?'Смотреть вместе':'Выбрать плеер'
 selected=m;cover.src=m.p;titleText.textContent=m.n
 meta.textContent=[m.r&&'★ '+m.r,m.y,types[m.c]].filter(Boolean).join(' · ')
 updateSave();$('dialog').showModal()
}
save.onclick=()=>toggle(selected)
closeDialog.onclick=()=>$('dialog').close()
start.onclick=()=>createRoom(selected)
const features=[
 [0,'Фантастика','2 ч 49 мин','Когда Земля становится непригодной для жизни, команда исследователей отправляется сквозь червоточину на поиски нового дома для человечества.'],
 [1,'Фантастика','2 ч 46 мин','Пол Атрейдес присоединяется к фременам и оказывается перед выбором между любовью и судьбой целой вселенной.'],
 [3,'Аниме','1 ч 46 мин','Школьница из горной деревни и парень из Токио обнаруживают, что во сне они меняются телами.']]
function banner(){
 const [idx,genre,time,desc]=features[slide],m=titles[idx]
 hero.style.setProperty('--pic','url(/'+(slide?m.id:'hero')+'.jpg)')
 hero.style.setProperty('--flip',slide?1:-1)
 hero.innerHTML='<div class="eyebrow">ВЫБОР ВЕЧЕРА</div><h1>'+m.n+'</h1><div class="info"><b>★ '+m.r+'</b> · '+m.y+' · '+genre+' · '+time+'</div><p>'+desc+'</p><div class="actions"><button class="mint">'+icon('play')+'Смотреть вместе</button><button class="square" aria-label="Избранное">'+icon(liked(m)?'yes':'save')+'</button></div><div class="dots">'+features.map((_,i)=>'<button aria-label="Слайд '+(i+1)+'" class="'+(i===slide?'active':'')+'"></button>').join('')+'</div><div class="arrows"><button aria-label="Назад">'+icon('left')+'</button><button aria-label="Далее">'+icon('right')+'</button></div>'
 $('.actions .mint').onclick=()=>details(m)
 $('.square').onclick=()=>toggle(m)
 document.querySelectorAll('.dots button,.arrows button').forEach((el,i)=>el.onclick=()=>{slide=i<3?i:(slide+(i===3?2:1))%3;banner()})
}
function cards(list){
 grid.replaceChildren()
 for(const m of list){
 const el=document.createElement('button'),img=new Image(),small=document.createElement('small')
 el.className='card';img.src=m.p;img.loading='lazy';small.textContent=[m.y,types[m.c]].filter(Boolean).join(' · ')
 if(available.some(x=>x.id===m.id))small.textContent+=' · ▶ В наличии'
 el.append(img,m.n,small)
 if(m.r){const rating=document.createElement('span');rating.textContent='★ '+m.r;el.append(rating)}
 el.onclick=()=>details(m);grid.append(el)
 }
}
function note(msg){const p=document.createElement('p');p.className='empty';p.textContent=msg;grid.append(p)}
async function render(){
 const seq=++request,q=query.value.trim().toLowerCase()
 home.classList.toggle('active',!only);saved.classList.toggle('active',only)
 hero.style.display=only||q?'none':'flex';banner()
 heading.textContent=only?'Избранное':q?'Результаты поиска':'Популярное'
 filters.replaceChildren()
 ;['Все',...types].forEach((t,i)=>{
 const b=document.createElement('button');b.textContent=t;b.className=category===i-1?'active':''
 b.onclick=()=>{category=i-1;render()};filters.append(b)
 })
 const fits=m=>category<0||m.c===category
 const norm=s=>s.toLowerCase().replaceAll('ё','е')
 const list=(only?favorites:q?titles:titles.slice(1)).filter(m=>fits(m)&&norm(m.n).includes(norm(q)))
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
if(!room)navigate(location.hash==='#saved')
else setup()
function setup(){
 catalog.hidden=true;watch.hidden=false;searchBox.style.display='none'
 roomTitle.textContent=params.get('title')||'Комната для двоих'
 const v=$('video'),status=$('#status'),user=uid(),path='/room?id='+encodeURIComponent(room)+'&film='+encodeURIComponent(params.get('film')||''),events=new EventSource(path+'&viewer='+user)
 let state,received,local,applying=false,tracks=[],session,seq=0,offset=0,best=Infinity
 let commandedSeek=null,playBlocked=false
 const due=()=>state.t+(state.play?(Date.now()-received)/1000:0)
 const stamp=d=>d.serverTime&&best<Infinity?Math.min(Date.now(),Math.max(Date.now()-2000,d.serverTime-offset)):Date.now()
 async function calibrate(){
   const before=Date.now()
   try{
     const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,probe:true})})
     const server=Number(await r.text()),after=Date.now()
     if(server&&after-before<best){best=after-before;offset=server-(before+after)/2}
   }catch{}
 }
 setupControls(v)
 voices.onchange=()=>post({voice:Number(voices.value)})
 const post=async data=>{
 try{
   if(Number.isFinite(data.t)){data.sourceId=state?.sourceId;data.seq=++seq}
   const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,session,...data})})
   if(!r.ok)throw Error()
   return true
 }catch{if(!data.cast&&!data.viewer)drift.textContent='Не удалось передать команду';return false}
 }
 const kino=setupKinobox(post,params.get('film'),()=>state)
 other.hidden=!!params.get('film')
 const ru=setupRutube(post,()=>state)
 const sharing=setupSharing(post,()=>state,()=>state&&apply())
 const audience=setupAudience(user,post,()=>{
   if(!state)return {}
   if(sharing.guest())return sharing.read()
   if(kino.active())return kino.read()
   if(ru.active())return ru.read()
   return v.readyState&&!v.error?{pos:v.currentTime,mode:v.paused?'Пауза':v.readyState<3?'Загрузка':'Смотрит'}:{}
 })
 invite.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);invite.textContent='Ссылка скопирована'}catch{prompt('Ссылка на комнату',location.href)}}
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
 if(!src){drift.textContent='Выберите видео';v.removeAttribute('src');v.load();status.textContent=state.name?'Откройте файл «'+state.name+'»':params.get('film')?'Файл отсутствует. Добавьте в media файл '+params.get('film')+'__Дубляж.mp4 и создайте новую комнату.':'Выберите видео для совместного просмотра';return}
 if(v.getAttribute('src')!==src){applying=true;v.playbackRate=1;v.preload='auto';v.src=src;return}
 if(!v.readyState)return
 applying=true
 const t=state.t+(state.play?(Date.now()-received)/1000:0)
 if(Math.abs(v.currentTime-t)>.12){commandedSeek=t;v.currentTime=t}
 status.textContent=state.name
 if(state.play&&v.paused)v.play().catch(err=>{if(err.name==='AbortError')return;playBlocked=true;drift.textContent='Нажмите ▶ для подключения'})
 else if(!state.play&&!v.paused)v.pause()
 setTimeout(()=>applying=false,150)
 }
 v.onloadedmetadata=apply
 v.onerror=()=>status.textContent='Не удалось открыть видео. Проверьте формат и прямую ссылку.'
 sync.onclick=()=>{
 if(kino.active()){kino.sync();return}
 if(ru.active()){post({sync:true});return}
 if(!state||!v.readyState){drift.textContent='Сначала откройте видео';return}
 playBlocked=false
 if(state.play&&v.paused)v.play().catch(()=>{})
 post({sync:true})
 }
 function align(t,force,at){
 state.t=t;received=at
 t=due()
 if(kino.active()){kino.align(t,force);return}
 if(ru.active()){ru.align(t,force);return}
 if(!v.readyState){drift.textContent=state.name?'Ожидание видео':'Выберите видео';return}
 if(!force&&(v.seeking||applying||playBlocked))return
 if(!force&&!v.paused&&v.readyState<3){drift.textContent='Буферизация…';return}
 const delta=t-v.currentTime
 const gap=Math.abs(delta)
 if(v.ended&&t>=v.duration)return
 if(force||gap>.45||(!state.play&&gap>.09)||state.play===v.paused){
 v.playbackRate=1
 if(gap>.08){applying=true;commandedSeek=t;v.currentTime=t}
 apply()
 drift.textContent=force?'Позиция сверена с комнатой':'Выравниваем позицию…'
 }else{
 v.playbackRate=state.play&&gap>.12?1+Math.sign(delta)*.04:1
 drift.textContent=gap>.12?'Выравниваем позицию…':'● В синхроне'
 }
 }
 v.onplay=v.onpause=v.onseeking=e=>{
 if(ru.active()||kino.active())return
 if(!state||!v.readyState||v.error)return
 if(e.type==='seeking'){
   const expected=commandedSeek
   commandedSeek=null
   if(expected!==null&&Math.abs(v.currentTime-expected)<.4)return
   if(Math.abs(v.currentTime-due())<.09)return
 }else{
   if(e.type==='play')playBlocked=false
   if(state.play===!v.paused)return
 }
 const t=v.currentTime,play=!v.paused
 state={...state,t,play};received=Date.now();post({t,play})
 }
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
 const screenHost=()=>sharing.guest()?sharing.screen:$('#kbScreen iframe')?.parentElement||$('#remote iframe')?.parentElement||deck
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
 #messages p{width:fit-content;max-width:87%;margin:8px 0;padding:9px 13px;font-size:15px;line-height:1.4;overflow-wrap:anywhere;white-space:pre-wrap}
 #messages p.mine{margin-left:auto;background:#503979;color:#fff6ff;border-radius:16px 16px 4px 16px}
 #messages p.theirs{margin-right:auto;background:#193e42;color:#effffd;border-radius:16px 16px 16px 4px}
 #messages p b{display:block;color:#86e6d9;font-size:12px;margin-bottom:3px}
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
 chat.onsubmit=e=>{e.preventDefault();if(message.value.trim())post({msg:message.value});message.value=''}
 events.onerror=()=>{sharing.stop("Нет связи",false);people.replaceChildren();online.textContent='Переподключение…';drift.textContent='Нет связи'}
 events.onmessage=e=>{
 const d=JSON.parse(e.data)
 if(d.session){
   session=d.session;best=Infinity;calibrate();setTimeout(calibrate,900);setTimeout(calibrate,2800)
 }
 if(d.cast){sharing.receive(d);return}
 if(d.people){sharing.update(d.people,user);audience.draw(d.people)}
 if(d.cue&&kino.active())kino.countdown(d.cue,d.ms)
 if(d.tick!==undefined&&state){align(d.tick,d.force,stamp(d));return}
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
 state=d.s;received=stamp(d)
 if(change){commandedSeek=null;playBlocked=false}
 if(change||user!==d.user)apply()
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
   bubble.append(author,item.msg)
   messages.append(bubble)
   messages.scrollTop=messages.scrollHeight
 }
 }
}

function setupSharing(send,readState,restore){
 const panel=document.createElement('div')
 panel.id='sharing'
 panel.innerHTML=`<button id="sharedSource">Синхронный плеер</button>
 <button id="shareTab">Поделиться вкладкой</button>
 <button id="joinTab" hidden>Смотреть трансляцию</button>
 <button id="endTab" hidden>Остановить</button>
 <span id="shareStatus" role="status"></span>`
 const screen=document.createElement('div')
 screen.id='broadcast'
 screen.hidden=true
 screen.innerHTML='<video playsinline></video><button id="soundOn">Включить звук</button>'
 const main=$('#watch article>section')
 main.prepend(panel)
 $('#syncRow').before(screen)
 const video=screen.querySelector('video')
 const style=document.createElement('style')
 style.textContent=`
 #sharing{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
 #sharing button,#soundOn{border-radius:11px;background:#312842;color:#e5d7ff;font-size:14px;padding:10px 14px}
 #sharing #joinTab{background:#aef4dc;color:#162321}
 #sharing #endTab{color:#ffb6cd}
 #shareStatus{font-size:13px;color:#d0c8db;line-height:1.45}
 #broadcast{position:relative;background:black;border-radius:16px;overflow:hidden;aspect-ratio:16/9}
 #broadcast video{display:block;width:100%;height:100%;object-fit:contain}
 #soundOn{position:absolute;bottom:15px;left:15px}
 #watch .receiving :is(#deck,#remote,#kb,#other,#sync,#drift),#watch .casting :is(#kbMenu,#kbInfo,#other,#sync,#drift){display:none!important}
 #watch #other[open]{margin-bottom:14px}
 #watch.wide #sharing{padding-inline:2vw}
 @media(max-width:600px){#sharing button{font-size:12px;padding:10px}}
 `
 document.head.append(style)
 const share=$('#shareTab'),join=$('#joinTab'),end=$('#endTab'),info=$('#shareStatus'),both=$('#sharedSource'),sound=$('#soundOn')
 let pc,stream,role='',timer,lastHost,partner
 const signal=(cast,description)=>send({cast,description})
 function show(next,text){
   role=next
   info.textContent=text
   join.hidden=role!=='invited'
   end.hidden=!role
   end.textContent=role==='invited'?'Отклонить':'Остановить'
   share.hidden=both.hidden=!!role
   screen.hidden=role!=='guest'
   main.classList.toggle('receiving',role==='guest')
   main.classList.toggle('casting',role==='host')
   $('#screenChat').hidden=!document.fullscreenEnabled||(!role&&!$('#kbScreen iframe')&&!$('#remote iframe'))
 }
 function stop(text='',notify=true){
   const previous=role
   clearTimeout(timer)
   if(previous&&notify)signal('end')
   pc?.close();pc=null
   stream?.getTracks().forEach(t=>t.stop());stream=null
   video.srcObject=null;lastHost=null
   show('',text)
   if(previous==='guest')restore()
 }
 function deadline(){
   clearTimeout(timer)
   timer=setTimeout(()=>stop('Не удалось соединиться. Попробуйте синхронный плеер.'),40000)
 }
 function soundLabel(){sound.textContent=video.muted||video.paused?'Включить звук':'Выключить звук'}
 sound.onclick=async()=>{
   video.muted=video.paused?false:!video.muted
   try{await video.play()}catch{}
   soundLabel()
 }
 async function publish(conn,desc){
   await conn.setLocalDescription(desc)
   if(conn.iceGatheringState!=='complete')await new Promise(resolve=>{
     const done=setTimeout(resolve,4500)
     conn.onicegatheringstatechange=()=>{if(conn.iceGatheringState==='complete'){clearTimeout(done);resolve()}}
   })
   if(pc===conn&&!await signal(desc.type,conn.localDescription))stop('Передача прервана')
 }
 function peer(){
   const conn=pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
   conn.onconnectionstatechange=()=>{
     if(pc!==conn)return
     if(conn.connectionState==='failed')stop('Нет прямого соединения. Попробуйте синхронный плеер.')
     if(conn.connectionState==='connected'){
       clearTimeout(timer)
       info.textContent=role==='guest'?'В эфире · управляет ведущий':'В эфире · '+(stream.getAudioTracks().length?'со звуком':'без звука')
     }
   }
   return conn
 }
 both.onclick=()=>{
   other.hidden=false;other.open=true
   other.querySelector('summary').textContent='Общая пауза и перемотка · ссылка или одинаковые файлы'
   panel.after(other)
   other.querySelector('input').focus()
 }
 share.onclick=async()=>{
   if(!navigator.mediaDevices?.getDisplayMedia){info.textContent='Делиться вкладкой можно из настольного Chrome или Edge.';return}
   if(!readState()?.kinobox||!$('#kbScreen iframe')){info.textContent='Сначала откройте плеер Kinobox.';return}
   const recipient=partner
   if(!recipient){info.textContent='Дождитесь второго участника комнаты.';return}
   if(!confirm('Передать зрителю «'+recipient.n+'» всю выбранную вкладку, включая видимые сообщения? Выберите вкладку с фильмом и включите звук вкладки. Не выбирайте личные страницы.'))return
   let media
   try{
     media=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:30,displaySurface:'browser'},audio:true,selfBrowserSurface:'include',preferCurrentTab:true,monitorTypeSurfaces:'exclude'})
     const track=media.getVideoTracks()[0]
     if(role||track.getSettings().displaySurface!=='browser'||!readState()?.kinobox){
       media.getTracks().forEach(t=>t.stop())
       info.textContent='Выберите именно вкладку браузера.';return
     }
     stream=media
     track.onended=()=>stop('Показ остановлен')
     show('host','Ожидаем согласия зрителя…')
     deadline()
     if(!await send({cast:'invite',recipient:recipient.user}))stop('Для показа в комнате должны быть ровно два участника.',false)
   }catch{media?.getTracks().forEach(t=>t.stop());stop('Вкладка не выбрана',false)}
 }
 end.onclick=()=>stop('Показ завершён')
 join.onclick=async()=>{
   show('guest','Соединяемся…')
   $('#kbScreen').replaceChildren()
   video.muted=false
   deadline()
   if(!await signal('accept'))stop('Приглашение истекло',false)
 }
 async function receive(d){
   try{
     if(d.cast==='ended'){stop('Показ завершён',false);return}
     if(d.cast==='invite'){show('invited',d.name+' предлагает посмотреть вкладку');deadline();return}
     if(d.cast==='accept'&&role==='host'){
       const conn=peer()
       stream.getTracks().forEach(t=>conn.addTrack(t,stream))
       await publish(conn,await conn.createOffer())
     }else if(d.cast==='offer'&&role==='guest'){
       const conn=peer()
       conn.ontrack=async e=>{
         if(conn!==pc||video.srcObject)return
         video.srcObject=e.streams[0]
         try{await video.play()}catch{video.muted=true;await video.play().catch(()=>{})}
         soundLabel()
       }
       await conn.setRemoteDescription(d.description)
       await publish(conn,await conn.createAnswer())
     }else if(d.cast==='answer'&&role==='host'&&pc)await pc.setRemoteDescription(d.description)
   }catch{stop('Не удалось подключить трансляцию')}
 }
 addEventListener('pagehide',()=>stop('',false))
 return {receive,stop,guest:()=>role==='guest',host:()=>role==='host',screen,
   update(list,self){partner=list.length===2?list.find(p=>p.user!==self&&!p.stale):null;lastHost=list.find(p=>p.host&&!p.stale)},
   read(){return {pos:lastHost?.pos,mode:lastHost?.mode?.includes('≈')?'≈ Эфир':'Эфир'}}}
}
