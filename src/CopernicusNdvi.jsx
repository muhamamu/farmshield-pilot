import React,{useState} from 'react';
import {ChartLine,ArrowClockwise} from '@phosphor-icons/react';
import {supabase} from './supabase.mjs';
import './copernicus-ndvi.css';

const enabled=import.meta.env?.VITE_COPERNICUS_NDVI_ENABLED==='true';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateDaysAgo=(days)=>{const stamp=new Date(today()+'T00:00:00Z');stamp.setUTCDate(stamp.getUTCDate()-days);return stamp.toISOString().slice(0,10);};
const label=value=>new Date(value+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'});

export function CopernicusNdvi({farm}){
 return <CopernicusNdviForm key={farm?.id} farm={farm}/>;
}

function CopernicusNdviForm({farm}){
 const [from,setFrom]=useState(()=>dateDaysAgo(180)),[to,setTo]=useState(today()),[consented,setConsented]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null);
 if(!enabled||farm?.boundary?.length<3)return null;
 async function analyze(event){
  event.preventDefault();setBusy(true);setError('');setResult(null);
  try{
   if(!supabase)throw Error('Satellite access is not available.');
   if(!consented)throw Error('Agree before sending this farm outline to Copernicus.');
   setConsented(false);
   const {data,error}=await supabase.functions.invoke('farm-ndvi',{body:{farm_id:farm.id,from,to,external_processing_consent:true}});
   if(error)throw Error('Satellite statistics could not be loaded. Try again later.');
   if(data?.error)throw Error(data.error);
   if(!Array.isArray(data?.rows))throw Error('Copernicus returned an unexpected response.');
   setResult(data);
  }catch(err){setError(err.message||'Satellite statistics could not be loaded. Try again later.');}finally{setBusy(false);}
 }
 const rows=result?.rows||[],usable=rows.filter(row=>Number.isFinite(row.mean));
 const coordinates=rows.map((row,index)=>({x:rows.length===1?150:18+264*index/(rows.length-1),y:row.mean===null?null:10+80*(1-row.mean)/2,row}));
 const segments=coordinates.slice(1).flatMap((point,index)=>{const previous=coordinates[index];return previous.y===null||point.y===null?[]:[[previous,point]];});
 const coverage=row=>row.validPixelPct==null?'field coverage unavailable':`${row.validPixelPct}% valid pixels`;
 const accessible=rows.map(row=>`${label(row.date)} ${row.mean===null?'no valid pixels':`NDVI ${row.mean.toFixed(2)}, ${coverage(row)}`}`).join('; ');
 const latest=usable.at(-1),first=usable[0];
 return <section className="copernicus-ndvi" aria-label="Copernicus satellite vegetation trend">
  <header><ChartLine size={19}/><div><h4>Field vegetation trend</h4><p>Sentinel-2 NDVI statistics for this saved farm outline</p></div></header>
  <p className="copernicus-ndvi-note">This is a vegetation index, not a crop-health diagnosis, yield estimate or land-rights check. Cloudy, hazy or bare pixels are excluded where the satellite classification allows.</p>
  <form onSubmit={analyze}>
   <div className="copernicus-ndvi-dates"><label>From<input type="date" required value={from} max={to} disabled={busy} onChange={event=>{setFrom(event.target.value);setConsented(false);}}/></label><label>To<input type="date" required value={to} min={from} max={today()} disabled={busy} onChange={event=>{setTo(event.target.value);setConsented(false);}}/></label></div>
   <label className="copernicus-ndvi-consent"><input type="checkbox" required checked={consented} disabled={busy} onChange={event=>setConsented(event.target.checked)}/><span>Send this farm’s saved outline and date range to Copernicus Data Space for this request.</span></label>
   <button className="secondary wide" disabled={busy||!consented}>{busy?'Checking satellite records…':result?<><ArrowClockwise size={16}/> Refresh vegetation trend</>:'Calculate vegetation trend'}</button>
  </form>
  {busy&&<p role="status">Looking for clear Sentinel-2 observations. This may take a little while.</p>}
  {error&&<p role="alert" className="account-error">{error}</p>}
  {result&&<>
   {latest&&<p><strong>Latest interval NDVI: {latest.mean.toFixed(2)}</strong> · {coverage(latest)}{usable.length>1&&<> · Change since first available interval: {(latest.mean-first.mean).toFixed(2)}</>}</p>}
   {result.images&&Object.keys(result.images).length>0&&<div className="copernicus-ndvi-imagery"><p>Satellite composite from interval beginning {label(result.imageryInterval)} (not a live image).</p>{['ndvi','rgb'].map(mode=>result.images[mode]&&<figure key={mode}><img src={result.images[mode]} alt={mode==='ndvi'?'Farm NDVI vegetation map':'Farm natural-colour satellite image'}/><figcaption>{mode==='ndvi'?'NDVI: brown < 0.2, yellow 0.2–0.5, green ≥ 0.5':'Natural colour'}</figcaption></figure>)}</div>}
   {usable.length?<div className="copernicus-ndvi-chart" role="img" aria-label={'Ten-day field NDVI intervals: '+accessible}>
    <svg viewBox="0 0 300 100" aria-hidden="true"><line x1="18" y1="50" x2="282" y2="50"/>{segments.map(([a,b],index)=><line key={index} className="copernicus-ndvi-trend" x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>)}{coordinates.filter(point=>point.y!==null).map(point=><circle key={point.row.date} cx={point.x} cy={point.y} r="3.5"><title>{label(point.row.date)} · NDVI {point.row.mean.toFixed(2)}</title></circle>)}</svg><div><span>NDVI 1</span><span>0</span><span>−1</span></div>
   </div>:<p>No intervals had enough clear satellite pixels for a field average.</p>}
   <ol className="copernicus-ndvi-list">{rows.map(row=><li key={row.date}><strong>{label(row.date)}</strong>{row.mean===null?<span>No valid pixels</span>:<span>NDVI {row.mean.toFixed(2)} · {coverage(row)}</span>}</li>)}</ol>
   <small>Sentinel-2 L2A · 10-day intervals · 10 m sampling · checked {label(result.fetchedAt.slice(0,10))}</small>
   <ul className="copernicus-ndvi-limitations">{result.limitations?.map(item=><li key={item}>{item}</li>)}</ul>
  </>}
 </section>;
}
