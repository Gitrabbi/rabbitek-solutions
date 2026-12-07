const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function onRequestGet({request,env}){
 const q=new URL(request.url).searchParams;
 if(q.has("number")){const n=Number(q.get("number"));if(!Number.isSafeInteger(n)||n<1)return reply({error:"Invalid project"},400);const rows=await env.DB.prepare("SELECT id,channel,direction,subject,body,created_at FROM communications WHERE project_number=? ORDER BY created_at DESC,id DESC LIMIT 200").bind(n).all();return reply({records:rows.results})}
 const search=(q.get("search")||"").slice(0,150),page=Number(q.get("page")||1);if(!Number.isSafeInteger(page)||page<1||page>100000)return reply({error:"Invalid page"},400);
 const rows=await env.DB.prepare("SELECT c.id,c.name,c.industry,t.id AS contact_id,t.name AS contact,t.email,t.phone,(SELECT COUNT(*) FROM project_briefs p WHERE p.contact_id=t.id) AS projects FROM companies c JOIN contacts t ON t.company_id=c.id WHERE instr(lower(c.name||' '||t.name||' '||t.email),lower(?))>0 OR ?='' ORDER BY c.name,t.id LIMIT 26 OFFSET ?").bind(search,search,(page-1)*25).all();return reply({customers:rows.results.slice(0,25),more:rows.results.length>25});
}
export async function onRequestPost({request,env}){
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Invalid origin"},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({error:"Missing body"},400);const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>40000){await reader.cancel();return reply({error:"Request too large"},413)}chunks.push(value)}
 const b=JSON.parse(await new Blob(chunks).text());const field=(k,max=1000)=>{const v=b[k]??"";if(typeof v!=="string"||v.length>max)throw Error("Invalid field");return v.trim()};
 if(b.action==="record"){
 const n=b.number,channel=field("channel"),direction=field("direction"),subject=field("subject"),body=field("body",10000);
 if(!Number.isSafeInteger(n)||n<1||!["internal_note","email","phone","whatsapp","meeting","other"].includes(channel)||!["inbound","outbound"].includes(direction)||!body)return reply({error:"Complete record fields"},400);
 const result=await env.DB.prepare("INSERT INTO communications(id,project_number,channel,direction,subject,body) SELECT ?,number,?,?,?,? FROM project_briefs WHERE number=?").bind(crypto.randomUUID(),channel,channel==="internal_note"?"inbound":direction,subject,body,n).run();return result.meta.changes?reply({ok:true}):reply({error:"Project not found"},404);
 }
 if(b.action!=="create")return reply({error:"Invalid action"},400);
 const id=field("id"),company=field("company"),name=field("name"),email=field("email"),project=field("project"),type=field("type"),phone=field("phone"),problem=field("problem",10000),goals=field("goals",10000),industry=field("industry"),contactId=field("contactId");
 if(!/^[0-9a-f-]{36}$/i.test(id)||b.consent!==true||!project||!problem||!goals||!["Website","E-commerce","Custom software","AI & automation","Data analytics","Mobile application","Digital growth","Other / unsure"].includes(type))return reply({error:"Complete required fields and confirm permission"},400);
 let c=crypto.randomUUID(),t=crypto.randomUUID(),customer={company,name,email,phone,industry};const statements=[];
 if(contactId){const existing=await env.DB.prepare("SELECT c.id AS company_id,c.name AS company,c.industry,t.id AS contact_id,t.name,t.email,t.phone FROM contacts t JOIN companies c ON c.id=t.company_id WHERE t.id=?").bind(contactId).first();if(!existing)return reply({error:"Customer not found"},404);c=existing.company_id;t=existing.contact_id;customer={company:existing.company,name:existing.name,email:existing.email,phone:existing.phone,industry:existing.industry}}
 else{if(!company||!name)return reply({error:"Enter company and contact name"},400);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply({error:"Email field is invalid; leave blank if phone is supplied"},400);if(!email&&!phone)return reply({error:"Enter at least a phone number or email"},400);statements.push(env.DB.prepare("INSERT INTO companies(id,name,industry) VALUES(?,?,?)").bind(c,company,industry),env.DB.prepare("INSERT INTO contacts(id,company_id,name,email,phone) VALUES(?,?,?,?,?)").bind(t,c,name,email,phone))}
 const payload=JSON.stringify({...customer,project,type,problem,goals,source:"Manual registration"});
 const prior=await env.DB.prepare("SELECT number,requirements FROM project_briefs WHERE submission_id=?").bind(id).first();if(prior)return prior.requirements===payload?reply({number:prior.number}):reply({error:"Submission already used"},409);
 statements.push(env.DB.prepare("INSERT INTO project_briefs(submission_id,company_id,contact_id,project_name,project_type,requirements) VALUES(?,?,?,?,?,?)").bind(id,c,t,project,type,payload));await env.DB.batch(statements);const row=await env.DB.prepare("SELECT number FROM project_briefs WHERE submission_id=?").bind(id).first();return reply({number:row.number},201);
 }catch(e){console.error("CRM save failed",e instanceof Error?e.message:"Unknown error");return reply({error:"Unable to save record. Check Cloudflare function logs for the database error."},500)}
}
