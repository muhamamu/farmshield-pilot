import React,{useEffect,useState} from 'react';
import {supabase} from './supabase.mjs';
import {farmDeleted} from './farm-lifecycle.mjs';
import {useAuth} from './AuthContext.jsx';
import {decisionFor,latestSubmissions,reviewActions,reviewLabels,snapshotMatches,submissionSnapshot} from './registration-review.mjs';
import {LandDocumentDrafts,draftIntakeEnabled} from './LandDocumentDrafts.jsx';


export function FarmReview({farm,navigate,onCloudRecord,assessment,approved=false,assessmentReady=true}) {
  const {session}=useAuth(),[row,setRow]=useState(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[open,setOpen]=useState(false);
  const [refresh,setRefresh]=useState(0),[draftIds,setDraftIds]=useState(null);
  const owner=session?.user.id;
  useEffect(()=>{
    let active=true;setRow(null);setDraftIds(null);setError('');setMessage('');setOpen(false);
    if(!owner){setLoading(false);return;}
    setLoading(true);
    supabase.from('farmshield_registrations').select('*,farmshield_reviews(*),farmshield_farm_state(deleted_at,deleted_by)').eq('owner_id',owner).eq('local_farm_id',farm.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).then(({data,error})=>{if(active){const latest=latestSubmissions(data||[])[0]||null;setRow(latest);if(latest)onCloudRecord?.(owner);if(error)setError('Unable to load review status. Please refresh.');setLoading(false);}}).catch(()=>{if(active){setError('Unable to load review status.');setLoading(false);}});
    return()=>{active=false;};
  },[owner,farm.id,refresh]);
  const decision=row&&decisionFor(row),status=decision?.status||'pending',matches=row&&snapshotMatches(farm,row);
  const needsImprovements=Boolean((assessment&&['C','D'].includes(assessment.grade))||status==='changes_requested'||status==='rejected');
  const actions=reviewActions({row,status,matches,needsImprovements,draftIntakeEnabled,draftIds});
  if(approved||(owner&&assessmentReady===false))return null;
  async function submit(event) {
    event.preventDefault();const values=new FormData(event.currentTarget);setBusy(true);setError('');setMessage('');
    try{
      const payload=submissionSnapshot(farm,{farmerName:values.get('farmerName'),phone:values.get('phone')});
      let result;
      if(draftIntakeEnabled){
        if(!draftIds)throw Error('Wait for private document drafts to finish loading.');
        const submitted=await supabase.rpc('farmshield_submit_with_documents',{farm_data:payload,draft_ids:draftIds});
        if(submitted.error)throw submitted.error;
        result=await supabase.from('farmshield_registrations').select('*,farmshield_reviews(*),farmshield_farm_state(deleted_at,deleted_by)').eq('id',submitted.data).single();
        if(result.error){setOpen(false);setRefresh(v=>v+1);return;}
      }else result=await supabase.from('farmshield_registrations').insert({...payload,owner_id:owner}).select('*,farmshield_reviews(*),farmshield_farm_state(deleted_at,deleted_by)').single();
      const {data,error}=result;
      if(error)throw error;
      setRow(data);onCloudRecord?.(owner);setOpen(false);setMessage('Submitted. An admin will review this copy of your farm details.');
    }catch(err){setError(err.message||'Unable to submit. Your local farm is still saved.');}finally{setBusy(false);}
  }
  return <section className={'farm-review'+(needsImprovements?' farm-review--improvements':'')}><div className="review-heading"><strong>{needsImprovements?'What to improve':'Farm verification'}</strong><span className={'verification-badge '+(row?status:'local')}>{loading?'Checking…':row?(farmDeleted(row)?'Deleted · '+reviewLabels[status]:reviewLabels[status]):'Local draft'}</span></div>{row&&<>{!needsImprovements&&<p>Submitted {new Date(row.created_at).toLocaleDateString('en-GB')} · {row.farmer_name}</p>}{needsImprovements&&<div className="review-feedback"><strong>{assessment?.grade?`Grade ${assessment.grade} · Improvements`:'What to improve'}</strong><p>{assessment?.notes||decision?.notes||'Please contact FarmShield support for the specific changes needed.'}</p><small>{assessment?.expires_on?`Review expires ${assessment.expires_on}`:decision?.created_at?new Date(decision.created_at).toLocaleString('en-GB'):''}</small></div>}{decision&&!needsImprovements&&<div className="review-feedback"><strong>Reviewer’s notes</strong><p>{decision.notes}</p><small>{new Date(decision.created_at).toLocaleString('en-GB')}</small></div>}{!matches&&<p className="review-warning">Local details have changed. This review applies to the submitted copy. Submit the updated details for a new review.</p>}</>}{!session?<><p>Sign in to submit this farm for an admin review.</p><button className="secondary wide" onClick={()=>navigate('/signup')}>Create account / sign in</button></>:<>{!loading&&farm.boundary?.length>=3&&(!row||!farmDeleted(row))&&actions.showDrafts&&<LandDocumentDrafts key={owner+':'+farm.id} owner={owner} farm={farm} onChange={setDraftIds}/>}{(!farm.boundary||farm.boundary.length<3)&&<p className="calm-help">Draw and save the land outline before submitting for verification.</p>}{(!row||!farmDeleted(row))&&actions.showSubmit&&<button className="secondary wide" disabled={loading||Boolean(error)||busy||!(farm.boundary?.length>=3)||(draftIntakeEnabled&&!draftIds)} onClick={()=>setOpen(!open)}>{open?'Cancel submission':row?'Submit updated details':'Submit for verification'}</button>}{open&&<form className="review-submit-form" onSubmit={submit}><label>Farmer’s full name<input name="farmerName" autoComplete="name" defaultValue={row?.farmer_name||session.user.user_metadata?.full_name||''} minLength={2} maxLength={100} required/></label><label>Contact phone<input name="phone" type="tel" autoComplete="tel" defaultValue={row?.phone||session.user.user_metadata?.contact_phone||''} maxLength={30} required/></label><label className="review-consent"><input type="checkbox" required/>I confirm these details are accurate and agree to share this farm’s location and contact details with FarmShield admins for review.</label><p>Your name, phone, crop, area, map pin and land outline will be submitted. Field notes and private backups stay separate.</p><button className="primary wide" disabled={busy}>{busy?'Submitting…':'Send for review'}</button></form>}</>}{error&&<div role="alert" className="account-error"><p>{error}</p><button className="secondary" disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh review status</button></div>}{message&&<p role="status" className="account-success">{message}</p>}</section>;
}
