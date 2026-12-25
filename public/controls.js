function setupControls(v){
 const time=t=>new Date((Number.isFinite(t)?t:0)*1000).toISOString().slice(t>=3600?11:14,19)
 function paint(){
 const length=Number.isFinite(v.duration)?v.duration:0
 timeline.max=length||1
 timeline.value=v.currentTime
 clockText.textContent=time(v.currentTime)+' / '+time(length)
 pauseBtn.textContent=v.paused?'▶':'Ⅱ'
 centerPlay.hidden=!v.paused||!v.readyState
 deck.classList.toggle('running',!v.paused)
 muteBtn.textContent=v.muted?'Вкл.':'Звук'
 volume.value=v.muted?0:v.volume
 }
 for(const evt of ['timeupdate','durationchange','loadeddata','play','pause','volumechange','emptied'])v.addEventListener(evt,paint)
 paint()
 function togglePlay(){
 if(!v.readyState)return
 if(v.paused)v.play().catch(()=>{})
 else v.pause()
 }
 v.onclick=centerPlay.onclick=pauseBtn.onclick=togglePlay
 timeline.oninput=()=>clockText.textContent=time(+timeline.value)+' / '+time(v.duration)
 timeline.onchange=()=>v.currentTime=+timeline.value
 backBtn.onclick=()=>v.currentTime=Math.max(0,v.currentTime-10)
 nextBtn.onclick=()=>v.currentTime+=10
 volume.oninput=()=>{v.muted=false;v.volume=+volume.value}
 muteBtn.onclick=()=>v.muted=!v.muted
 expandBtn.onclick=()=>document.fullscreenElement?document.exitFullscreen():deck.requestFullscreen?deck.requestFullscreen():v.webkitEnterFullscreen?.()
 document.addEventListener('keydown',e=>{
 if(e.target.closest('input,button,select')||e.metaKey||e.ctrlKey)return
 const action={Space:togglePlay,ArrowLeft:backBtn.onclick,ArrowRight:nextBtn.onclick,KeyF:expandBtn.onclick,KeyM:muteBtn.onclick}[e.code]
 if(action){e.preventDefault();action()}
 })
}
