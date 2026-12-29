// Only the public interface is cached. Never intercept API calls or media streams.
const prefix='maria-shell-'
const version='__RELEASE__'
const cacheName=prefix+version
const root=new URL('/',self.location).href
const localFile=/^\/[\w-]+\.(js|css)$/
const poster=/^\/(?:hero|\d+)\.(jpg|webp)$/
const marker='data-maria-shell'
async function installShell(){
 const cache=await caches.open(cacheName)
 const response=await fetch(root,{cache:'no-store'})
 const html=await response.text()
 if(!response.ok||!html.includes(marker))throw Error('Site is not ready')
 const files=new Set()
 const fallback=html.replace(/(src|href)="(\/[^"]+)"/g,(attr,name,path)=>{
   const url=new URL(path,root)
   if(url.origin!==self.location.origin||!localFile.test(url.pathname))return attr
   files.add(url.href)
   url.searchParams.set('shell',version)
   return name+'="'+url.pathname+url.search+'"'
 }).replace(marker+'="live"',marker+'="cached"')
 await cache.addAll([...files].map(url=>new Request(url,{cache:'reload'})))
 await cache.put(root,new Response(fallback,{headers:{'Content-Type':'text/html; charset=utf-8'}}))
}
self.addEventListener('install',e=>e.waitUntil(installShell()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
async function navigate(request){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),3500)
 try{
   const response=await fetch(request,{signal:controller.signal})
   if(response.ok&&response.headers.get('X-Maria-Site')==='1')return response
   return await caches.match(root,{cacheName})||response
 }catch(error){
   const fallback=await caches.match(root,{cacheName})
   if(fallback)return fallback
   throw error
 }finally{clearTimeout(timer)}
}
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==self.location.origin)return
 if(req.mode==='navigate'&&['/','/index.html'].includes(url.pathname)){
   e.respondWith(navigate(req))
 }else if(localFile.test(url.pathname)&&url.searchParams.get('shell')===version){
   url.searchParams.delete('shell')
   e.respondWith(caches.match(url.href,{cacheName}).then(hit=>hit||fetch(req)))
 }else if(req.destination==='image'&&poster.test(url.pathname)&&!url.search){
   e.respondWith((async()=>{
     const hit=await caches.match(req,{cacheName})
     if(hit)return hit
     const response=await fetch(req)
     if(response.ok&&response.headers.get('Content-Type')?.startsWith('image/')){
       const copy=response.clone()
       e.waitUntil(caches.open(cacheName).then(cache=>cache.put(req,copy)).catch(()=>{}))
     }
     return response
   })())
 }
})
