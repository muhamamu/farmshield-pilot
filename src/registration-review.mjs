import {boundaryError} from '../shared/farm-boundary.mjs';
import {compareNewestFirst} from './record-order.mjs';

export const reviewLabels = {pending:'Awaiting review',approved:'Approved',rejected:'Rejected',changes_requested:'Changes requested'};
export function submissionSnapshot(farm, contact) {
  const farmerName=String(contact.farmerName||'').trim(),phone=String(contact.phone||'').trim();
  if(farmerName.length<2||farmerName.length>100)throw new Error('Enter the farmer’s full name (2–100 characters).');
  if(!/^[+\d ()-]{7,30}$/.test(phone))throw new Error('Enter a valid contact phone number.');
  if(!farm.id||!farm.name?.trim()||farm.name.length>80||!farm.crop?.trim()||farm.crop.length>60||!farm.location?.trim()||farm.location.length>300||!Number.isFinite(farm.size)||farm.size<=0)throw new Error('Complete the farm details before submitting.');
  const {lat,lon}=farm.point||{};
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -90||lat>90||lon< -180||lon>180)throw new Error('Attach a valid map location before submitting.');
  const boundary=farm.boundary||[];
  if(boundary.length&&(boundaryError(boundary)||boundary.some(p=>Math.abs(p[0])>90||Math.abs(p[1])>180)))throw new Error('Fix the land outline before submitting.');
  return {local_farm_id:farm.id,farm_name:farm.name.trim(),crop:farm.crop.trim(),area_ha:farm.size,location:farm.location.trim(),latitude:lat,longitude:lon,boundary,farmer_name:farmerName,phone};
}
export function latestSubmissions(rows) {
  const latest=new Map();
  for(const row of rows) {
    const key=row.owner_id+':'+row.local_farm_id;
    if(!latest.has(key)||compareNewestFirst(row,latest.get(key))<0)latest.set(key,row);
  }
  return [...latest.values()].sort(compareNewestFirst);
}
export function decisionFor(row) {
  const reviews=row.farmshield_reviews;
  // The unique registration foreign key makes this a one-to-one PostgREST embed.
  if(!Array.isArray(reviews))return reviews||null;
  return [...reviews].sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]||null;
}
export function snapshotMatches(farm,row) {
  const numberMatches=(a,b,allowAreaRounding=false)=>{
    if(a==null||a===''||b==null||b==='')return false;
    const x=Number(a),y=Number(b);
    if(!Number.isFinite(x)||!Number.isFinite(y))return false;
    // JSON and database float serialization may differ by a few machine-precision units.
    return x===y||(allowAreaRounding&&Math.abs(x-y)<=16*Number.EPSILON*Math.max(Math.abs(x),Math.abs(y)));
  };
  return farm.name.trim()===row.farm_name&&farm.crop.trim()===row.crop&&farm.location.trim()===row.location&&numberMatches(farm.size,row.area_ha,true)&&numberMatches(farm.point?.lat,row.latitude)&&numberMatches(farm.point?.lon,row.longitude)&&JSON.stringify(farm.boundary||[])===JSON.stringify(row.boundary||[]);
}
export function reviewActions({row,status,matches,needsImprovements,draftIntakeEnabled,draftIds}) {
  const canResubmit=!row||!matches||status==='changes_requested'||status==='rejected'||needsImprovements;
  const pendingEvidenceUpdate=draftIntakeEnabled&&Boolean(row)&&status==='pending';
  return {
    showDrafts:draftIntakeEnabled&&(canResubmit||pendingEvidenceUpdate),
    showSubmit:canResubmit||(pendingEvidenceUpdate&&Array.isArray(draftIds)&&draftIds.length>0),
  };
}
export function validateReview(status,notes,checks) {
  if(!['approved','rejected','changes_requested'].includes(status))throw new Error('Choose a review decision.');
  if(!notes.trim()||notes.trim().length>2000)throw new Error('Add review notes (up to 2,000 characters).');
  if(status==='approved'&&!(checks.location&&checks.details&&checks.contact))throw new Error('Check the location, farm details and farmer contact before approval.');
}

export function currentAssessment(farm,row,assessments){
 return row&&snapshotMatches(farm,row)?assessments[row.id]??null:null;
}

export async function submitRegistration(client,owner,payload,draftIds,onSubmitted){
 const fields='*,farmshield_reviews(*),farmshield_farm_state(deleted_at,deleted_by)';
 if(draftIds!==null){
  const submitted=await client.rpc('farmshield_submit_with_documents',{farm_data:payload,draft_ids:draftIds});
  if(submitted.error)throw submitted.error;
  onSubmitted();
  // The write is committed. A failed read must not invite another submission.
  try{
   const result=await client.from('farmshield_registrations').select(fields).eq('id',submitted.data).single();
   return result.error?null:result.data;
  }catch{return null;}
 }
 const result=await client.from('farmshield_registrations').insert({...payload,owner_id:owner}).select(fields).single();
 if(result.error)throw result.error;
 onSubmitted();
 return result.data;
}
