"use client";
import {useEffect,useState} from "react";
import "./admin.css";
type Project={number:number;reference:string;project_name:string;project_type:string;status:string;created_at:string;company:string};
type Dashboard={staff:{display_name:string;email:string};counts:{status:string;count:number}[];projects:Project[]};
const label=(s:string)=>s.replaceAll("_"," ");
export default function Admin(){
 const [data,setData]=useState<Dashboard|null>(null),[error,setError]=useState(""),[filter,setFilter]=useState("");
 useEffect(()=>{fetch("/api/admin/dashboard",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error(r.status===503?"Administration is not configured yet.":"Administrator access required.");return r.json()}).then(setData).catch(e=>setError(e.message))},[]);
 const count=(...s:string[])=>data?.counts.filter(x=>s.includes(x.status)).reduce((n,x)=>n+x.count,0)||0;
 return <main className="rt-admin"><p className="eyebrow">RABBITEK / ADMIN STUDIO</p><h1>Business overview</h1>{error?<p role="alert">{error}</p>:!data?<p>Loading secure dashboard…</p>:<><p>Welcome, {data.staff.display_name}. <a href="/cdn-cgi/access/logout">Sign out</a></p><div className="rt-admin-grid">{[["New enquiries",count("new_submission")],["Active projects",count("approved","in_development","testing")],["Pending proposals",count("proposal_prepared","proposal_sent")],["Delivered",count("delivered")]].map(([name,n])=><section key={name}><span>{name}</span><strong>{n}</strong></section>)}</div><h2>Project pipeline</h2><div className="rt-admin-grid">{data.counts.map(x=><section key={x.status}><span>{label(x.status)}</span><strong>{x.count}</strong></section>)}</div><h2>Recent project briefs</h2><label>Filter recent projects <input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Reference, company, project or status"/></label><div className="rt-admin-table"><table><thead><tr>{["Reference","Project","Company","Type","Status","Received"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{data.projects.filter(p=>Object.values(p).join(" ").toLowerCase().includes(filter.toLowerCase())).map(p=><tr key={p.number}><td>{p.reference}</td><td>{p.project_name}</td><td>{p.company}</td><td>{p.project_type}</td><td>{label(p.status)}</td><td>{p.created_at.slice(0,10)}</td></tr>)}</tbody></table></div>{!data.projects.length&&<p>No project briefs received yet.</p>}</>}</main>
}
