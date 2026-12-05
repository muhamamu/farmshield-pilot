import test from 'node:test';
import assert from 'node:assert/strict';
import {potentialBoundaryOverlaps,siteCheckInput} from '../src/land-site-check.mjs';

const subject=[[6.5,3.3],[6.5,3.31],[6.51,3.31],[6.51,3.3]];
test('survey input requires valid source, dates, outcomes and a valid boundary',()=>{
 const input=siteCheckInput({kind:'survey',observedOn:'2026-06-01',sourceReference:'Survey ref 8',boundaryText:JSON.stringify(subject),outcome:'consistent',notes:'Corners match source.'},{today:'2026-06-02'});
 assert.deepEqual(input.boundary,subject);assert.equal(input.kind,'survey');
 assert.throws(()=>siteCheckInput({kind:'survey',observedOn:'2026-06-03',sourceReference:'ref',boundaryText:'[]',outcome:'consistent',notes:'ok'},{today:'2026-06-02'}),/date/i);
 assert.throws(()=>siteCheckInput({kind:'survey',observedOn:'2026-06-01',sourceReference:'ref',boundaryText:'bad',outcome:'consistent',notes:'ok'},{today:'2026-06-02'}),/JSON/i);
});

test('inspection reports do not accept a submitted survey boundary',()=>{
 const row=siteCheckInput({kind:'inspection',observedOn:'2026-06-01',sourceReference:'Visit 2',boundaryText:'invalid',outcome:'needs_followup',notes:'Gate locked.'},{today:'2026-06-02'});
 assert.deepEqual(row.boundary,[]);assert.equal(row.outcome,'needs_followup');
});

test('overlap detection flags intersecting submissions but ignores distant farms',()=>{
 const rows=[
  {id:'other',owner_id:'owner-2',local_farm_id:'farm-2',farm_name:'Nearby',boundary:[[6.505,3.305],[6.505,3.315],[6.515,3.315],[6.515,3.305]]},
  {id:'far',farm_name:'Distant',boundary:[[7,4],[7,4.01],[7.01,4.01],[7.01,4]]}
 ];
 assert.deepEqual(potentialBoundaryOverlaps(subject,rows,'current'),[{id:'other',farmName:'Nearby'}]);
 rows.push({id:'older-self',owner_id:'owner-1',local_farm_id:'farm-1',farm_name:'This farm, earlier submission',boundary:subject});
 assert.deepEqual(potentialBoundaryOverlaps(subject,rows,{owner_id:'owner-1',local_farm_id:'farm-1'}),[{id:'other',farmName:'Nearby'}]);
});
