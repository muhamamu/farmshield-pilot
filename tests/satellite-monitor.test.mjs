import test from 'node:test';
import assert from 'node:assert/strict';
import {addSatelliteObservation,normalizeSatelliteObservation,removeSatelliteObservation} from '../src/satellite-monitor.mjs';

const base={id:'00000000-0000-4000-8000-000000000001',date:'2026-06-10',ndvi:'0.42',cloudCoverPct:'12.5',sceneId:'S2A_SAMPLE',notes:'Visible cloud to the west'};
test('satellite observations retain the farmer-entered index, source and scene conditions',()=>{
 assert.deepEqual(normalizeSatelliteObservation(base),{...base,ndvi:0.42,cloudCoverPct:12.5});
});
test('satellite observations reject future dates and invalid index/cloud values',()=>{
 assert.throws(()=>normalizeSatelliteObservation({...base,date:'2999-01-01'}),/future/i);
 assert.throws(()=>normalizeSatelliteObservation({...base,ndvi:'1.1'}),/from -1 to 1/i);
 assert.throws(()=>normalizeSatelliteObservation({...base,ndvi:''}),/from -1 to 1/i);
 assert.throws(()=>normalizeSatelliteObservation({...base,cloudCoverPct:'101'}),/cloud cover/i);
});
test('satellite observations sort by acquisition date and can be edited or removed',()=>{
 const next={...base,id:'00000000-0000-4000-8000-000000000002',date:'2026-06-11',ndvi:'0.5',cloudCoverPct:''};
 const saved=addSatelliteObservation([],base),both=addSatelliteObservation(saved,next),edited=addSatelliteObservation(both,{...base,ndvi:'0.3'});
 assert.deepEqual(both.map(item=>item.date),['2026-06-10','2026-06-11']);assert.equal(edited[0].ndvi,0.3);assert.deepEqual(removeSatelliteObservation(edited,next.id),[edited[0]]);
});
