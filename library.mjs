import {readdir, stat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {join} from 'node:path'
const root=process.env.MEDIA_DIR||'media'
export async function library(){
 const files=await readdir(root,{withFileTypes:true})
 return files.filter(f=>f.isFile()).flatMap(({name})=>{
 const m=/^(?:tt)?(\d{7,10})(?:__(.+))?\.(mp4|webm)$/i.exec(name)
 return m?[{id:m[1],voice:m[2]||'Основная',url:'/media/'+encodeURIComponent(name)}]:[]
 }).sort((a,b)=>a.voice.localeCompare(b.voice,'ru'))
}
export async function stream(req,res,path){
 if(!(await library()).some(x=>x.url===path)){res.writeHead(404);return res.end()}
 const file=join(root,decodeURIComponent(path.slice(7)))
 const {size}=await stat(file)
 let start=0,end=size-1
 const range=req.headers.range
 if(range){
 const m=/^bytes=(\d*)-(\d*)$/.exec(range)
 if(m){
 start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))
 if(m[1]&&m[2])end=Math.min(end,Number(m[2]))
 }
 if(!m||start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
 res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)
 }
 res.writeHead(range?206:200,{'Content-Type':/mp4$/i.test(file)?'video/mp4':'video/webm','Accept-Ranges':'bytes','Content-Length':end-start+1})
 if(req.method==='HEAD'||!size)return res.end()
 const input=createReadStream(file,{start,end})
 res.on('close',()=>input.destroy())
 input.on('error',()=>res.destroy()).pipe(res)
}
