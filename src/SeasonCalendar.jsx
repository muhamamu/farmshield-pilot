import React,{useState} from 'react';
import {CheckCircle,CalendarBlank} from '@phosphor-icons/react';
import {SEASON_STEPS,saveSeasonStep,seasonStepStatus,toggleSeasonStep} from './season-calendar.mjs';
import './season-calendar.css';

export function SeasonCalendar({farm,onSave}){
 const calendar=Array.isArray(farm.seasonCalendar)?farm.seasonCalendar:[];
 const [kind,setKind]=useState('planting'),[date,setDate]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const label=key=>SEASON_STEPS.find(([value])=>value===key)?.[1]||'Season activity';
 async function submit(event){event.preventDefault();setError('');let next;try{next=saveSeasonStep(calendar,{kind,date,completed:calendar.find(item=>item.kind===kind)?.completed});}catch(e){setError(e.message);return;}setBusy(true);try{if(await onSave({seasonCalendar:next}))setDate('');else setError('The calendar was not saved. Please try again.');}finally{setBusy(false);}}
 async function toggle(step){setError('');setBusy(true);try{if(!await onSave({seasonCalendar:toggleSeasonStep(calendar,step.kind,!step.completed)}))setError('The update was not saved. Please try again.');}finally{setBusy(false);}}
 return <details className="season-calendar"><summary><CalendarBlank size={18}/> Season calendar <span>{calendar.length} planned</span></summary>
  <p>Set the dates that fit your crop, variety and local advice. These are your own plans, not fixed agronomy recommendations.</p>
  {calendar.length>0&&<ol>{calendar.map(step=><li key={step.kind}><div><strong>{label(step.kind)}</strong><time dateTime={step.date}>{step.date}</time><small>{seasonStepStatus(step,today)}</small></div><button type="button" disabled={busy} aria-label={(step.completed?'Reopen ':'Complete ')+label(step.kind)} onClick={()=>toggle(step)}><CheckCircle size={18}/>{step.completed?'Reopen':'Mark done'}</button></li>)}</ol>}
  <form onSubmit={submit}><label>Activity<select value={kind} onChange={event=>setKind(event.target.value)}>{SEASON_STEPS.map(([key,text])=><option value={key} key={key}>{text}</option>)}</select></label><label>Target date<input type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label><button className="secondary" type="submit" disabled={busy||!date}>{busy?'Saving…':'Save date'}</button></form>
  {error&&<p className="season-calendar-error" role="alert">{error}</p>}
 </details>;
}
