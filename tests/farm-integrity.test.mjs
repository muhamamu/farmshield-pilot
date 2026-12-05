import test from 'node:test';
import assert from 'node:assert/strict';
import {appealReviewInput,integrityCaseInput,integrityDecisionInput,integrityExplanation} from '../src/farm-integrity.mjs';

test('integrity cases require a specific allowed concern and source-backed description',()=>{
 assert.deepEqual(integrityCaseInput({category:'conflicting_claim',description:'Registry extract conflicts with the submitted lease.'}),{category:'conflicting_claim',description:'Registry extract conflicts with the submitted lease.',document_id:null});
 assert.throws(()=>integrityCaseInput({category:'missing_title',description:'No title'}),/concern/i);
});
test('confirmed misrepresentation waits for response or seven days and requires evidence',()=>{
 assert.throws(()=>integrityDecisionInput({outcome:'confirmed_misrepresentation',notes:'Confirmed.'},{canConfirm:false}),/seven-day/i);
 assert.throws(()=>integrityDecisionInput({outcome:'confirmed_misrepresentation',notes:'Confirmed.'},{canConfirm:true}),/reference/i);
 assert.equal(integrityDecisionInput({outcome:'confirmed_misrepresentation',evidenceReference:'Registry record 48',notes:'Records differ.'},{canConfirm:true}).outcome,'confirmed_misrepresentation');
});
test('farmer response and independent appeal reviews are required and validated',()=>{
 assert.throws(()=>integrityExplanation('   '),/response/i);
 assert.throws(()=>appealReviewInput({outcome:'overturned',evidenceReference:'Ref',notes:'Independent.'},{independent:false}),/independent/i);
 assert.deepEqual(appealReviewInput({outcome:'upheld',evidenceReference:'Ref 42',notes:'Reviewed independently.'},{independent:true}),{outcome:'upheld',evidence_reference:'Ref 42',notes:'Reviewed independently.'});
});
