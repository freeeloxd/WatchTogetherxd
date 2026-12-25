function setupRutube(post,getState){
 const origin='https://rutube.ru'
 const parse=url=>/^https?:\/\/(?:www\.)?rutube\.ru\/(?:video|shorts|play\/embed)\/([a-f0-9]{32})(?:[/?#]|$)/i.exec(url)?.[1]
 let frame,id,ready,playing,ad,time,last,ignore,timeout
 function choose(key,name){
   post({url:origin+'/play/embed/'+key,name})
 }
 function link(url){
   const key=parse(url)
   if(key)choose(key,'Видео RUTUBE')
   return !!key
 }
 function command(type,data={}){
   frame.contentWindow.postMessage(JSON.stringify({type:'player:'+type,data}),origin)
 }
 function align(t,force=false){
   if(!ready||ad)return
   const play=getState().play
   if(force||Math.abs(time-t)>1.25){
     ignore=Date.now()+1400
     command('setCurrentTime',{time:t})
     drift.textContent='Сверяем позицию…'
   }else drift.textContent=playing===play?'● В синхроне':'Нажмите ▶ в плеере'
   if(playing!==play)command(play?'play':'pause')
 }
 function open(s){
   const key=parse(s.url)
   remote.hidden=!key;deck.hidden=!!key
   if(key)other.open=false
   if(key===id){if(key)align(s.t,true);return !!key}
   clearTimeout(timeout);remote.replaceChildren();id=key;frame=null
   if(!key)return false
   ready=playing=ad=false;time=last=ignore=0
   frame=document.createElement('iframe')
   frame.title=s.name;frame.allow='autoplay; fullscreen; picture-in-picture'
   frame.src=origin+'/play/embed/'+key
   const caption=document.createElement('p');caption.textContent=s.name
   remote.append(frame,caption)
   drift.textContent='Подключение RUTUBE…'
   timeout=setTimeout(()=>{if(!ready)drift.textContent='Нет ответа RUTUBE. Попробуйте другое видео.'},15000)
   return true
 }
 window.addEventListener('message',e=>{
   if(!frame||e.origin!==origin||e.source!==frame.contentWindow)return
   let msg=e.data
   if(typeof msg==='string'){try{msg=JSON.parse(msg)}catch{return}}
   const d=msg?.data||{},s=getState(),now=Date.now()
   switch(msg?.type){
     case 'player:ready':ready=true;align(s.t);break
     case 'player:adStart':ad=true;drift.textContent='Реклама · синхронизация после показа';break
     case 'player:adEnd':ad=false;align(s.t,true);break
     case 'player:error':ready=false;drift.textContent='Ошибка RUTUBE. Выберите другой ролик.';break
     case 'player:currentTime':
       if(ad||!Number.isFinite(d.time))return
       const jump=last&&Math.abs(d.time-time-(playing?(now-last)/1000:0))>1.5
       time=d.time;last=now
       if(ready&&jump&&now>ignore&&Math.abs(time-s.t)>1)post({t:time,play:playing})
       break
     case 'player:changeState':
       if(!ready||ad||!['playing','paused','stopped'].includes(d.state))return
       playing=d.state==='playing'
       if(playing!==s.play)post({play:playing,t:d.state==='stopped'?0:time})
       break
   }
 })
 return {align,open,link,read:()=>ready&&!ad&&last&&(!playing||Date.now()-last<5000)?{pos:time,mode:playing?'Смотрит':'Пауза'}:{mode:ad?'Реклама':'Нет данных'},active:()=>!!frame}
}
