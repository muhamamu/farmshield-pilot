import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSeasonStep,seasonStepStatus,toggleSeasonStep} from '../src/season-calendar.mjs';

test('calendar saves one dated step per activity and keeps entries ordered',()=>{
 const first=saveSeasonStep([],{kind:'planting',date:'2026-06-01'});
 const second=saveSeasonStep(first,{kind:'harvest',date:'2026-10-01'});
 const updated=saveSeasonStep(second,{kind:'planting',date:'2026-06-10'});
 assert.deepEqual(updated,[{kind:'planting',date:'2026-06-10',completed:false},{kind:'harvest',date:'2026-10-01',completed:false}]);
});

test('calendar rejects unknown steps and invalid calendar dates',()=>{
 assert.throws(()=>saveSeasonStep([],{kind:'unknown',date:'2026-06-01'}),/activity/i);
 assert.throws(()=>saveSeasonStep([],{kind:'planting',date:'2026-02-30'}),/date/i);
});

test('calendar progress can be toggled and reports due state',()=>{
 const rows=[{kind:'weeding',date:'2026-06-01',completed:false}];
 assert.equal(seasonStepStatus(rows[0],'2026-06-02'),'Past due');
 const done=toggleSeasonStep(rows,'weeding',true);
 assert.equal(seasonStepStatus(done[0],'2026-06-02'),'Complete');
});
