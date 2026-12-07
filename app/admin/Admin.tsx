"use client";
import {useEffect,useState} from "react";
import "./admin.css";
import Projects from "./Projects";
type Project={number:number;reference:string;project_name:string;project_type:string;status:string;created_at:string;company:string};
type Dashboard={staff:{display_name:string;email:string};counts:{status:string;count:number}[];projects:Project[]};
const label=(s:string)=>s.replaceAll("_"," ");
export default function Admin(){
 const [data,setData]=useState<Dashboard|null>(null),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{fetch("/api/admin/dashboard",{cache:"no-store"}).then(async r=>{if(r.status===401){location.replace("/admin/login");throw Error("Sign in required")}if(!r.ok)throw Error(r.status===503?"Administration is not configured yet.":"Administrator access required.");return r.json()}).then(setData).catch(e=>setError(e.message))},[revision]);
 const count=(...s:string[])=>data?.counts.filter(x=>s.includes(x.status)).reduce((n,x)=>n+x.count,0)||0;
 return <main className="rt-admin"><p className="eyebrow">RABBITEK / ADMIN STUDIO</p><h1>Business overview</h1>{error?<p role="alert">{error}</p>:!data?<p>Loading secure dashboard…</p>:<><p>Welcome, {data.staff.display_name}. <button type="button" onClick={async()=>{try{const r=await fetch("/api/auth/logout",{method:"POST"});if(!r.ok)throw Error();location.replace("/admin/login")}catch{setError("Sign out failed. Please reload and retry.")}}}>Sign out</button></p><div className="rt-admin-grid">{[["New enquiries",count("new_submission")],["Active projects",count("approved","in_development","testing")],["Pending proposals",count("proposal_prepared","proposal_sent")],["Delivered",count("delivered")]].map(([name,n])=><section key={name}><span>{name}</span><strong>{n}</strong></section>)}</div><h2>Project pipeline</h2><div className="rt-admin-grid">{data.counts.map(x=><section key={x.status}><span>{label(x.status)}</span><strong>{x.count}</strong></section>)}</div><Projects onChange={()=>setRevision(x=>x+1)}/></>}</main>
}
