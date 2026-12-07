const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const hash=async s=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
export async function onRequestPost({request,env}){
 if(!env.DB||!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<16)return reply({error:"Login not configured"},503);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Invalid origin"},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({error:"Invalid request"},400);
 const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return reply({error:"Invalid request"},413)}chunks.push(value)}
 const {email,password}=JSON.parse(await new Blob(chunks).text());if(typeof email!=="string"||typeof password!=="string")return reply({error:"Invalid credentials"},401);
 const now=Math.floor(Date.now()/1000),bucket=await hash(request.headers.get("CF-Connecting-IP")||"unknown");
 const limit=await env.DB.prepare("INSERT INTO admin_login_limits(bucket,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING attempts").bind(bucket,now+900,now,now).first();
 if(limit.attempts>8)return reply({error:"Too many attempts. Try again in 15 minutes."},429);
 const expected=await hash(env.ADMIN_PASSWORD),actual=await hash(password);let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^actual.charCodeAt(i);
 if(diff||email.trim().toLowerCase()!==env.ADMIN_EMAIL.trim().toLowerCase())return reply({error:"Invalid credentials"},401);
 const staff=await env.DB.prepare("SELECT id FROM staff_profiles WHERE lower(email)=? AND active=1 AND role='admin'").bind(email.trim().toLowerCase()).first();
 if(!staff)return reply({error:"Administrator not enabled"},403);
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 await env.DB.batch([env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at<=?").bind(now),env.DB.prepare("DELETE FROM admin_login_limits WHERE expires_at<=? OR bucket=?").bind(now,bucket),env.DB.prepare("INSERT INTO admin_sessions(token_hash,staff_id,expires_at) VALUES(?,?,?)").bind(await hash(token),staff.id,now+28800)]);
 return reply({ok:true},200,{"Set-Cookie":"__Host-rtk_session="+token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800"});
 }catch{return reply({error:"Login unavailable"},503)}
}