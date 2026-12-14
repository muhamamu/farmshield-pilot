import test from 'node:test';
import assert from 'node:assert/strict';
import {submissionSnapshot,latestSubmissions,decisionFor,snapshotMatches,validateReview,reviewActions} from '../src/registration-review.mjs';
const farm={id:'test',name:'Kura farm',crop:'Maize',size:2.5,location:'Kura',point:{lat:11.77,lon:8.43},notes:'private observation',soil:'Dry'};
const contact={farmerName:'Amina Musa',phone:'+234 800 123 4567'};
test('submission shares only farm identity, location and explicit contact details',()=>{
  const row=submissionSnapshot(farm,contact);
  assert.equal(row.latitude,11.77);assert.equal(row.area_ha,2.5);assert.equal(row.farmer_name,'Amina Musa');
  assert.equal('notes' in row,false);assert.equal('soil' in row,false);assert.equal('status' in row,false);assert.equal('owner_id' in row,false);
});
test('submission requires meaningful contact and valid coordinates',()=>{
  assert.throws(()=>submissionSnapshot({...farm,point:null},contact),/location/);
  assert.throws(()=>submissionSnapshot({...farm,point:{lat:91,lon:8}},contact),/location/);
  assert.throws(()=>submissionSnapshot(farm,{...contact,phone:'hi'}),/phone/);
  assert.throws(()=>submissionSnapshot({...farm,size:Infinity},contact),/details/);
  assert.throws(()=>submissionSnapshot({...farm,boundary:[[11,8],[11,8],[11,8]]},contact),/outline/);
});
test('newest submission is isolated by owner and local farm',()=>{
  const rows=[{id:'old',owner_id:'a',local_farm_id:'x',created_at:'2026-01-01'}, {id:'other-owner',owner_id:'b',local_farm_id:'x',created_at:'2026-01-02'}, {id:'new',owner_id:'a',local_farm_id:'x',created_at:'2026-01-03'}];
  assert.deepEqual(latestSubmissions(rows).map(r=>r.id),['new','other-owner']);
});
test('latest submission tie-breaks by descending id to match certificate status ordering',()=>{
  const rows=[
    {id:'00000000-0000-4000-8000-000000000001',owner_id:'a',local_farm_id:'x',created_at:'2026-01-03T12:00:00.000Z'},
    {id:'00000000-0000-4000-8000-000000000002',owner_id:'a',local_farm_id:'x',created_at:'2026-01-03T12:00:00.000Z'},
  ];
  assert.deepEqual(latestSubmissions(rows).map(r=>r.id),['00000000-0000-4000-8000-000000000002']);
  const submillisecond=[
    {...rows[0],id:'00000000-0000-4000-8000-000000000009',created_at:'2026-01-03T12:00:00.000001+00:00'},
    {...rows[0],id:'00000000-0000-4000-8000-000000000001',created_at:'2026-01-03T07:00:00.000002-05:00'},
  ];
  assert.equal(latestSubmissions(submillisecond)[0].id,'00000000-0000-4000-8000-000000000001');
});
test('review decisions support the unique foreign key one-to-one API response',()=>{
  const review={status:'approved',notes:'Checked',created_at:'2026-11-14'};
  assert.equal(decisionFor({farmshield_reviews:review}),review);
  assert.equal(decisionFor({farmshield_reviews:[review]}),review);
  assert.equal(decisionFor({farmshield_reviews:null}),null);
});
test('approval applies only to matching submitted details and outline',()=>{
  const row=submissionSnapshot(farm,contact);assert.equal(snapshotMatches(farm,row),true);
  assert.equal(snapshotMatches({...farm,crop:'Rice'},row),false);
  assert.equal(snapshotMatches({...farm,point:{lat:12,lon:8}},row),false);
  assert.equal(snapshotMatches({...farm,boundary:[[11,8],[12,8],[12,9]]},row),false);
  assert.equal(snapshotMatches({...farm,notes:'new private note'},row),true);
  assert.equal(snapshotMatches(farm,{...row,latitude:String(row.latitude),longitude:String(row.longitude),area_ha:String(row.area_ha)}),true);
  assert.equal(snapshotMatches(farm,{...row,latitude:null}),false);
  assert.equal(snapshotMatches(farm,{...row,area_ha:row.area_ha+4.44e-15}),true);
  assert.equal(snapshotMatches(farm,{...row,area_ha:row.area_ha+0.0001}),false);
});
test('approval requires all review checks; every decision requires explanatory notes',()=>{
  assert.throws(()=>validateReview('approved','Checked',{location:true,details:true,contact:false}),/Check/);
  assert.throws(()=>validateReview('rejected',' ',{}),/notes/);
  assert.throws(()=>validateReview('pending','Test',{}),/decision/);
  assert.doesNotThrow(()=>validateReview('approved','Checked the location and contacted farmer',{location:true,details:true,contact:true}));
  assert.doesNotThrow(()=>validateReview('changes_requested','Move the pin to the actual field.',{}));
  assert.equal(decisionFor({farmshield_reviews:[]}),null);
});
test('a matching pending submission can add private drafts and resubmit after a clean scan',()=>{
  const pending={row:{id:'pending'},status:'pending',matches:true,needsImprovements:false,draftIntakeEnabled:true,draftIds:[]};
  assert.deepEqual(reviewActions(pending),{showDrafts:true,showSubmit:false});
  assert.deepEqual(reviewActions({...pending,draftIds:['clean-draft']}),{showDrafts:true,showSubmit:true});
});
test('non-pending rows retain the existing evidence update rules',()=>{
  assert.deepEqual(reviewActions({row:{id:'approved'},status:'approved',matches:true,needsImprovements:false,draftIntakeEnabled:true,draftIds:[]}),{showDrafts:false,showSubmit:false});
  assert.deepEqual(reviewActions({row:{id:'changes'},status:'changes_requested',matches:true,needsImprovements:true,draftIntakeEnabled:true,draftIds:[]}),{showDrafts:true,showSubmit:true});
});

