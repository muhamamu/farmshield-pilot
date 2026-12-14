import React,{useState} from 'react';
import {supabase} from './supabase.mjs';
import {useAuth} from './AuthContext.jsx';
import {submitRegistration,decisionFor,reviewActions,reviewLabels,snapshotMatches,submissionSnapshot} from './registration-review.mjs';
import {LandDocumentDrafts,draftIntakeEnabled} from './LandDocumentDrafts.jsx';


export function FarmReview({farm,row,navigate,onSubmitted,assessment}) {
  const {session}=useAuth(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false);
  const [draftIds,setDraftIds]=useState(null);
  const owner=session?.user.id;

  const decision=row&&decisionFor(row),status=decision?.status||'pending',matches=row&&snapshotMatches(farm,row);
  const needsImprovements=Boolean((assessment&&['C','D'].includes(assessment.grade))||status==='changes_requested'||status==='rejected');
  const actions=reviewActions({row,status,matches,needsImprovements,draftIntakeEnabled,draftIds});
  const hasOutline=farm.boundary?.length>=3;
  const disabled=busy||!hasOutline||(draftIntakeEnabled&&!draftIds);
  async function submit(event) {
    event.preventDefault();const values=new FormData(event.currentTarget);setBusy(true);setError('');
    try{
      const payload=submissionSnapshot(farm,{farmerName:values.get('farmerName'),phone:values.get('phone')});
      if(draftIntakeEnabled&&!draftIds)throw Error('Wait for private document drafts to finish loading.');
      await submitRegistration(supabase,owner,payload,draftIntakeEnabled?draftIds:null,onSubmitted);
    }catch(err){setError(err.message||'Unable to submit. Your local farm is still saved.');}finally{setBusy(false);}
  }
  return <section className={'farm-review'+(needsImprovements?' farm-review--improvements':'')}><div className="review-heading"><strong>{needsImprovements?'What to improve':'Farm verification'}</strong><span className={'verification-badge '+(row?status:'local')}>{row?reviewLabels[status]:'Local draft'}</span></div>{row&&<>{!needsImprovements&&<p>Submitted {new Date(row.created_at).toLocaleDateString('en-GB')} · {row.farmer_name}</p>}{needsImprovements&&<div className="review-feedback"><strong>{assessment?.grade?`Grade ${assessment.grade} · Improvements`:'What to improve'}</strong><p>{assessment?.notes||decision?.notes||'Please contact FarmShield support for the specific changes needed.'}</p><small>{assessment?.expires_on?`Review expires ${assessment.expires_on}`:decision?.created_at?new Date(decision.created_at).toLocaleString('en-GB'):''}</small></div>}
  {decision&&!needsImprovements&&<div className="review-feedback"><strong>Reviewer’s notes</strong><p>{decision.notes}</p><small>{new Date(decision.created_at).toLocaleString('en-GB')}</small></div>}
  {!matches&&<p className="review-warning">Local details have changed. This review applies to the submitted copy. Submit the updated details for a new review.</p>}</>}
  {!session?<><p>Sign in to submit this farm for an admin review.</p><button className="secondary wide" onClick={()=>navigate('/signup')}>Create account / sign in</button></>:<>{hasOutline&&actions.showDrafts&&<LandDocumentDrafts key={owner+':'+farm.id} owner={owner} farm={farm} onChange={setDraftIds}/>}
  {!hasOutline&&<p className="calm-help">Draw and save the land outline before submitting for verification.</p>}{actions.showSubmit&&<button className="secondary wide" disabled={disabled} onClick={()=>setOpen(!open)}>{open?'Cancel submission':row?'Submit updated details':'Submit for verification'}</button>}
  {open&&hasOutline&&actions.showSubmit&&<form className="review-submit-form" onSubmit={submit}>
    <label>Farmer’s full name<input name="farmerName" autoComplete="name" defaultValue={row?.farmer_name||session.user.user_metadata?.full_name||''} minLength={2} maxLength={100} required/></label>
    <label>Contact phone<input name="phone" type="tel" autoComplete="tel" defaultValue={row?.phone||session.user.user_metadata?.contact_phone||''} maxLength={30} required/></label>
    <label className="review-consent"><input type="checkbox" required/>I confirm these details are accurate and agree to share this farm’s location and contact details with FarmShield admins for review.</label>
    <p>Your name, phone, crop, area, map pin and land outline will be submitted. Field notes and private backups stay separate.</p><button className="primary wide" disabled={disabled}>{busy?'Submitting…':'Send for review'}</button>
  </form>}</>}
  {error&&<div role="alert" className="account-error"><p>{error}</p><button className="secondary" disabled={busy} onClick={()=>setError('')}>Dismiss</button></div>}</section>;
}
