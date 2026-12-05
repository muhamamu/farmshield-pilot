import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ArrowSquareOut,Copy,ShieldCheck} from '@phosphor-icons/react';
import {supabase} from './supabase.mjs';
import {optionalQrCodeSvg} from './qr-code.mjs';
import {certificateIssueInput,activeCertificates} from './certificate-status.mjs';
import {formatAreaHa} from '../shared/farm-boundary.mjs';
import './farm-passport.css';

const watDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const humanDate=value=>new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'});
const rightsLabel={owner:'Owner',tenant:'Tenant or leaseholder',customary:'Customary land use',joint:'Joint rights',other:'Other land-use rights',unknown:'Not recorded'};
export function FarmPassport({owner,farm,registrationId,assessment,navigate}){
 const [passport,setPassport]=useState(null),[certificates,setCertificates]=useState([]),[revoked,setRevoked]=useState(new Set()),[shareName,setShareName]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const refreshVersion=useRef(0),issuing=useRef(false);
 const [loadedAssessment,setLoadedAssessment]=useState(null),[now,setNow]=useState(Date.now);
 const refresh=useCallback(async()=>{
  const version=++refreshVersion.current;
  setError('');setLoadedAssessment(null);setPassport(null);setCertificates([]);setRevoked(new Set());
  if(!supabase||!owner)return;
  try{
   const certificateQuery=assessment?.id
    ?supabase.from('farmshield_certificates').select('id,token,assessment_id,share_farm_name,expires_at,created_at').eq('owner_id',owner).eq('assessment_id',assessment.id).order('created_at',{ascending:false}).limit(20)
    :Promise.resolve({data:[],error:null});
   const [{data:state,error:stateError},{data:rows,error:rowsError}]=await Promise.all([
    supabase.from('farmshield_farm_state').select('passport_id').eq('owner_id',owner).eq('local_farm_id',farm.id).maybeSingle(),
    certificateQuery
   ]);
   if(stateError)throw stateError;if(rowsError)throw rowsError;
   if(version!==refreshVersion.current)return;
   const list=rows||[];let revokedIds=new Set();
   if(list.length){const {data,error:revocationError}=await supabase.from('farmshield_certificate_revocations').select('certificate_id').in('certificate_id',list.map(row=>row.id));if(revocationError)throw revocationError;if(version!==refreshVersion.current)return;revokedIds=new Set((data||[]).map(row=>row.certificate_id));}
   setPassport(state?.passport_id||null);setCertificates(list);setRevoked(revokedIds);setLoadedAssessment(assessment?.id||null);setNow(Date.now());
  }catch(err){if(version===refreshVersion.current)setError(err.message||'Passport details could not be loaded.');}
 },[assessment?.id,farm.id,owner]);
 useEffect(()=>{refresh();return()=>{refreshVersion.current+=1;};},[refresh]);
 useEffect(()=>{const next=Math.min(...certificates.filter(row=>!revoked.has(row.id)&&Date.parse(row.expires_at)>now).map(row=>Date.parse(row.expires_at)));if(!Number.isFinite(next))return;const timer=setTimeout(()=>setNow(Date.now()),Math.min(2147483647,Math.max(0,next-Date.now())));return()=>clearTimeout(timer);},[certificates,revoked,now]);
 useEffect(()=>{setShareName(false);setMessage('');},[farm.id,owner,registrationId]);
 const today=watDate(),eligible=Boolean(registrationId&&assessment&&['A','B'].includes(assessment.grade)&&assessment.expires_on>=today);
 const active=activeCertificates(certificates.filter(row=>row.assessment_id===assessment?.id),revoked,now),ready=Boolean(assessment?.id&&loadedAssessment===assessment.id);
 async function createLink(){
  if(!eligible||!ready||active.length||issuing.current)return;issuing.current=true;setBusy(true);setError('');setMessage('');
  try{
   const assessmentLimit=Date.parse(assessment.expires_on+'T23:59:59+01:00');
   const expiresAt=new Date(Math.min(Date.now()+7*86400000,assessmentLimit)).toISOString();
   const {data,error}=await supabase.from('farmshield_certificates').insert(certificateIssueInput({assessmentId:assessment.id,shareFarmName:shareName,expiresAt})).select('token').single();
   if(error)throw error;if(!data?.token)throw Error('The link could not be created.');
   const url=window.location.origin+'/certificate/'+data.token;await refresh();
   try{await navigator.clipboard.writeText(url);setMessage('A seven-day or assessment-limited verification link was copied.');}catch{setMessage(url);}
  }catch(err){if(err.message?.includes('An active verification link already exists')){await refresh();setError('An active verification link already exists. Use it until it expires or is revoked.');}else setError(err.message||'The verification link could not be created.');}finally{issuing.current=false;setBusy(false);}
 }
 async function revoke(row){setBusy(true);setError('');setMessage('');try{const {error}=await supabase.from('farmshield_certificate_revocations').insert({certificate_id:row.id});if(error&&error.code!=='23505')throw error;await refresh();setMessage('The verification link is revoked.');}catch(err){setError(err.message||'The link could not be revoked.');}finally{setBusy(false);}}
 return <section className="farm-passport" aria-label="Digital Farm Passport"><h3><ShieldCheck size={19}/> Digital Farm Passport</h3><p>This private record gathers your latest reviewed land evidence. A passport or certificate is not a title deed or government decision.</p>{passport?<p><strong>Passport number</strong><br/>{passport}</p>:<p>Passport number will appear after the farm record is initialized.</p>}
  {farm.boundary?.length>=3?<p><strong>Saved land outline</strong><br/>{farm.boundary.length} points · {formatAreaHa(farm.size)} ha ({farm.areaSource==='outline'?'calculated from outline':'farmer-entered area'}){assessment?.boundary_checked?' · checked by reviewer':' · not yet checked'}</p>:<p>Land outline not saved.</p>}
  {assessment&&<div className="passport-assessment"><strong>Latest evidence assessment: Grade {assessment.grade}</strong><p>Rights basis: {rightsLabel[assessment.rights_basis]||'Not recorded'} · register: {assessment.registry_status||'Not recorded'}</p><small>{assessment.registry_checked_on?`Registry checked ${humanDate(assessment.registry_checked_on)}`:'Registry check date not recorded'} · {assessment.expires_on?`review expires ${humanDate(assessment.expires_on)}`:'no expiry recorded'}</small></div>}
  <label className="passport-consent"><input type="checkbox" checked={shareName} onChange={event=>setShareName(event.target.checked)}/>Include this farm’s name on the public verification page</label>
  <button className="secondary" type="button" disabled={!eligible||!ready||Boolean(active.length)||busy||!supabase} onClick={createLink}>{busy?'Working…' :active.length?'Active verification link already exists':'Create a short-lived verification link'}</button>
  {active.length>0&&<p role="status">Use the existing link until it expires or is revoked.</p>}
  {!eligible&&<small>A current Grade A or B assessment with an expiry date is needed to create a certificate.</small>}
  {certificates.filter(row=>row.assessment_id===assessment?.id).map(row=>{const isRevoked=revoked.has(row.id)||new Date(row.expires_at)<=new Date(),url=window.location.origin+'/certificate/'+row.token,qr=isRevoked?null:optionalQrCodeSvg(url);return <article key={row.id}><div><strong>{isRevoked?'Inactive':'Shareable'} certificate</strong><small>Expires {humanDate(row.expires_at)}{row.share_farm_name?' · farm name included':' · farm name hidden'}</small><a href={'/certificate/'+row.token} onClick={event=>{if(navigate&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();navigate('/certificate/'+row.token);}}}>View public verification page <ArrowSquareOut size={15}/></a>{!isRevoked&&(qr?<div className="passport-qr" dangerouslySetInnerHTML={{__html:qr}}/>:<small>QR code unavailable. You can still copy or open the verification link.</small>)}</div><div><button type="button" className="account-text-button" disabled={isRevoked||busy} onClick={async()=>{try{await navigator.clipboard.writeText(url);setMessage('Verification link copied.');}catch{setMessage(url);}}}><Copy size={15}/>Copy link</button>{!isRevoked&&<button type="button" className="account-text-button" disabled={busy} onClick={()=>revoke(row)}>Revoke link</button>}</div></article>;})}
  {error&&<p className="account-error" role="alert">{error}</p>}{message&&<p className="account-success" role="status">{message}</p>}
 </section>;
}
