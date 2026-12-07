export async function onRequestPost({request,env}){
 if(request.headers.get("Origin")!==new URL(request.url).origin)return Response.json({error:"Invalid origin"},{status:403});
 const token=(request.headers.get("Cookie")||"").match(/(?:^|;\s*)__Host-rtk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(token){const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,"0")).join("");await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(hash).run()}
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store","Set-Cookie":"__Host-rtk_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"}});
}