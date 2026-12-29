import {randomUUID} from 'node:crypto'
import {library,stream} from './library.mjs'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {bookmarks} from './bookmarks.mjs'
const rooms=new Map()
http.createServer(async(req,res)=>{
 const {pathname:path,searchParams:q}=new URL(req.url,'http://localhost')
 const end=(code,msg='')=>{res.writeHead(code);res.end(msg)}
 try{
 if(path==='/ready')return end(204)
 if(path==='/ratings')return await bookmarks(req,res,end,true)
 if(path==='/bookmarks')return await bookmarks(req,res,end)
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
 if(file==='index.html')res.setHeader('X-Maria-Site','1')
 if(file==='sw.js'){
   res.setHeader('Cache-Control','no-cache')
   res.setHeader('Content-Type','application/javascript')
   return res.end((await readFile('public/sw.js','utf8')).replace('__RELEASE__',process.env.RENDER_GIT_COMMIT||'local-v1'))
 }
 const body=await readFile('public/'+file)
 if(/\.(html|js|css)$/.test(file))res.setHeader('Cache-Control','no-cache')
 res.setHeader('content-type',({html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp'})[file.split('.')[1]])
 return res.end(body)
 }
 const id=q.get('id')
 if(!/^[a-f0-9]{32}$/.test(id))return end(400)
 if(!rooms.has(id)){
 const tracks=(await library()).filter(x=>x.id===q.get('film'))
 if(!rooms.has(id))rooms.set(id,{clients:new Set(),chat:[],tracks,s:{url:tracks[0]?.url||'',name:tracks[0]?.voice||''}})
 }
 const room=rooms.get(id)
 const send=(data,clients=room.clients)=>{for(const client of clients)client.write('data: '+JSON.stringify(data)+'\n\n')}
 const audience=()=>send({people:[...room.clients].filter(c=>c.viewer).map(c=>({...c.viewer,stale:Date.now()-c.updated>7000}))})
 if(req.method==='GET'){
 res.viewerId=q.get('viewer')
 res.session=randomUUID()
 clearTimeout(room.timer)
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
 room.clients.add(res)
 send({session:res.session,s:room.s,tracks:room.tracks,chat:room.chat},[res])
 send({count:room.clients.size})
 res.on('close',()=>{
 room.clients.delete(res)
 audience();send({count:room.clients.size})
 if(!room.clients.size)room.timer=setTimeout(()=>rooms.delete(id),3600000)
 })
 return
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!room.clients.size)return end(400)
 let body=''
 for await(const chunk of req){body+=chunk;if(body.length>32000)return end(413)}
 const {user,msg,typing,replyId,url,name,voice,kinobox,viewer,session}=JSON.parse(body)
 if(typeof user!=='string')return end(400)
 const client=[...room.clients].find(c=>c.viewerId===user&&session===c.session)
 if(!client)return end(403)
 if(typeof typing==='boolean'){
 send({typing,user,n:client.viewer?.n});return end(204)
 }
 if(viewer&&client){
 client.updated=Date.now()
 client.viewer={user,n:String(viewer.n).slice(0,22),a:Number(viewer.a),pos:Number.isFinite(viewer.pos)?viewer.pos:null,mode:String(viewer.mode).slice(0,24)}
 audience();return end(204)
 }
 if(typeof msg==='string'){
 const original=room.chat.find(x=>x.id===replyId)
 const item={id:randomUUID(),n:client.viewer?.n,user,msg:msg.slice(0,500)}
 if(original)item.reply={n:original.n,user:original.user,msg:original.msg.slice(0,120)}
 room.chat.push(item);room.chat=room.chat.slice(-60);send({chat:[item]})
 }else{
 if(typeof kinobox==='string'&&/^[A-Z0-9_-]{1,24}:\d{1,3}$/.test(kinobox)){
 room.s={name:'Kinobox',url:'',kinobox}
 }else if(Number.isInteger(voice)){
 const track=room.tracks[voice]
 if(!track)return end(400)
 room.s={name:track.voice,url:track.url}
 }else if(typeof url==='string'){
 if(url&&!/^https?:\/\//i.test(url))return end(400)
 room.s={name:String(name).slice(0,150),url}
 }else return end(400)
 for(const c of room.clients)if(c.viewer)c.viewer.pos=null
 send({s:room.s,user})
 }
 end(204)
 }catch{end(path==='/search'?502:400)}
}).listen(process.env.PORT||3000,process.env.HOST||(process.env.RENDER?'0.0.0.0':'127.0.0.1'))
