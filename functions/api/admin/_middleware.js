export async function onRequest(ctx){
 const {request,env}=ctx;const deny=status=>Response.json({error:"Administrator access required"},{status,headers:{"Cache-Control":"no-store"}});
 if(!env.DB||!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD)return deny(503);
 try{
 const token=(request.headers.get("Cookie")||"").match(/(?:^|;\s*)__Host-rtk_session=([a-f0-9]{64})(?:;|$)/)?.[1];if(!token)return deny(401);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,"0")).join("");
 const staff=await env.DB.prepare("SELECT p.id,p.email,p.display_name,p.role FROM admin_sessions s JOIN staff_profiles p ON p.id=s.staff_id WHERE s.token_hash=? AND s.expires_at>? AND p.active=1 AND p.role='admin' AND lower(p.email)=?").bind(hash,Math.floor(Date.now()/1000),env.ADMIN_EMAIL.trim().toLowerCase()).first();if(!staff)return deny(401);ctx.data.staff=staff;
 }catch{return deny(503)}
 const response=await ctx.next();const headers=new Headers(response.headers);headers.set("Cache-Control","no-store");return new Response(response.body,{status:response.status,headers});
}