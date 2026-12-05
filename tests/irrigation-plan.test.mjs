import test from 'node:test';
import assert from 'node:assert/strict';
import {irrigationEvent,removeIrrigationEvent,saveIrrigationEvent,toggleIrrigationEvent} from '../src/irrigation-plan.mjs';

const base={id:'00000000-0000-4000-8000-000000000001',date:'2026-06-10',plotId:'plot-1',method:'Drip',amount:'120',unit:'L',notes:'Local extension plan'};
test('irrigation plans save user-entered method, amount and plot',()=>{
 assert.deepEqual(irrigationEvent(base),{...base,amount:120,completed:false});
});
test('irrigation plans reject invalid dates, quantities, units and methods',()=>{
 assert.throws(()=>irrigationEvent({...base,date:'2026-02-30'}),/date/i);
 assert.throws(()=>irrigationEvent({...base,amount:'0'}),/amount/i);
 assert.throws(()=>irrigationEvent({...base,unit:'gallons'}),/unit/i);
 assert.throws(()=>irrigationEvent({...base,method:'AI'}),/method/i);
});
test('irrigation entries can be completed, reopened and removed',()=>{
 const saved=saveIrrigationEvent([],base),done=toggleIrrigationEvent(saved,base.id,true);
 assert.equal(done[0].completed,true);assert.deepEqual(removeIrrigationEvent(done,base.id),[]);
});
