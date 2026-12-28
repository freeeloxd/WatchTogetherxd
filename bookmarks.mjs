// Each browser retains a replica, including deletions, across server restarts.
const shelves=new Map(), scores=new Map()
export async function bookmarks(req,res,end,rating=false){
 const lists=rating?scores:shelves
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return end(400)
 let body=''
 for await(const part of req){body+=part;if(body.length>512000)return end(413)}
 const {key,items}=JSON.parse(body)
 if(!/^[a-f0-9]{32}$/.test(key)||!Array.isArray(items)||items.length>1000)return end(400)
 const list=new Map(lists.get(key))
 for(const m of items){
   if(!/^\d{5,12}$/.test(m?.id)||typeof m.id!=='string'||!Number.isSafeInteger(m.at)||m.at>Date.now()+300000)return end(400)
   if(rating&&(![0,1].includes(m.slot)||(!m.deleted&&(!Number.isInteger(m.score)||m.score<1||m.score>10))))return end(400)
   const recordKey=rating?m.id+':'+m.slot:m.id
   const prev=list.get(recordKey)
   if(prev&&(prev.at>m.at||prev.at===m.at&&(prev.deleted||!m.deleted)))continue
   const {id,at}=m
   const base=rating?{id,at,slot:m.slot}:{id,at}
   list.set(recordKey,m.deleted?{...base,deleted:true}:{...base,...(rating?{score:m.score}:{}),n:String(m.n).slice(0,140),c:[0,1,2,3].includes(m.c)?m.c:0,
     r:String(m.r||'').slice(0,6),y:String(m.y||'').slice(0,16),
     p:m.p==='/'+id+'.webp'?m.p:'https://images.metahub.space/poster/small/tt'+id+'/img'})
 }
 if(list.size>1000)return end(413)
 lists.delete(key)
 if(lists.size>=500)lists.delete(lists.keys().next().value)
 lists.set(key,list)
 res.setHeader('Cache-Control','no-store')
 end(200,JSON.stringify([...list.values()]))
}
