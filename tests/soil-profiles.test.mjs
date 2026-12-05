import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoilProfile,removeSoilProfile,saveSoilProfile} from '../src/soil-profiles.mjs';

const base={id:'00000000-0000-4000-8000-000000000001',date:'2026-04-12',texture:'Loamy',drainage:'Good',ph:'6.4',source:'Soil laboratory',plotId:'plot-1',notes:'Sample FS-14'};

test('soil profiles retain date, source, measurements and plot context',()=>{
 assert.deepEqual(createSoilProfile(base,{today:'2026-04-13'}),{...base,ph:6.4});
});

test('soil profiles reject invalid pH, future dates and unknown sources',()=>{
 assert.throws(()=>createSoilProfile({...base,ph:'14.1'},{today:'2026-04-13'}),/pH/i);
 assert.throws(()=>createSoilProfile({...base,date:'2026-04-14'},{today:'2026-04-13'}),/future/i);
 assert.throws(()=>createSoilProfile({...base,source:'Unverified'},{today:'2026-04-13'}),/details/i);
});

test('soil profiles can be added chronologically and removed',()=>{
 const older={...base,id:'00000000-0000-4000-8000-000000000002',date:'2026-03-01'};
 const list=saveSoilProfile([older],base,{today:'2026-04-13'});
 assert.equal(list[0].date,'2026-04-12');
 assert.deepEqual(removeSoilProfile(list,base.id),[older]);
});
