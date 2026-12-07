const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function onRequestGet({request,env}){
 const n=Number(new URL(request.url).searchParams.get("number"));if(!Number.isSafeInteger(n)||n<1)return reply({error:"Invalid project"},400);
 const rows=await env.DB.prepare("SELECT * FROM project_proposals WHERE project_number=? ORDER BY created_at DESC,id DESC").bind(n).all();
 return reply({proposals:rows.results.map(p=>({...p,items:JSON.parse(p.items)}))});
}
export async function onRequestPost({request,env}){
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Invalid origin"},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({error:"Missing body"},400);let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>50000){await reader.cancel();return reply({error:"Request too large"},413)}chunks.push(value)}
 const b=JSON.parse(await new Blob(chunks).text());const n=b.number;if(!Number.isSafeInteger(n)||n<1)return reply({error:"Invalid project"},400);
 if(b.action==="status"){
 const transitions={draft:["sent"],sent:["accepted","declined"]};if(!transitions[b.previous]?.includes(b.status))return reply({error:"Invalid status transition"},400);
 const x=await env.DB.prepare("UPDATE project_proposals SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND project_number=? AND status=?").bind(b.status,b.id,n,b.previous).run();return x.meta.changes?reply({ok:true}):reply({error:"Proposal changed or not found"},409);
 }
 if(b.action!=="save")return reply({error:"Invalid action"},400);
 const field=(k,max)=>{const v=b[k];if(typeof v!=="string"||v.length>max)throw Error();return v.trim()};
 const title=field("title",200),scope=field("scope",10000),terms=field("terms",5000),timeline=field("timeline",500);
 if(!title||!scope||!Array.isArray(b.items)||!b.items.length||b.items.length>50)return reply({error:"Complete title, scope and items"},400);
 let total=0;const items=b.items.map(i=>{if(typeof i.description!=="string"||!i.description.trim()||i.description.length>500||!Number.isSafeInteger(i.quantity)||i.quantity<1||i.quantity>10000||!Number.isSafeInteger(i.unit_minor)||i.unit_minor<0||i.unit_minor>1000000000)throw Error();total+=i.quantity*i.unit_minor;return {description:i.description.trim(),quantity:i.quantity,unit_minor:i.unit_minor}});if(!Number.isSafeInteger(total)||total>1000000000000)throw Error();
 const id=field("id",36);if(!/^[0-9a-f-]{36}$/i.test(id))throw Error();
 const existing=await env.DB.prepare("SELECT status FROM project_proposals WHERE id=? AND project_number=?").bind(id,n).first();
 if(existing){const x=await env.DB.prepare("UPDATE project_proposals SET title=?,scope=?,items=?,total_minor=?,terms=?,timeline=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND project_number=? AND status='draft'").bind(title,scope,JSON.stringify(items),total,terms,timeline,id,n).run();if(!x.meta.changes)return reply({error:"Only drafts can be edited"},409)}
 else{await env.DB.prepare("INSERT INTO project_proposals(id,project_number,title,scope,items,total_minor,terms,timeline) VALUES(?,?,?,?,?,?,?,?)").bind(id,n,title,scope,JSON.stringify(items),total,terms,timeline).run()}
 return reply({ok:true,id});
 }catch{return reply({error:"Unable to save proposal. Check fields."},400)}
}
