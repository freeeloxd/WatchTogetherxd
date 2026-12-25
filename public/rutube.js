function setupRutube(post,getState){
 const origin='https://rutube.ru'
 const parse=url=>/^https?:\/\/(?:www\.)?rutube\.ru\/(?:video|shorts|play\/embed)\/([a-f0-9]{32})(?:[/?#]|$)/i.exec(url)?.[1]
 let frame,id,ready,playing,ad,time,last,timeout
 function choose(key,name){
   post({url:origin+'/play/embed/'+key,name})
 }
 function link(url){
   const key=parse(url)
   if(key)choose(key,'Видео RUTUBE')
   return !!key
 }
 function open(s){
   const key=parse(s.url)
   remote.hidden=!key;deck.hidden=!!key
   if(key)other.open=false
   if(key===id)return !!key
   clearTimeout(timeout);remote.replaceChildren();id=key;frame=null
   if(!key)return false
   ready=playing=ad=false;time=last=0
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
   const d=msg?.data||{},now=Date.now()
   switch(msg?.type){
     case 'player:ready':ready=true;drift.textContent="";break
     case 'player:adStart':ad=true;drift.textContent='Реклама';break
     case 'player:adEnd':ad=false;drift.textContent="";break
     case 'player:error':ready=false;drift.textContent='Ошибка RUTUBE. Выберите другой ролик.';break
     case 'player:currentTime':
       if(ad||!Number.isFinite(d.time))return
       time=d.time;last=now
       break
     case 'player:changeState':
       if(!ready||ad||!['playing','paused','stopped'].includes(d.state))return
       playing=d.state==='playing'
       break
   }
 })
 return {open,link,read:()=>ready&&!ad&&last&&(!playing||Date.now()-last<5000)?{pos:time,mode:playing?'Смотрит':'Пауза'}:{mode:ad?'Реклама':'Нет данных'},active:()=>!!frame}
}
