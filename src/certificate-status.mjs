const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function activeCertificates(rows,revoked,now=Date.now()){
 return rows.filter(row=>!revoked.has(row.id)&&Date.parse(row.expires_at)>now);
}
export function certificateIssueInput({assessmentId,shareFarmName,expiresAt}){
 if(!UUID.test(assessmentId||''))throw Error('A valid assessment is required to issue a certificate.');
 if(typeof shareFarmName!=='boolean'||!Number.isFinite(Date.parse(expiresAt||'')))throw Error('Choose a valid certificate expiry and sharing preference.');
 return {assessment_id:assessmentId,share_farm_name:shareFarmName,expires_at:expiresAt};
}
export async function checkCertificate(client,token){
 if(!UUID.test(token||''))throw Error('This verification link is not valid.');
 if(!client)throw Error('Certificate checking is temporarily unavailable.');
 const {data,error}=await client.rpc('farmshield_check_certificate',{share_token:token});
 if(error)throw Error('Certificate checking is temporarily unavailable.');
 if(!data||!['current_record','recheck_required','unavailable'].includes(data.status))throw Error('Certificate checking is temporarily unavailable.');
 if(data.status==='current_record'&&(!['A','B'].includes(data.grade)||typeof data.certificate_number!=='string'))throw Error('Certificate checking is temporarily unavailable.');
 return data;
}
