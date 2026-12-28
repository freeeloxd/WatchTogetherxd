// Each browser retains a replica, including deletions, across server restarts.
const shelves=new Map(), scores=new Map()
export async function bookmarks(req,res,end,rating=false){
 const records=rating?scores:shelves
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return end(400)
 let body=''
 req.setEncoding('utf8')
 for await(const part of req){body+=part;if(body.length>512000)return end(413)}
 const {scope,items}=JSON.parse(body)
 if(scope!=='site'||!Array.isArray(items)||items.length>1000)return end(400)
 const list=new Map(records)
 for(const m of items){
   if(!/^\d{5,12}$/.test(m?.id)||typeof m.id!=='string'||!Number.isSafeInteger(m.at)||m.at>Date.now()+300000)return end(400)
   if(![0,1].includes(m.slot)||(rating&&!m.deleted&&(!Number.isFinite(m.score)||!Number.isInteger(m.score*2)||m.score<1||m.score>10)))return end(400)
   const recordKey=m.id+':'+m.slot
   const prev=list.get(recordKey)
   if(prev&&(prev.at>m.at||prev.at===m.at&&(prev.deleted||!m.deleted)))continue
   const {id,at}=m
   const base={id,at,slot:m.slot}
   list.set(recordKey,m.deleted?{...base,deleted:true}:{...base,...(rating?{score:m.score}:{}),n:String(m.n).slice(0,140),c:[0,1,2,3].includes(m.c)?m.c:0,
     r:String(m.r||'').slice(0,6),y:String(m.y||'').slice(0,16),
     p:m.p==='/'+id+'.webp'?m.p:'https://images.metahub.space/poster/small/tt'+id+'/img'})
 }
 if(list.size>1000)return end(413)
 records.clear()
 for(const [id,item] of list)records.set(id,item)
 res.setHeader('Content-Type','application/json; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 end(200,JSON.stringify([...list.values()]))
}