test('edited farm details cannot inherit a prior assessment',async()=>{
 const {currentAssessment}=await import('../src/registration-review.mjs');
 const row={...submissionSnapshot(farm,contact),id:'first'};
 const assessments={first:{id:'grade',grade:'A',boundary_checked:true}};
 assert.equal(currentAssessment(farm,row,assessments),assessments.first);
 assert.equal(currentAssessment({...farm,name:'Different'},row,assessments),null);
 assert.equal(currentAssessment({...farm,boundary:[[1,1],[2,2],[1,2]]},row,assessments),null);
 assert.equal(currentAssessment(farm,{...row,id:'second'},assessments),null);
 assert.equal(currentAssessment(farm,null,assessments),null);
});
test('both submission paths refresh once after commit without a second read',async()=>{
 const {submitRegistration}=await import('../src/registration-review.mjs');
 for(const drafts of [null,[],['document']]){
  const payload=submissionSnapshot(farm,contact),events=[];
  let error=null;
  const client={
   from(table){assert.equal(table,'farmshield_registrations');return this},
   insert(data){assert.deepEqual(data,{...payload,owner_id:'owner'});events.push('insert');return {error}},
   rpc(name,data){assert.equal(name,'farmshield_submit_with_documents');assert.deepEqual(data,{farm_data:payload,draft_ids:drafts});events.push('rpc');return {error}}
  };
  const submit=()=>submitRegistration(client,'owner',payload,drafts,()=>events.push('refresh'));
  const write=drafts?'rpc':'insert';
  await submit();
  assert.deepEqual(events,[write,'refresh']);
  events.length=0;
  error=new Error('write failed');
  await assert.rejects(submit,/write failed/);
  assert.deepEqual(events,[write]);
 }
});

test('signed-out startup and account switches never expose missing or previous review state',async()=>{
 const {reviewsForOwner}=await import('../src/registration-review.mjs');
 const reviews={owner:'A',registrations:new Map()};
 assert.deepEqual(reviewsForOwner(null,undefined),{});
 assert.deepEqual(reviewsForOwner(null,'A'),{});
 assert.deepEqual(reviewsForOwner(reviews,'B'),{});
 assert.deepEqual(reviewsForOwner(reviews,undefined),{});
 assert.equal(reviewsForOwner(reviews,'A'),reviews);
});
