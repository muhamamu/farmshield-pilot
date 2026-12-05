import React,{useCallback,useEffect,useState} from 'react';
import {MapTrifold,PersonSimpleWalk} from '@phosphor-icons/react';
import {siteCheckInput,potentialBoundaryOverlaps} from './land-site-check.mjs';
import {latestSubmissions} from './registration-review.mjs';
import {farmDeleted} from './farm-lifecycle.mjs';
import {supabase} from './supabase.mjs';
import './land-site-checks.css';

const todayWAT=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function LandSiteChecks({row,registrations=[],onSaved,disabled=false}){
 const [checks,setChecks]=useState([]),[kind,setKind]=useState('survey'),[date,setDate]=useState(todayWAT),[source,setSource]=useState(''),[boundaryText,setBoundary]=useState(''),[outcome,setOutcome]=useState('needs_followup'),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const refresh=useCallback(async()=>{const {data,error}=await supabase.from('farmshield_land_site_checks').select('*').eq('registration_id',row.id).order('observed_on',{ascending:false});if(error)setError(error.message||'Site reports could not be loaded.');else setChecks(data||[]);},[row.id]);
 useEffect(()=>{refresh();},[refresh]);
 let proposed=[];try{proposed=JSON.parse(boundaryText);}catch{}
 const overlaps=kind==='survey'&&Array.isArray(proposed)?potentialBoundaryOverlaps(proposed,latestSubmissions(registrations).filter(item=>!farmDeleted(item)),row):[];
 async function submit(event){event.preventDefault();setBusy(true);setError('');try{
  const input=siteCheckInput({kind,observedOn:date,sourceReference:source,boundaryText,outcome,notes},{today:todayWAT()});
  if(overlaps.length&&input.outcome==='consistent')throw Error('A potential overlap is flagged. Choose “Needs follow-up” or “Not confirmed”.');
  const extra=overlaps.length?' Potential outline overlap with submitted farm record(s): '+overlaps.map(item=>item.farmName).join(', ')+'. This automated flag is preliminary and needs independent survey review.':'';
  if(input.notes.length+extra.length>2000)throw Error('Notes plus overlap summary exceed 2,000 characters.');
  input.notes+=extra;
  const {error}=await supabase.from('farmshield_land_site_checks').insert({registration_id:row.id,...input});if(error)throw error;
  setNotes('');setSource('');setBoundary('');await refresh();await onSaved?.();
 }catch(err){setError(err.message||'The report could not be saved.');}finally{setBusy(false);}}
 return <section className="land-site-checks"><h3>Survey and field checks</h3><p>Record source-backed survey comparisons and physical inspections. Overlap flags compare submitted outlines only; they do not establish a legal boundary.</p>
  {checks.length>0&&<ol>{checks.map(check=><li key={check.id}><strong>{check.kind==='survey'?'Survey comparison':'Physical inspection'} · {check.outcome.replaceAll('_',' ')}</strong><time>{check.observed_on} · {check.source_reference}</time><p>{check.notes}</p>{check.boundary?.length>=3&&<small>Survey outline recorded · {check.boundary.length} corners</small>}</li>)}</ol>}
  <form onSubmit={submit}><label>Check type<select value={kind} onChange={event=>setKind(event.target.value)}><option value="survey">Survey comparison</option><option value="inspection">Physical inspection</option></select></label><label>Date observed<input type="date" max={todayWAT()} required value={date} onChange={event=>setDate(event.target.value)}/></label><label>Survey or inspection reference<input maxLength={160} required value={source} onChange={event=>setSource(event.target.value)} placeholder="Authority, report, or visit reference"/></label>{kind==='survey'&&<label>Survey boundary · JSON [latitude, longitude] pairs<textarea rows={3} value={boundaryText} onChange={event=>setBoundary(event.target.value)} placeholder="[[6.52, 3.38], [6.521, 3.38], [6.521, 3.381]]"/></label>}
   {kind==='survey'&&<div className="site-overlap-check"><MapTrifold size={18}/>{overlaps.length?<>Potential overlap with submitted outline(s): <strong>{overlaps.map(item=>item.farmName).join(', ')}</strong>. Check with a qualified survey source.</>:'No overlap found among the loaded submitted outlines. This is not an official cadastral check.'}</div>}
   <label>Outcome<select value={outcome} onChange={event=>setOutcome(event.target.value)}><option value="consistent">Consistent with source checked</option><option value="needs_followup">Needs follow-up</option><option value="not_confirmed">Not confirmed</option></select></label><label>Findings and limitations<textarea rows={3} maxLength={2000} required value={notes} onChange={event=>setNotes(event.target.value)} placeholder="What did the source or visit show? Note uncertainty and next steps."/></label><button className="secondary" disabled={disabled||busy}>{busy?'Saving report…':'Save check report'}</button>
  </form>{error&&<p className="account-error" role="alert">{error}</p>}
 </section>;
}
