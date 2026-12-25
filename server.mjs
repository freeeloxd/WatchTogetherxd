import {library,stream} from './library.mjs'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
const rooms=new Map()
function position(s){return s.t+(s.play?(Date.now()-s.at)/1000:0)}
http.createServer(async(req,res)=>{
 const {pathname:path,searchParams:q}=new URL(req.url,'http://localhost')
 const end=(code,msg='')=>{res.writeHead(code);res.end(msg)}
 try{
 if(path.startsWith('/media/'))return await stream(req,res,path)
 if(path==='/library')return end(200,JSON.stringify(await library()))
 if(path==='/rutube'){
 const term=(q.get('q')||'').trim().slice(0,120)
 if(!term)return end(400)
 const response=await fetch('https://rutube.ru/api/search/video/?query='+encodeURIComponent(term)+'&format=json',{signal:AbortSignal.timeout(10000)})
 if(!response.ok)return end(502)
 const {results}=await response.json()
 const clips=results.filter(m=>/^[a-f0-9]{32}$/.test(m.id)&&!m.is_deleted&&m.is_public!==false)
 .map(m=>({id:m.id,title:m.title,channel:m.author?.name,seconds:Number(m.duration)||0,image:m.thumbnail_url}))
 res.setHeader('content-type','application/json')
 return end(200,JSON.stringify(clips))
 }
 if(path==='/search'){
 const term=encodeURIComponent((q.get('q')||'').slice(0,100))
 const list=await Promise.all(['movie','series'].map(async(type,c)=>{
 const response=await fetch('https://v3-cinemeta.strem.io/catalog/'+type+'/top/search='+term+'.json',{signal:AbortSignal.timeout(6000)})
 return (await response.json()).metas.filter(m=>/^tt\d+$/.test(m.id)).map(m=>({id:m.id.slice(2),n:m.name,c,y:m.releaseInfo,r:m.imdbRating,p:'https://images.metahub.space/poster/small/'+m.id+'/img'}))
 }))
 return end(200,JSON.stringify(list.flat()))
 }
 if(path!='/room'){
 const file=path==='/'?'index.html':path.slice(1)
 if(!/^[\w-]+\.(html|css|js|jpg|webp)$/.test(file))return end(404)
 const body=await readFile('public/'+file)
 res.setHeader('content-type',({html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp'})[file.split('.')[1]])
 return res.end(body)
 }
 const id=q.get('id')
 if(!/^[a-f0-9]{32}$/.test(id))return end(400)
 if(!rooms.has(id)){
 const tracks=(await library()).filter(x=>x.id===q.get('film'))
 if(!rooms.has(id))rooms.set(id,{clients:new Set(),chat:[],tracks,s:{t:0,play:false,url:tracks[0]?.url||'',name:tracks[0]?.voice||''}})
 }
 const room=rooms.get(id)
 const send=(data,clients=room.clients)=>{for(const client of clients)client.write('data: '+JSON.stringify(data)+'\n\n')}
 const audience=()=>send({people:[...room.clients].filter(c=>c.viewer).map(c=>({...c.viewer,stale:Date.now()-c.updated>7000}))})
 if(req.method==='GET'){
 res.viewerId=q.get('viewer')
 clearTimeout(room.timer)
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
 room.clients.add(res)
 send({s:{...room.s,t:position(room.s)},tracks:room.tracks,chat:room.chat},[res])
 send({count:room.clients.size})
 const timer=setInterval(()=>send({tick:position(room.s)},[res]),2000)
 res.on('close',()=>{
 clearInterval(timer);room.clients.delete(res);audience();send({count:room.clients.size})
 if(!room.clients.size)room.timer=setTimeout(()=>rooms.delete(id),3600000)
 })
 return
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!room.clients.size)return end(400)
 let body=''
 for await(const chunk of req){body+=chunk;if(body.length>6000)return end(413)}
 const {user,msg,url,name,t,play,voice,sync,kinobox,cue,viewer}=JSON.parse(body)
 if(typeof user!=='string')return end(400)
 const client=[...room.clients].find(c=>c.viewerId===user)
 if(viewer&&client){
 client.updated=Date.now()
 client.viewer={user,n:String(viewer.n).slice(0,22),a:Number(viewer.a),pos:Number.isFinite(viewer.pos)?viewer.pos:null,mode:String(viewer.mode).slice(0,24)}
 audience();return end(204)
 }
 if(room.s.kinobox&&typeof cue==='string'&&/^\d{1,3}:[0-5]\d$/.test(cue))send({cue,ms:10000})
 else if(sync===true)send({tick:position(room.s),force:true})
 else if(typeof msg==='string'){
 const item={n:client?.viewer?.n,user:user.slice(0,40),msg:msg.slice(0,500)}
 room.chat.push(item);room.chat=room.chat.slice(-60);send({chat:[item]})
 }else{
 if(typeof kinobox==='string'&&/^[A-Z0-9_-]{1,24}:\d{1,3}$/.test(kinobox)){
 room.s={name:'Kinobox',url:'',kinobox,t:0,play:false}
 }else if(Number.isInteger(voice)){
 const track=room.tracks[voice]
 if(!track)return end(400)
 const keep=room.tracks.some(x=>x.url===room.s.url)
 room.s={name:track.voice,url:track.url,t:keep?position(room.s):0,play:keep&&room.s.play,at:Date.now()}
 }else if(typeof url==='string'){
 if(url&&!/^https?:\/\//i.test(url))return end(400)
 room.s={name:String(name).slice(0,150),url,t:0,play:false}
 }else if(Number.isFinite(t)&&t>=0)Object.assign(room.s,{t,play:!!play,at:Date.now()})
 else return end(400)
 send({s:room.s,user})
 }
 end(204)
 }catch{end(path==='/search'?502:400)}
}).listen(process.env.PORT||3000,process.env.HOST||(process.env.RENDER?'0.0.0.0':'127.0.0.1'))
