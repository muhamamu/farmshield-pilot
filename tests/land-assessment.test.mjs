import test from 'node:test';
import assert from 'node:assert/strict';
import {latestAssessmentsByRegistration,linkedAssessmentEvidence,reviewableLandEvidence,validateGradeCriteria,validateVerificationDates} from '../src/land-assessment.mjs';

const reviewed={id:'doc-1',rights_basis:'tenant',scan_status:'clean',farmshield_land_document_reviews:[{decision:'reviewed'}]};

test('latest assessment selection follows created_at then descending id',()=>{
 const rows=[
  {id:'00000000-0000-4000-8000-000000000001',registration_id:'reg-1',created_at:'2026-01-01T12:00:00.000Z',grade:'C'},
  {id:'00000000-0000-4000-8000-000000000002',registration_id:'reg-1',created_at:'2026-01-01T12:00:00.000Z',grade:'B'},
  {id:'00000000-0000-4000-8000-000000000003',registration_id:'reg-1',created_at:'2025-12-31T12:00:00.000Z',grade:'D'},
  {id:'00000000-0000-4000-8000-000000000004',registration_id:'reg-2',created_at:'2026-01-01T12:00:00.000Z',grade:'D'},
 ];
 const latest=latestAssessmentsByRegistration(rows);
 assert.equal(latest['reg-1'].id,'00000000-0000-4000-8000-000000000002');
 assert.equal(latest['reg-1'].grade,'B');
 assert.equal(latest['reg-2'].id,'00000000-0000-4000-8000-000000000004');
 const submillisecond=latestAssessmentsByRegistration([
  {id:'00000000-0000-4000-8000-000000000009',registration_id:'reg-3',created_at:'2026-01-01T12:00:00.000001Z'},
  {id:'00000000-0000-4000-8000-000000000001',registration_id:'reg-3',created_at:'2026-01-01T12:00:00.000002Z'},
 ]);
 assert.equal(submillisecond['reg-3'].id,'00000000-0000-4000-8000-000000000001');
});

test('assessment choices include only clean, retained, reviewed documents',()=>{
 const rows=[reviewed,{...reviewed,id:'pending',farmshield_land_document_reviews:null},{...reviewed,id:'infected',scan_status:'infected'},{...reviewed,id:'removed',file_removed_at:'2026-11-26T00:00:00Z'}];
 assert.deepEqual(reviewableLandEvidence(rows),[reviewed]);
});

test('grades A, B and C require a linked reviewed document with the same rights basis',()=>{
 for(const grade of ['A','B','C']){
  assert.throws(()=>linkedAssessmentEvidence({documents:[reviewed],evidenceId:'',rightsBasis:'tenant',grade,documentChecked:true}),/Link reviewed evidence/);
  assert.throws(()=>linkedAssessmentEvidence({documents:[reviewed],evidenceId:'doc-1',rightsBasis:'owner',grade,documentChecked:true}),/matching the recorded rights basis/);
  assert.throws(()=>linkedAssessmentEvidence({documents:[reviewed],evidenceId:'doc-1',rightsBasis:'tenant',grade,documentChecked:false}),/Link reviewed evidence/);
  assert.equal(linkedAssessmentEvidence({documents:[reviewed],evidenceId:'doc-1',rightsBasis:'tenant',grade,documentChecked:true}),'doc-1');
 }
});

test('grade D can record an unverified result without inventing linked evidence',()=>{
 assert.equal(linkedAssessmentEvidence({documents:[],evidenceId:'',rightsBasis:'unknown',grade:'D',documentChecked:false}),null);
});

test('grades A and B require a past-or-today registry check and a later expiry',()=>{
 for(const grade of ['A','B']){
  assert.throws(()=>validateVerificationDates({grade,registryCheckedOn:'',expiresOn:'2027-01-01',today:'2026-12-01'}),/registry check date and expiry/);
  assert.throws(()=>validateVerificationDates({grade,registryCheckedOn:'2026-12-02',expiresOn:'2027-01-01',today:'2026-12-01'}),/cannot be in the future/);
  assert.throws(()=>validateVerificationDates({grade,registryCheckedOn:'2026-12-01',expiresOn:'2026-12-01',today:'2026-12-01'}),/expiry must be later/);
  assert.equal(validateVerificationDates({grade,registryCheckedOn:'2026-12-01',expiresOn:'2027-01-01',today:'2026-12-01'}),true);
 }
 assert.equal(validateVerificationDates({grade:'C',registryCheckedOn:'',expiresOn:'',today:'2026-12-01'}),true);
});

test('grade rights requirements match the database and support joint ownership',()=>{
 const common={registryStatus:'confirmed',documentChecked:true,holderChecked:true,boundaryChecked:true,authority:'Registry',reference:'REF-1',registryCheckedOn:'2026-12-02'};
 assert.equal(validateGradeCriteria({grade:'A',rightsBasis:'joint',...common}),true);
 assert.throws(()=>validateGradeCriteria({grade:'A',rightsBasis:'tenant',...common}),/Grade A needs owner or joint rights/);
 assert.equal(validateGradeCriteria({grade:'B',rightsBasis:'customary',...common}),true);
 assert.throws(()=>validateGradeCriteria({grade:'B',rightsBasis:'joint',...common}),/Grade B needs tenant, customary or other land-use rights/);
});

test('confirmed registry status requires an authority, reference and check date for every grade',()=>{
 const missing={rightsBasis:'unknown',registryStatus:'confirmed',documentChecked:false,holderChecked:false,boundaryChecked:false,authority:'',reference:'',registryCheckedOn:''};
 assert.throws(()=>validateGradeCriteria({grade:'D',...missing}),/confirmed registry status requires a land authority, registry reference and check date/);
 assert.throws(()=>validateGradeCriteria({grade:'C',...missing,authority:'State registry',reference:'QA-1'}),/confirmed registry status requires a land authority, registry reference and check date/);
 assert.doesNotThrow(()=>validateGradeCriteria({grade:'D',...missing,registryStatus:'not_checked'}));
});

test('passport and verification use the same inclusive expiry day',async()=>{
 const {isVerified}=await import('../src/land-assessment.mjs');
 const today='2026-12-14';
 for(const grade of ['A','B','C','D']){
  assert.equal(isVerified({grade,expires_on:today},today),['A','B'].includes(grade));
 }
 for(const expires_on of ['2026-12-13',null,undefined,'']){
  assert.equal(isVerified({grade:'A',expires_on},today),false);
 }
 assert.equal(isVerified(null,today),false);
});
