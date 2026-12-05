import test from 'node:test';
import assert from 'node:assert/strict';
import {addCropHealthCheck,cropHealthGuidance,normalizeCropHealthCheck,removeCropHealthCheck} from '../src/farm-health.mjs';

const base={id:'00000000-0000-4000-8000-000000000001',date:'2026-06-10',symptom:'wilting',affectedArea:'patch',notes:'Dry patch near the east edge'};
test('preliminary field guide lists checks without diagnosing the cause',()=>{
 const guidance=cropHealthGuidance('wilting');assert.match(guidance.checks.join(' '),/soil moisture/i);assert.match(guidance.scope,/cannot identify/i);assert.match(guidance.followUp,/soil condition/i);
});
test('field checks validate dates, symptoms, extent and note length',()=>{
 assert.throws(()=>normalizeCropHealthCheck({...base,date:'2026-02-30'}),/date/i);
 assert.throws(()=>normalizeCropHealthCheck({...base,date:'2999-01-01'}),/future/i);
 assert.throws(()=>normalizeCropHealthCheck({...base,symptom:'disease_guess'}),/field change/i);
 assert.throws(()=>normalizeCropHealthCheck({...base,affectedArea:'whole_country'}),/how much/i);
 assert.throws(()=>normalizeCropHealthCheck({...base,notes:'x'.repeat(601)}),/600 characters/i);
});
test('farm field checks sort newest first and can be removed or replaced',()=>{
 const later={...base,id:'00000000-0000-4000-8000-000000000002',date:'2026-06-11',symptom:'pest_signs'};
 const saved=addCropHealthCheck([],base),both=addCropHealthCheck(saved,later),revised=addCropHealthCheck(both,{...base,notes:'Rechecked roots'});
 assert.deepEqual(both.map(row=>row.date),['2026-06-11','2026-06-10']);assert.equal(revised.length,2);assert.equal(revised[1].notes,'Rechecked roots');
 assert.equal(removeCropHealthCheck(revised,base.id).length,1);
});
