function setupRatings(openFilm,current){
 const labels=['Александр','Мария']
 const hint='Обе оценки видны всем посетителям сайта.'
 const status=document.getElementById('scoreStatus')
 const summary=document.getElementById('summary')
 const panel=document.getElementById('scoreEditor')
 const dialog=panel.closest('dialog')
 const buttons=[]
 const {records,change,sync}=siteCollection('ratings',()=>{
   if(!journal.hidden)draw()
   if(dialog.open)edit()
 },online=>{
   status.textContent=online?hint:'Оценки на устройстве. Повторяем подключение…'
   panel.querySelector('small').textContent=online?'из 10':'Сохранено в браузере'
 })
 function rate(slot,score){
   const {id,n,p,y,c,r}=current(),k=id+':'+slot,prev=records.get(k)
   const at=Math.max(Date.now(),(prev?.at||0)+1)
   change([prev?.score===score?{id,slot,at,deleted:true}:{id,n,p,y,c,r,at,slot,score}])
 }
 function tint(node,value){
   node.style.setProperty('--hue',String(138*(value-1)/9))
   node.classList.add('scoreTint')
 }
 function hideTouch(){
   panel.querySelectorAll('.touchOpen').forEach(cell=>cell.classList.remove('touchOpen'))
 }
 dialog.addEventListener('close',hideTouch)
 document.addEventListener('pointerdown',e=>{
   if(!e.target.closest('.touchOpen'))hideTouch()
 })
 labels.forEach((name,slot)=>{
   const row=document.createElement('div')
   const caption=document.createElement('span')
   caption.textContent=name
   row.append(caption)
   for(let score=1;score<=10;score++){
     const cell=document.createElement('span')
     cell.className='scoreCell'
     row.append(cell)
     function option(value){
       const button=document.createElement('button')
       button.type='button'
       button.textContent=value
       button.setAttribute('aria-label',name+' · '+value+' из 10')
       tint(button,value)
       button.onclick=()=>{hideTouch();rate(slot,value)}
       buttons.push({button,slot,score:value})
       cell.append(button)
       return button
     }
     const whole=option(score)
     if(score===10)continue
     const half=option(score+0.5)
     half.classList.add('halfScore')
     let timer,held=false
     whole.addEventListener('pointerdown',e=>{
       held=false
       if(e.pointerType!=='touch')return
       timer=setTimeout(()=>{held=true;cell.classList.add('touchOpen')},380)
     })
     for(const event of ['pointerup','pointercancel','pointerleave']){
       whole.addEventListener(event,()=>clearTimeout(timer))
     }
     whole.addEventListener('contextmenu',e=>e.preventDefault())
     whole.addEventListener('click',e=>{
       if(held&&e.detail){held=false;e.stopImmediatePropagation()}
     },true)
   }
   panel.append(row)
 })
 function edit(){
   if(!dialog.open)sync()
   labels.forEach((name,slot)=>{
     const selected=records.get(current().id+':'+slot)?.score
     const caption=panel.children[slot+1].firstElementChild
     caption.textContent=name
     if(selected){
       const value=document.createElement('b')
       value.textContent=selected
       tint(value,selected)
       caption.append(value)
     }
   })
   for(const {button,slot,score} of buttons){
     const selected=records.get(current().id+':'+slot)?.score
     button.setAttribute('aria-pressed',selected===score)
     if(Number.isInteger(score)){
       const fractional=selected===score+0.5
       button.classList.toggle('hasHalf',fractional)
       tint(button,fractional?selected:score)
     }
   }
 }
 function draw(){
   const films=new Map()
   for(const m of [...records.values()].sort((a,b)=>b.at-a.at)){
     if(!m.deleted&&!films.has(m.id))films.set(m.id,m)
   }
   const norm=s=>s.toLowerCase().replaceAll('ё','е')
   const q=norm(query.value.trim())
   reviews.replaceChildren()
   let both=0,same=0
   for(const m of films.values()){
     const [a,b]=labels.map((_,i)=>records.get(m.id+':'+i)?.score)
     if(a&&b){both++;if(a===b)same++}
     if(!norm(m.n).includes(q))continue
     const card=document.createElement('button')
     card.className='review'
     card.innerHTML='<img loading="lazy" alt=""><span><small></small><strong></strong><span class="votes"><span>Александр <b></b></span><span>Мария <b></b></span></span><span class="average"></span></span>'
     card.querySelector('img').src=m.p
     card.querySelector('small').textContent=[m.y,types[m.c]].filter(Boolean).join(' · ')
     card.querySelector('strong').textContent=m.n
     card.querySelectorAll('b').forEach((el,i)=>{
       const value=[a,b][i]
       el.textContent=value||'—'
       if(value)tint(el,value)
     })
     card.querySelector('.average').textContent=a&&b?'★ '+((a+b)/2).toLocaleString('ru')+' вместе'+(a===b?'  ·  Совпали ♡':''):'Ждём вторую оценку'
     if(a&&b)tint(card.querySelector('.average'),(a+b)/2)
     card.onclick=()=>openFilm(m)
     reviews.append(card)
   }
   summary.textContent=films.size?'Всего: '+films.size+'   ·   Оценили оба: '+both+'   ·   Совпадений: '+same:'Выберите фильм в каталоге и поставьте оценки в его карточке.'
   if(!reviews.childElementCount){
     const empty=document.createElement('div')
     empty.className='journalEmpty'
     empty.textContent=films.size?'По этому запросу ничего не найдено.':'Здесь появятся ваши фильмы'
     if(!films.size){
       empty.insertAdjacentHTML('afterbegin',icon('pair'))
       const link=document.createElement('button')
       link.textContent='Перейти в каталог →'
       link.onclick=()=>addScore.click()
       empty.append(link)
     }
     reviews.append(empty)
   }
 }
 status.textContent=hint
 return {draw,edit,sync}
}
