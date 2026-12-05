import test from 'node:test';
import assert from 'node:assert/strict';
import {checkCertificate,certificateIssueInput,activeCertificates} from '../src/certificate-status.mjs';

const token='00000000-0000-4000-8000-000000000001';
test('only unexpired and unrevoked links prevent a new certificate',()=>{
 const now=Date.parse('2026-12-04T12:00:00Z');
 const rows=[{id:'active',expires_at:'2026-12-05T12:00:00Z'},{id:'expired',expires_at:'2026-12-04T12:00:00Z'},{id:'revoked',expires_at:'2026-12-05T12:00:00Z'}];
 assert.deepEqual(activeCertificates(rows,new Set(['revoked']),now).map(row=>row.id),['active']);
 assert.equal(activeCertificates(rows,new Set(['revoked']),Date.parse('2026-12-05T12:00:00Z')).length,0);
});
test('certificate creation relies on the signed-in account instead of accepting a caller-supplied owner',()=>{
 const input=certificateIssueInput({assessmentId:token,shareFarmName:false,expiresAt:'2026-12-01T00:00:00.000Z'});
 assert.deepEqual(input,{assessment_id:token,share_farm_name:false,expires_at:'2026-12-01T00:00:00.000Z'});
 assert.equal(Object.hasOwn(input,'owner_id'),false);
 assert.throws(()=>certificateIssueInput({assessmentId:'invalid',shareFarmName:false,expiresAt:'2026-12-01T00:00:00.000Z'}),/assessment/i);
});
test('certificate check accepts only a valid token and returns limited status data',async()=>{
 let call;
 const result=await checkCertificate({rpc:async(...args)=>{call=args;return {data:{status:'current_record',certificate_number:'FSC-1',grade:'A'},error:null};}},token);
 assert.deepEqual(call,['farmshield_check_certificate',{share_token:token}]);assert.equal(result.status,'current_record');
});
test('certificate check does not leak backend errors or accept unknown responses',async()=>{
 await assert.rejects(checkCertificate({rpc:async()=>({data:null,error:{message:'private database detail'}})},token),/temporarily unavailable/i);
 await assert.rejects(checkCertificate({rpc:async()=>({data:{status:'other'},error:null})},token),/temporarily unavailable/i);
 await assert.rejects(checkCertificate({rpc:async()=>({})},'invalid'),/not valid/i);
});
