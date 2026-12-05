import React,{useState} from 'react';
import {Basket,Trash} from '@phosphor-icons/react';
import {removeHarvestRecord,saveHarvestRecord} from './farm-harvest.mjs';
import './harvest-records.css';

const currentDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function HarvestRecords({farm,onSave}){
 const records=Array.isArray(farm.harvestRecords)?farm.harvestRecords:[];
 const plots=Array.isArray(farm.plots)?farm.plots:[];
 const [date,setDate]=useState(currentDate),[crop,setCrop]=useState(farm.crop||''),[amount,setAmount]=useState(''),[unit,setUnit]=useState('kg'),[plotId,setPlotId]=useState(''),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(event){event.preventDefault();setError('');let next;try{next=saveHarvestRecord(records,{id:crypto.randomUUID(),date,crop,amount,unit,plotId:plotId||null,notes},{today:currentDate()});}catch(e){setError(e.message);return;}setBusy(true);try{if(await onSave({harvestRecords:next})){setAmount('');setNotes('');}else setError('The harvest was not saved. Please retry.');}finally{setBusy(false);}}
 async function remove(id){setError('');setBusy(true);try{if(!await onSave({harvestRecords:removeHarvestRecord(records,id)}))setError('The record was not removed. Please retry.');}finally{setBusy(false);}}
 return <details className="harvest-records"><summary><Basket size={18}/> Harvest records <span>{records.length} saved</span></summary>
  <p>Record what was harvested. Amounts use the unit you selected; bags and baskets may vary in size.</p>
  {records.length>0&&<ul>{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(record=>{const plot=plots.find(item=>item.id===record.plotId);return <li key={record.id}><div><strong>{record.crop} · {record.amount.toLocaleString('en-NG')} {record.unit}</strong><time>{record.date}</time><small>{plot?plot.name:'Whole farm'}{record.notes?' · '+record.notes:''}</small></div><button type="button" disabled={busy} aria-label={'Remove '+record.crop+' harvest record'} onClick={()=>remove(record.id)}><Trash size={16}/></button></li>;})}</ul>}
  <form onSubmit={submit}><label>Crop<input required maxLength={60} value={crop} onChange={event=>setCrop(event.target.value)}/></label><label>Harvest date<input type="date" max={currentDate()} required value={date} onChange={event=>setDate(event.target.value)}/></label><label>Plot (optional)<select value={plotId} onChange={event=>setPlotId(event.target.value)}><option value="">Whole farm / not assigned</option>{plots.map(plot=><option value={plot.id} key={plot.id}>{plot.name} · {plot.crop}</option>)}</select></label><div className="harvest-amount"><label>Amount<input type="number" min="0.0001" max="1000000000" step="any" required value={amount} onChange={event=>setAmount(event.target.value)}/></label><label>Unit<select value={unit} onChange={event=>setUnit(event.target.value)}>{['kg','tonnes','bags','crates','baskets','pieces'].map(item=><option key={item}>{item}</option>)}</select></label></div><label>Notes · optional<input maxLength={500} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Quality, storage, or field notes"/></label><button className="secondary" type="submit" disabled={busy}>{busy?'Saving…':'Save harvest'}</button></form>
  {error&&<p role="alert" className="harvest-records-error">{error}</p>}
 </details>;
}
