import assert from 'node:assert/strict';
import test from 'node:test';
import {mergeBackup,validateBackup} from '../src/farm-backup.mjs';
const farm=(id,name=id)=>({id,name,crop:'Maize',location:'Kano',size:1});
test('restore keeps local edits and tombstones while adding missing cloud farms',()=>{
 const local={version:1,farms:[farm('a','Local')],removedFarms:[farm('b')]};
 const remote={version:1,farms:[farm('a','Cloud'),farm('b'),farm('c')],removedFarms:[farm('d')]};
 const result=mergeBackup(local,remote);
 assert.deepEqual(result.farms.map(f=>f.id),['a','c']); assert.equal(result.farms[0].name,'Local');
 assert.deepEqual(result.removedFarms.map(f=>f.id),['b','d']);
});
test('backup validation rejects malformed records before restore',()=>{
 for(const payload of [{version:2,farms:[],removedFarms:[]},{version:1,farms:[farm('a'),farm('a')],removedFarms:[]},{version:1,farms:[{...farm('a'),point:{lat:NaN,lon:8}}],removedFarms:[]}])assert.throws(()=>validateBackup(payload));
});
test('valid farm outlines survive a backup round trip',()=>{
 const payload={version:1,farms:[{...farm('a'),boundary:[[12,8],[12.01,8],[12,8.01]],notes:'Dry soil'}],removedFarms:[]};
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(payload))),payload);
});
test('valid field-health checks survive a backup round trip and malformed checks are rejected',()=>{
 const payload={version:1,farms:[{...farm('a'),cropHealthChecks:[{id:'00000000-0000-4000-8000-000000000001',date:'2026-06-10',symptom:'wilting',affectedArea:'patch',notes:'Dry patch'}]}],removedFarms:[]};
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(payload))),payload);
 assert.throws(()=>validateBackup({version:1,farms:[{...farm('a'),cropHealthChecks:[{...payload.farms[0].cropHealthChecks[0],symptom:'made-up'}]}],removedFarms:[]}),/crop-health/i);
});
test('satellite observations survive a backup round trip and invalid index values are rejected',()=>{
 const payload={version:1,farms:[{...farm('a'),satelliteObservations:[{id:'00000000-0000-4000-8000-000000000001',date:'2026-06-10',ndvi:0.42,cloudCoverPct:12.5,sceneId:'S2A_SAMPLE',notes:'Source value'}]}],removedFarms:[]};
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(payload))),payload);
 assert.throws(()=>validateBackup({version:1,farms:[{...farm('a'),satelliteObservations:[{...payload.farms[0].satelliteObservations[0],ndvi:2}]}],removedFarms:[]}),/satellite observations/i);
});

test('plot records are checked before restore and cloud save',async()=>{
 const {farmPayload}=await import('../src/cloud-farms.mjs');
 const plot={id:'p',name:'North',crop:'Yam',areaHa:1};
 const record={...farm(crypto.randomUUID()),plots:[plot]};
 assert.deepEqual(farmPayload(record).plots,[plot]);
 for(const plots of [null,{},[null],[plot,plot],[{...plot,name:{}}],[{...plot,areaHa:-1}],[{...plot,boundary:[[1,1]]}]]){
  const bad={...record,plots};
  assert.throws(()=>validateBackup({version:1,farms:[],removedFarms:[bad]}),/plot/i);
  assert.throws(()=>farmPayload(bad),/plot/i);
 }
});

test('a malformed stored plot leaves other cloud farms available without discarding source data',async()=>{
 const {farmsWithValidPlots}=await import('../src/cloud-farms.mjs');
 const good=farm('A'),bad={...farm('B'),plots:[null]};
 const result=farmsWithValidPlots([bad,good]);
 assert.deepEqual(result.farms,[good]);
 assert.match(result.error,/Invalid plot data.*B/);
 assert.deepEqual(bad.plots,[null]);
});
