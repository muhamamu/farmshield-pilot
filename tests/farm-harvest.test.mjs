import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestRecord,removeHarvestRecord,saveHarvestRecord} from '../src/farm-harvest.mjs';

const base={id:'00000000-0000-4000-8000-000000000001',date:'2026-06-01',crop:'Maize',amount:'125.5',unit:'kg',plotId:'plot-1',notes:'Stored dry'};

test('harvest records normalize values and retain farm plot context',()=>{
 assert.deepEqual(harvestRecord({...base,crop:' Maize ',amount:'125.5'},{today:'2026-06-02'}),{...base,crop:'Maize',amount:125.5});
});

test('harvest rejects invalid quantities, units, dates and future entries',()=>{
 assert.throws(()=>harvestRecord({...base,amount:'0'},{today:'2026-06-02'}),/amount/i);
 assert.throws(()=>harvestRecord({...base,unit:'unknown'},{today:'2026-06-02'}),/unit/i);
 assert.throws(()=>harvestRecord({...base,date:'2026-02-30'},{today:'2026-06-02'}),/date/i);
 assert.throws(()=>harvestRecord({...base,date:'2026-06-03'},{today:'2026-06-02'}),/future/i);
});

test('harvest records save newest first and can be removed',()=>{
 const older={...base,id:'00000000-0000-4000-8000-000000000002',date:'2026-05-01'};
 const records=saveHarvestRecord([older],base,{today:'2026-06-02'});
 assert.equal(records[0].date,'2026-06-01');
 assert.deepEqual(removeHarvestRecord(records,base.id),[older]);
});
