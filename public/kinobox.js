function setupKinobox(post,film,getState){
 let choices=[],key,frame,timer
 let sample=null,advert=false,started=0,adAt=0
 function read(){
   if(advert)return {mode:'Реклама'}
   if(!sample)return started?{pos:(Date.now()-started)/1000,mode:'≈ С запуска'}:{mode:'Ждём позицию'}
   const age=Math.floor((Date.now()-sample.at)/1000)
   if(sample.paused)return {pos:sample.pos,mode:'Пауза'}
   if(age>120)return {mode:'Нет данных'}
   return {pos:sample.pos,mode:age<3?'По плееру':age+' с назад'}
 }
 addEventListener('message',e=>{
   if(!frame||e.source!==frame.contentWindow||e.origin!==new URL(frame.src).origin)return
   let data=e.data
   if(typeof data==='string'){try{data=JSON.parse(data)}catch{return}}
   if(!data||typeof data!=='object')return
   if(data.event==='startWatching'&&!started)started=Date.now()
   if(data.event==='adStart'){
     if(!advert)adAt=Date.now()
     advert=true;sample=null;return
   }
   if(data.event==='adStop'){
     if(advert&&started)started+=Date.now()-Math.max(adAt,started)
     advert=false;return
   }
   if(data.event==='ended'||data.event==='playerReady'){sample=null;started=0;return}
   if(advert)return
   if(key?.startsWith('ALLOHA:')&&['timeupdate','pause','play','seek','seeked','seeking'].includes(data.event)){
     const pos=Number(data.time)
     if(data.time==null||!Number.isFinite(pos)||pos<0||pos>=86400)return
     if(!pos&&!sample)return
     updateAlloha(data,pos)
     return
   }
   let pos
   if(data.event==='viewProgress')pos=data.time
   if(data.key==='kodik_player_time_update')pos=data.value
   if(data.event==='timeupdate')pos=data.currentTime??data.data?.currentTime
   if(typeof pos==='string'&&/^\d+(\.\d+)?$/.test(pos))pos=Number(pos)
   if(Number.isFinite(pos)&&pos>=0&&pos<86400)sample={pos,at:Date.now()}
 })
 let expectedSeek=null,lastControl=0,localUntil=0,ready=false
 const alloha=()=>key?.startsWith('ALLOHA:')
 function command(api,args={}){
   if(frame?.isConnected)frame.contentWindow.postMessage(JSON.stringify({api,...args}),new URL(frame.src).origin)
 }
 function updateAlloha(data,pos){
   const now=Date.now(),s=getState()
   if(!s||s.kinobox!==key)return
   if(!ready&&pos<=0)return
   const first=!ready
   ready=true
   const paused=data.event==='pause'||(data.event!=='play'&&sample?.paused===true)
   sample={pos,at:now,paused}
   if(first){
     if(!s.at)sendPosition(pos,!paused)
     else align(s.t,true)
     return
   }
   if(data.event==='seek'){
     if(expectedSeek&&now-expectedSeek.at<5000&&Math.abs(expectedSeek.pos-pos)<1.5){expectedSeek=null;return}
     sendPosition(pos,!paused)
   }else if(data.event==='pause'||data.event==='play'){
     if(s.play===!paused||now-lastControl<1200)return
     sendPosition(pos,!paused)
   }
 }
 function sendPosition(t,play){
   localUntil=Date.now()+650
   post({t,play})
 }
 function align(t,force=false){
   if(!alloha()||!sample||!ready||advert||!frame?.isConnected)return
   const s=getState(),now=Date.now()
   if(!s.at||(!force&&now<localUntil))return
   if(!sample.paused&&now-sample.at>2500){drift.textContent='Ожидаем позицию ALLOHA';return}
   const gap=Math.abs(sample.pos-t)
   if(gap>(force ? .25 : .95)&&(!expectedSeek||now-expectedSeek.at>3500||force)){
     expectedSeek={pos:t,at:now}
     command('seek',{value:t})
   }
   if(sample.paused===s.play&&(force||now-lastControl>3500)){
     lastControl=now
     command(s.play?'play':'pause')
   }
   drift.textContent=sample.paused===s.play?'Ждём плеер…':gap>.95?'Сверяем позицию…':'● ALLOHA · '+(s.play?'Просмотр':'Пауза')
 }

 function sync(){
   if(alloha()){
     if(!ready){drift.textContent='Нажмите ▶ в ALLOHA и дождитесь начала фильма';return}
     post({sync:true});return
   }
   const value=prompt('Поставьте видео на паузу. Введите общую отметку (минуты:секунды). После отсчёта нажмите ▶ одновременно.', '00:00')
   if(value===null)return
   if(!/^\d{1,3}:[0-5]\d$/.test(value)){drift.textContent='Укажите время в формате 00:00';return}
   post({cue:value})
 }
 function countdown(value,ms){
   const end=Date.now()+ms
   clearInterval(timer)
   function show(){
     const left=Math.ceil((end-Date.now())/1000)
     drift.textContent=left>0?'Пауза · выставьте '+value+' · старт через '+left+' с':'Нажмите ▶ на '+value
     if(left<=0)clearInterval(timer)
   }
   timer=setInterval(show,100);show()
 }
 const allowed=/^(theatre\.stravers\.live|api\.datavex\.ws|[a-z0-9-]+\.obrut\.show|kodik(?:player)?\.(?:com|info))$/
 function voicesFor(type){
   const list=choices.filter(x=>x.type===type)
   kbVoice.replaceChildren(...list.map((x,i)=>new Option(x.translation&&x.translation!=='Не указано'?x.translation:'В плеере'+(list.length>1?' · '+(i+1):''),x.key)))
   kbVoice.disabled=list.length<2
 }
 kbPlayer.onchange=()=>voicesFor(kbPlayer.value)
 kbOpen.onclick=()=>post({kinobox:kbVoice.value})
 function open(s){
   if(key===s.kinobox&&frame?.isConnected){align(s.t,true);return true}
   ready=false;expectedSeek=null;lastControl=localUntil=0
   clearInterval(timer);sample=null;advert=false;started=0;key=s.kinobox
   $('#sync').textContent=key&&!alloha()?'Ручной отсчёт':'↻ Синхронизировать'
   kbScreen.replaceChildren();frame=null
   if(!key)return false
   const item=choices.find(x=>x.key===key)
   if(!item){drift.textContent='Источник Kinobox недоступен';return true}
   kbPlayer.value=item.type;voicesFor(item.type);kbVoice.value=key
   frame=document.createElement('iframe')
   frame.sandbox='allow-scripts allow-same-origin allow-presentation'
   frame.allow='autoplay; fullscreen; picture-in-picture'
   frame.title=item.type;frame.src=item.iframeUrl
   kbScreen.append(frame)
   drift.textContent=alloha()?'Нажмите ▶ у обоих и дождитесь начала фильма':'Для общего просмотра выберите «Поделиться вкладкой» или «Синхронный плеер».'
   return true
 }
 async function load(){
   kb.hidden=false;kbInfo.textContent='Ищем плееры…';kbMenu.hidden=true
   try{
     const res=await fetch('https://gimobrimo.lat/kinobox/index.php?imdb=tt'+film,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
     const {data}=await res.json()
     const counts={}
     for(const item of data){
       if(!item.iframeUrl||!/^https:\/\//.test(item.iframeUrl)||!allowed.test(new URL(item.iframeUrl).hostname))continue
       const type=item.type.toUpperCase()
       counts[type]=(counts[type]||0)+1
       choices.push({...item,type,key:type+':'+counts[type]})
     }
     if(!choices.length){kbInfo.textContent='Нет доступных плееров Kinobox';return}
     kbPlayer.replaceChildren(...Object.keys(counts).map(x=>new Option(x,x)))
     voicesFor(kbPlayer.value);kbMenu.hidden=false
     kbInfo.textContent='Если озвучка не указана, выберите её в самом плеере на каждом устройстве.'
     if(getState()?.kinobox)open(getState())
   }catch{kbInfo.textContent='Не удалось подключиться к Kinobox'}
 }
 if(/^\d{7,10}$/.test(film))load()
 return {open,read,active:()=>!!key,align,sync,countdown}
}
