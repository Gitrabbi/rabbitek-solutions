export async function onRequestPost({request,env}) {
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
 if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY||!env.TURNSTILE_SECRET_KEY)return reply({error:"Submission service is not configured."},503);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Invalid origin"},403);
 try {
 const reader=request.body?.getReader();if(!reader)return reply({error:"Missing body"},400);
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65000){await reader.cancel();return reply({error:"Brief too large"},413)}chunks.push(value)}
 const {id,data,consent,token}=JSON.parse(await new Blob(chunks).text());
 const keys="company industry background location website name role email phone audience project type problem goals features users systems reports branding references devices content budget timeline priorities support links notes specific0 specific1".split(" ");
 if(!consent||typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!data||typeof data!=="object"||Array.isArray(data))return reply({error:"Invalid brief"},400);
 const clean={};for(const k of keys){if(data[k]!==undefined){if(typeof data[k]!=="string"||data[k].length>10000)return reply({error:"Invalid field"},400);clean[k]=data[k].trim()}}
 if(["company","name","email","project","type","problem","goals"].some(k=>!clean[k])||!/^\S+@[^\s@]+\.[^\s@]+$/.test(clean.email)||!["Website","E-commerce","Custom software","AI & automation","Data analytics","Mobile application","Digital growth","Other / unsure"].includes(clean.type))return reply({error:"Complete required fields"},400);
 const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:typeof token==="string"?token:""})});
 const verified=await verification.json();if(!verified.success||verified.hostname!==new URL(request.url).hostname)return reply({error:"Please complete verification again"},403);
 const result=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/rpc/submit_project_brief",{method:"POST",headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,"Content-Type":"application/json"},body:JSON.stringify({p_id:id,p_data:clean})});
 if(!result.ok)return reply({error:"Unable to store brief. Please retry."},502);
 const reference=await result.json();if(typeof reference!=="string")return reply({error:"Unexpected response"},502);
 return reply({reference});
 }catch{return reply({error:"Unable to process brief. Please retry."},400)}
}
