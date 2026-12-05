import test from 'node:test';
import assert from 'node:assert/strict';
import {farmPayload,saveCloudFarm} from '../src/cloud-farms.mjs';
import {validateBackup} from '../src/farm-backup.mjs';
import {saveFarmPlot} from '../src/farm-plots.mjs';
import {saveSeasonStep,toggleSeasonStep,SEASON_STEPS} from '../src/season-calendar.mjs';
import {saveHarvestRecord} from '../src/farm-harvest.mjs';
import {saveSoilProfile} from '../src/soil-profiles.mjs';
import {saveIrrigationEvent} from '../src/irrigation-plan.mjs';
import {addCropHealthCheck} from '../src/farm-health.mjs';
import {addSatelliteObservation} from '../src/satellite-monitor.mjs';

test('farm records survive a complete season workflow, account save and backup validation',async()=>{
 const farmId='11111111-1111-4111-8111-111111111111';
 const farm={id:farmId,name:'Synthetic season farm',crop:'Maize',size:2,location:'Test location',point:{lat:11.005,lon:8.005},boundary:[[11,8],[11.01,8],[11.01,8.01],[11,8.01]]};
 farm.plots=saveFarmPlot({plots:[],farmArea:farm.size,farmBoundary:farm.boundary,draft:{id:'plot-1',name:'North plot',crop:'Maize',areaHa:0.5,boundary:[[11.002,8.002],[11.004,8.002],[11.004,8.004],[11.002,8.004]]}});
 farm.seasonCalendar=SEASON_STEPS.reduce((calendar,[kind],index)=>saveSeasonStep(calendar,{kind,date:`2026-${String(index+1).padStart(2,'0')}-10`}),[]);
 farm.seasonCalendar=toggleSeasonStep(farm.seasonCalendar,'planting',true);
 farm.harvestRecords=saveHarvestRecord([],{id:'22222222-2222-4222-8222-222222222222',date:'2026-10-20',crop:'Maize',amount:12,unit:'bags',plotId:'plot-1',notes:'First plot harvest'},{today:'2026-11-26'});
 farm.soilProfiles=saveSoilProfile([],{id:'33333333-3333-4333-8333-333333333333',date:'2026-10-01',texture:'Loamy',drainage:'Good',ph:6.4,source:'Soil laboratory',plotId:'plot-1',notes:'Synthetic sample'} ,{today:'2026-11-26'});
 farm.irrigationEvents=saveIrrigationEvent([],{id:'44444444-4444-4444-8444-444444444444',date:'2026-10-03',plotId:'plot-1',method:'Drip',amount:40,unit:'mm',notes:'Farmer plan',completed:true});
 farm.cropHealthChecks=addCropHealthCheck([],{id:'55555555-5555-4555-8555-555555555555',date:'2026-10-05',symptom:'yellowing',affectedArea:'patch',notes:'Compared affected plants with nearby healthy plants'});
 farm.satelliteObservations=addSatelliteObservation([],{id:'66666666-6666-4666-8666-666666666666',date:'2026-10-07',ndvi:0.42,cloudCoverPct:12,sceneId:'SYNTHETIC-SCENE',notes:'Farmer-entered source observation'});

 let written;
 const client={from(table){assert.equal(table,'farmshield_farms');return{insert(row){written=row;return{select(){return{maybeSingle:async()=>({data:{...row,revision:1,created_at:'2026-11-26T00:00:00Z',updated_at:'2026-11-26T00:00:00Z',farmshield_farm_state:{deleted_at:null}},error:null})}}}}}}};
 const saved=await saveCloudFarm(client,'synthetic-owner',farm);
 const restored=validateBackup({version:1,farms:[saved],removedFarms:[]}).farms[0];
 assert.equal(written.owner_id,'synthetic-owner');
 assert.deepEqual(restored.plots,farm.plots);
 assert.deepEqual(restored.seasonCalendar,farm.seasonCalendar);
 assert.deepEqual(restored.harvestRecords,farm.harvestRecords);
 assert.deepEqual(restored.soilProfiles,farm.soilProfiles);
 assert.deepEqual(restored.irrigationEvents,farm.irrigationEvents);
 assert.deepEqual(restored.cropHealthChecks,farm.cropHealthChecks);
 assert.deepEqual(restored.satelliteObservations,farm.satelliteObservations);
 assert.equal(farmPayload(restored).id,farmId);
});
