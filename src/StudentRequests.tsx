import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
type Req={id:string;sport:string;display_name:string;created_at:string};
export function StudentRequests({onChanged}:{onChanged:()=>void}){
 const [rows,setRows]=useState<Req[]|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=async()=>{try{setRows((await api('/memberships/requests')).requests)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void load()},[]);
 const act=async(r:Req,kind:'accept'|'decline')=>{setBusy(r.id);setError('');setNotice('');try{await api(`/memberships/${r.id}/${kind}`,'POST',{});setNotice(kind==='accept'?`${r.display_name} added as a student.`:`Request from ${r.display_name} declined.`);await load();onChanged()}catch(e){setError((e as Error).message)}finally{setBusy('')}};
 return <>
 {error&&<div className="live-error" role="alert">{error}</div>}{notice&&<div className="live-success" role="status">{notice}</div>}
 {rows===null?<p className="live-muted">Loading requests…</p>:!rows.length?<div className="live-empty"><h3>No student requests</h3><p>New requests from parents and players appear here.</p></div>:<div className="live-record-grid">{rows.map(r=><article className="live-record" key={r.id}><span className="ui-chip amber">Requested</span><h3>{r.display_name}</h3><p>{r.sport.replaceAll('_',' ')}</p><div className="live-record-actions"><button className="button primary" disabled={busy===r.id} onClick={()=>void act(r,'accept')}>Accept</button><button className="live-secondary" disabled={busy===r.id} onClick={()=>void act(r,'decline')}>Decline</button></div></article>)}</div>}</>}
