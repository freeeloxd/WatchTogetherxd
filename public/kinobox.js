function setupKinobox(post,film,getState){
 let choices=[],key,frame,sample=null,advert=false
 function read(){
   if(advert)return {mode:'Реклама'}
   if(!sample)return {mode:'Нет времени от плеера'}
   const age=Math.floor((Date.now()-sample.at)/1000)
   return {pos:sample.pos,mode:sample.paused?'Пауза':age<4?'Смотрит':'Последняя отметка'}
 }
 function seconds(value){
   if(typeof value==='string'){
     if(!/^(?:\d+:){0,2}\d+(?:\.\d+)?$/.test(value.trim()))return
     value=value.split(':').reduce((n,x)=>n*60+Number(x),0)
   }
   if(Number.isFinite(value)&&value>=0&&value<86400)return value
 }
 window.addEventListener('message',e=>{
   if(!frame||e.source!==frame.contentWindow||e.origin!==new URL(frame.src).origin)return
   let data=e.data
   if(typeof data==='string'){try{data=JSON.parse(data)}catch{return}}
   if(!data||typeof data!=='object')return
   const event=String(data.event??data.type??data.key??'').toLowerCase().replace(/^player:/,'')
   if(event==='adstart'){advert=true;return}
   if(event==='adstop'||event==='adend'){advert=false;return}
   if(!['play','playing','pause','paused','time','timeupdate','currenttime','seek','seeked','seeking','viewprogress','kodik_player_time_update','ended'].includes(event))return
   if(advert)return
   const pos=[data.time,data.currentTime,data.data?.time,data.data?.currentTime,data.position,data.value,data.data].map(seconds).find(x=>x!==undefined)
   const paused=['pause','paused','ended'].includes(event)?true:['play','playing'].includes(event)?false:
     (typeof data.paused==='boolean'?data.paused:sample?.paused)
   if(pos===undefined&&!sample)return
   const next={pos:pos??sample.pos,at:Date.now(),paused:!!paused}
   const instant=!sample||sample.paused!==next.paused||Math.abs(sample.pos-next.pos)>1
   sample=next
   window.dispatchEvent(new CustomEvent('playerposition',{detail:instant}))
 })
 const allowed=/^(theatre\.stravers\.live|api\.datavex\.ws|[a-z0-9-]+\.obrut\.show|kodik(?:player)?\.(?:com|info))$/
 function voicesFor(type){
   const list=choices.filter(x=>x.type===type)
   kbVoice.replaceChildren(...list.map((x,i)=>new Option(x.translation&&x.translation!=='Не указано'?x.translation:'В плеере'+(list.length>1?' · '+(i+1):''),x.key)))
   kbVoice.disabled=list.length<2
 }
 kbPlayer.onchange=()=>voicesFor(kbPlayer.value)
 kbOpen.onclick=()=>post({kinobox:kbVoice.value})
 function open(s){
   if(key===s.kinobox&&frame?.isConnected)return true
   sample=null;advert=false;key=s.kinobox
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
 return {open,read,active:()=>!!key}
}
