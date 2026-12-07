export async function onRequestGet({env,data}){
 const counts=await env.DB.prepare("SELECT status,COUNT(*) AS count FROM project_briefs GROUP BY status").all();
 const recent=await env.DB.prepare("SELECT p.number,p.project_name,p.project_type,p.status,p.created_at,c.name AS company FROM project_briefs p JOIN companies c ON c.id=p.company_id ORDER BY p.number DESC LIMIT 50").all();
 return Response.json({staff:data.staff,counts:counts.results,projects:recent.results.map(p=>({...p,reference:"RTK-"+p.created_at.slice(0,4)+"-"+String(p.number).padStart(4,"0")}))});
}