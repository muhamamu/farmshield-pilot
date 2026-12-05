import test from 'node:test';
import assert from 'node:assert/strict';
import {landIssueFindingInput,landIssueInput,renewalRequestInput} from '../src/land-issues.mjs';

test('land issues keep report category, date and farmer description',()=>{
 assert.deepEqual(landIssueInput({category:'encumbrance',reportedOn:'2026-04-01',description:'A restriction appears on the lease.'},'2026-04-02'),{category:'encumbrance',reported_on:'2026-04-01',description:'A restriction appears on the lease.'});
});
test('finding outcomes requiring a conclusion need a source reference',()=>{
 assert.throws(()=>landIssueFindingInput({outcome:'confirmed',checkedOn:'2026-04-01',notes:'Confirmed.'},'2026-04-02'),/reference/i);
 assert.equal(landIssueFindingInput({outcome:'investigating',checkedOn:'2026-04-01',notes:'Requesting a registry copy.'},'2026-04-02').source_reference,null);
});
test('reports, findings and renewal requests reject future or oversized input',()=>{
 assert.throws(()=>landIssueInput({category:'dispute',reportedOn:'2026-04-03',description:'Issue.'},'2026-04-02'),/date/i);
 assert.throws(()=>landIssueFindingInput({outcome:'resolved',checkedOn:'2026-04-01',sourceReference:'R1',notes:''},'2026-04-02'),/notes/i);
 assert.throws(()=>renewalRequestInput('  '),/why/i);
 assert.deepEqual(renewalRequestInput('New registry record available'),{reason:'New registry record available'});
});
