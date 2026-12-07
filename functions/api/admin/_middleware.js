const deny=(status)=>Response.json({error:status===503?"Admin access not configured":"Access denied"},{status,headers:{"Cache-Control":"no-store"}});
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
export async function onRequest(ctx){
 const {request,env}=ctx;
 if(!env.DB||!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD)return deny(503);
 try{
 const issuer="https://"+env.ACCESS_TEAM_DOMAIN;
 const token=request.headers.get("Cf-Access-Jwt-Assertion")||"";
 const parts=token.split(".");if(parts.length!==3||token.length>16000)return deny(401);
 const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
 const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=="RS256"||!h.kid||p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(env.ACCESS_AUD)||typeof p.exp!=="number"||p.exp<=now||(p.nbf!==undefined&&p.nbf>now)||typeof p.email!=="string")return deny(401);
 const res=await fetch(issuer+"/cdn-cgi/access/certs");if(!res.ok)return deny(503);
 const jwks=await res.json();const jwk=jwks.keys?.find(k=>k.kid===h.kid&&k.kty==="RSA");if(!jwk)return deny(401);
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1])))return deny(401);
 const staff=await env.DB.prepare("SELECT id,email,display_name,role FROM staff_profiles WHERE lower(email)=? AND active=1 AND role='admin'").bind(p.email.toLowerCase()).first();if(!staff)return deny(403);
 ctx.data.staff=staff;
 }catch{return deny(503)}
 const response=await ctx.next();const headers=new Headers(response.headers);headers.set("Cache-Control","no-store");return new Response(response.body,{status:response.status,headers});
}