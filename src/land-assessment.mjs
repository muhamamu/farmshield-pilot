import {compareNewestFirst} from './record-order.mjs';

const one=value=>Array.isArray(value)?value[0]||null:value||null;

export function isVerified(assessment,today=lagosToday()){
 return Boolean(assessment&&['A','B'].includes(assessment.grade)&&assessment.expires_on>=today);
}

export function lagosToday(){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}

function validDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;
 const date=new Date(`${value}T00:00:00Z`);
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}

export function validateVerificationDates({grade,registryCheckedOn='',expiresOn='',today=lagosToday()}){
 if(!['A','B'].includes(grade)){
  if(expiresOn)throw Error('A review expiry can only be recorded for grade A or B.');
  return true;
 }
 if(!validDate(registryCheckedOn)||!validDate(expiresOn))throw Error('Grades A and B need a registry check date and expiry.');
 if(!validDate(today)||registryCheckedOn>today)throw Error('The registry check date cannot be in the future.');
 if(expiresOn<=registryCheckedOn)throw Error('The review expiry must be later than the registry check date.');
 return true;
}

export function validateGradeCriteria({grade,rightsBasis,registryStatus,documentChecked,holderChecked,boundaryChecked,authority,reference,registryCheckedOn}){
 if(grade==='A'&&!['owner','joint'].includes(rightsBasis))throw Error('Grade A needs owner or joint rights with independent confirmation.');
 if(grade==='B'&&!['tenant','customary','other'].includes(rightsBasis))throw Error('Grade B needs tenant, customary or other land-use rights.');
 if(registryStatus==='confirmed'&&(!String(authority||'').trim()||!String(reference||'').trim()||!String(registryCheckedOn||'').trim()))throw Error('A confirmed registry status requires a land authority, registry reference and check date.');
 if(!['A','B'].includes(grade))return true;
 if(registryStatus!=='confirmed'||!documentChecked||!holderChecked||!boundaryChecked||!String(authority||'').trim()||!String(reference||'').trim()) {
  const right=grade==='A'?'confirmed ownership':'confirmed land-use rights';
  throw Error(`Grade ${grade} needs ${right}, checked documents, holder and boundary, and a recorded land authority and reference.`);
 }
 return true;
}

export function latestAssessmentsByRegistration(rows=[]) {
 const latest=new Map();
 for(const row of Array.isArray(rows)?rows:[]) {
  if(!row?.registration_id)continue;
  const current=latest.get(row.registration_id);
  if(!current||compareNewestFirst(row,current)<0)latest.set(row.registration_id,row);
 }
 return Object.fromEntries(latest);
}

export function reviewableLandEvidence(rows=[]){
 if(!Array.isArray(rows))return [];
 return rows.filter(row=>row&&row.scan_status==='clean'&&!row.file_removed_at&&one(row.farmshield_land_document_reviews)?.decision==='reviewed');
}

export function linkedAssessmentEvidence({documents=[],evidenceId='',rightsBasis,grade,documentChecked}){
 if(evidenceId&&!documents.some(item=>item.id===evidenceId&&item.rights_basis===rightsBasis))throw Error('Choose reviewed evidence matching the recorded rights basis.');
 if(grade!=='D'&&(!evidenceId||!documentChecked))throw Error('Link reviewed evidence and confirm the supporting document check before recording this grade.');
 return evidenceId||null;
}
