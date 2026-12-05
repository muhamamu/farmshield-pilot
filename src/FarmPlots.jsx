import React,{useState} from 'react';
import {MapTrifold,PencilSimple,Plus,Trash,X} from '@phosphor-icons/react';
import './farm-plots.css';
import {removeFarmPlot,saveFarmPlot,summarizeFarmPlots} from './farm-plots.mjs';
import {formatAreaHa} from '../shared/farm-boundary.mjs';

function newId(){return globalThis.crypto?.randomUUID?.()||'plot-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}
const areaLabel=formatAreaHa;

export function FarmPlots({farm,onSave,onDraw}){
 const plots=Array.isArray(farm.plots)?farm.plots:[];
 const [name,setName]=useState(''),[crop,setCrop]=useState(''),[area,setArea]=useState('');
 const [editingId,setEditingId]=useState(null),[removingId,setRemovingId]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const {totalArea,remainingArea}=summarizeFarmPlots(plots,farm.size);
 function clearForm(){setName('');setCrop('');setArea('');setEditingId(null);setError('');}
 function editPlot(plot){setName(plot.name);setCrop(plot.crop);setArea(String(plot.areaHa));setEditingId(plot.id);setError('');setRemovingId(null);}
 async function submit(event){
  event.preventDefault();setError('');
  let next;
  try{next=saveFarmPlot({plots,farmArea:farm.size,farmBoundary:farm.boundary,draft:{id:editingId||newId(),name,crop,areaHa:area,boundary:plots.find(plot=>plot.id===editingId)?.boundary}});}
  catch(err){setError(err.message||'The plot details are not valid.');return;}
  setBusy(true);
  try{if(await onSave({plots:next}))clearForm();else setError('The plot was not saved. Please try again.');}finally{setBusy(false);}
 }
 async function removePlot(id){
  setError('');setBusy(true);
  try{if(await onSave({plots:removeFarmPlot(plots,id)})){if(editingId===id)clearForm();setRemovingId(null);}else setError('The plot was not removed. Please try again.');}finally{setBusy(false);}
 }
 return <section className="farm-plots" aria-labelledby="farm-plots-title">
  <div className="farm-plots-heading"><div><h3 id="farm-plots-title">Farm plots</h3><p>Organize this farm into named crop areas.</p></div><span>{plots.length} {plots.length===1?'plot':'plots'}</span></div>
  <div className="farm-plots-total"><span>Area assigned</span><strong>{areaLabel(totalArea)} / {areaLabel(farm.size)} ha</strong><small>{areaLabel(remainingArea)} ha unassigned</small></div>
  {plots.length>0&&<ul className="farm-plot-list">{plots.map(plot=><li key={plot.id}>
   <div className="farm-plot-details"><strong>{plot.name}</strong><span>{plot.crop} · {areaLabel(plot.areaHa)} ha</span>{plot.outlineAreaHa!=null&&<small>Map outline ~{areaLabel(plot.outlineAreaHa)} ha</small>}</div>
   {removingId===plot.id?<div className="farm-plot-confirm"><span>Remove this plot?</span><button type="button" disabled={busy} onClick={()=>removePlot(plot.id)}>Remove</button><button type="button" disabled={busy} onClick={()=>setRemovingId(null)}>Keep</button></div>:<div className="farm-plot-actions"><button type="button" aria-label={(plot.boundary?'Edit ':'Draw ')+plot.name+' outline'} disabled={busy||!onDraw} onClick={()=>onDraw?.(plot.id)}><MapTrifold size={16}/></button><button type="button" aria-label={'Edit '+plot.name} disabled={busy} onClick={()=>editPlot(plot)}><PencilSimple size={16}/></button><button type="button" aria-label={'Remove '+plot.name} disabled={busy} onClick={()=>setRemovingId(plot.id)}><Trash size={16}/></button></div>}
  </li>)}</ul>}
  <form className="farm-plot-form" onSubmit={submit}><h4>{editingId?'Edit plot':'Add a plot'}</h4><label>Plot name<input value={name} onChange={event=>setName(event.target.value)} maxLength={60} required placeholder="e.g. North field"/></label><div className="farm-plot-fields"><label>Crop<input value={crop} onChange={event=>setCrop(event.target.value)} maxLength={60} required placeholder="e.g. Maize"/></label><label>Area (ha)<input value={area} onChange={event=>setArea(event.target.value)} type="number" min="0.0001" max={Number(farm.size)||undefined} step="any" required placeholder="e.g. 0.5"/></label></div>
   {error&&<p role="alert" className="farm-plot-error">{error}</p>}<div className="farm-plot-form-actions"><button className="primary" type="submit" disabled={busy}>{editingId?'Save plot':'Add plot'} <Plus size={16}/></button>{editingId&&<button className="secondary" type="button" disabled={busy} onClick={clearForm}><X size={16}/>Cancel</button>}</div>
  </form><p className="farm-plot-note">Map outlines are approximate and are checked to stay inside the farm outline when one is saved.</p>
 </section>;
}
