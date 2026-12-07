const statuses=["new_submission","under_review","consultation_scheduled","requirements_confirmed","proposal_prepared","proposal_sent","approved","in_development","testing","delivered","maintenance","declined","cancelled"];
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const ref=p=>"RTK-"+p.created_at.slice(0,4)+"-"+String(p.number).padStart(4,"0");
export async function onRequestGet({request,env}){
 const q=new URL(request.url).searchParams;
 if(q.has("number")){
 const n=Number(q.get("number"));if(!Number.isSafeInteger(n)||n<1)return reply({error:"Invalid project"},400);
 const p=await env.DB.prepare("SELECT p.*,c.name AS company,c.industry,c.background,c.location,c.website,t.name AS contact_name,t.email,t.phone,t.designation FROM project_briefs p JOIN companies c ON c.id=p.company_id JOIN contacts t ON t.id=p.contact_id WHERE p.number=?").bind(n).first();
 if(!p)return reply({error:"Project not found"},404);
 const history=await env.DB.prepare("SELECT previous_status,new_status,created_at FROM project_status_history WHERE project_number=? ORDER BY id DESC").bind(n).all();
 return reply({project:{...p,reference:ref(p),requirements:JSON.parse(p.requirements)},history:history.results});
 }
 const page=Math.max(1,Math.min(100000,Number(q.get("page"))||1));if(!Number.isInteger(page))return reply({error:"Invalid page"},400);
 const status=q.get("status")||"",search=(q.get("search")||"").trim().slice(0,150);
 if(status&&!statuses.includes(status))return reply({error:"Invalid status"},400);
 const where=" WHERE (?='' OR p.status=?) AND (?='' OR instr(lower(p.project_name||' '||c.name||' '||p.project_type||' RTK-'||substr(p.created_at,1,4)||'-'||printf('%04d',p.number)),lower(?))>0)";
 const base=" FROM project_briefs p JOIN companies c ON c.id=p.company_id";
 const args=[status,status,search,search];
 const total=await env.DB.prepare("SELECT COUNT(*) AS n"+base+where).bind(...args).first();
 const rows=await env.DB.prepare("SELECT p.number,p.project_name,p.project_type,p.status,p.created_at,c.name AS company"+base+where+" ORDER BY p.number DESC LIMIT 25 OFFSET ?").bind(...args,(page-1)*25).all();
 return reply({projects:rows.results.map(p=>({...p,reference:ref(p)})),total:total.n,page});
}
export async function onRequestPatch({request,env}){
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Invalid origin"},403);
 const raw=await request.text();if(raw.length>2048)return reply({error:"Invalid request"},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)}
 if(!b||!Number.isSafeInteger(b.number)||b.number<1||!statuses.includes(b.status)||!statuses.includes(b.previous))return reply({error:"Invalid status update"},400);
 const result=await env.DB.prepare("UPDATE project_briefs SET status=? WHERE number=? AND status=?").bind(b.status,b.number,b.previous).run();
 if(!result.meta.changes)return reply({error:"Project changed. Reload and retry."},409);
 return reply({ok:true});
}
