import test from 'node:test';
import assert from 'node:assert/strict';
import {removeFarmPlot,saveFarmPlot,summarizeFarmPlots,withFarmPlotBoundary} from '../src/farm-plots.mjs';

test('adding a plot trims its details and keeps assigned area within the farm',()=>{
 const plots=saveFarmPlot({plots:[],farmArea:2,draft:{id:'plot-1',name:' North field ',crop:' Maize ',areaHa:'0.75'}});
 assert.deepEqual(plots,[{id:'plot-1',name:'North field',crop:'Maize',areaHa:0.75}]);
});

test('a plot cannot exceed the farm area or make plot areas exceed it',()=>{
 assert.throws(()=>saveFarmPlot({plots:[],farmArea:2,draft:{id:'p1',name:'A',crop:'Maize',areaHa:2.1}}),/farm area/i);
 const plots=[{id:'p1',name:'A',crop:'Maize',areaHa:1.5}];
 assert.throws(()=>saveFarmPlot({plots,farmArea:2,draft:{id:'p2',name:'B',crop:'Yam',areaHa:0.6}}),/farm area/i);
});

test('editing a plot replaces its area without counting the old area twice',()=>{
 const existing=[{id:'plot-1',name:'North',crop:'Maize',areaHa:1.5},{id:'plot-2',name:'South',crop:'Yam',areaHa:0.25}];
 const plots=saveFarmPlot({plots:existing,farmArea:2,draft:{id:'plot-1',name:'North',crop:'Cassava',areaHa:1.7}});
 assert.equal(plots.length,2);assert.equal(plots[0].areaHa,1.7);assert.equal(plots[0].crop,'Cassava');
});

test('removing a plot and summarizing leaves the other plots intact',()=>{
 const existing=[{id:'plot-1',name:'North',crop:'Maize',areaHa:0.75},{id:'plot-2',name:'South',crop:'Yam',areaHa:0.5}];
 const plots=removeFarmPlot(existing,'plot-1');
 assert.deepEqual(plots,[existing[1]]);assert.deepEqual(summarizeFarmPlots(plots,2),{totalArea:0.5,remainingArea:1.5,count:1});
});

test('plot outlines stay inside the farm and do not replace the declared area',()=>{
 const farm={size:2,boundary:[[6.5,3.3],[6.5,3.32],[6.52,3.32],[6.52,3.3]],plots:[{id:'plot-1',name:'North',crop:'Maize',areaHa:0.75}]};
 const outline=[[6.505,3.305],[6.505,3.315],[6.515,3.315],[6.515,3.305]];
 const saved=withFarmPlotBoundary(farm,'plot-1',outline);
 assert.equal(saved.size,farm.size);assert.equal(saved.plots[0].areaHa,0.75);assert.ok(saved.plots[0].outlineAreaHa>0);
 assert.throws(()=>withFarmPlotBoundary(farm,'plot-1',[[6.49,3.305],[6.49,3.315],[6.515,3.315]]),/inside/i);
 const edited=saveFarmPlot({plots:saved.plots,farmArea:saved.size,farmBoundary:saved.boundary,draft:{...saved.plots[0],crop:'Cassava'}});
 assert.deepEqual(edited[0].boundary,outline);
});

test('plot outline edges cannot cut through a concave farm boundary',()=>{
 const farm={size:2,boundary:[[0,0],[0,2],[1,2],[1,1],[2,1],[2,0]],plots:[{id:'plot-1',name:'A',crop:'Yam',areaHa:0.5}]};
 assert.throws(()=>withFarmPlotBoundary(farm,'plot-1',[[0.5,1.8],[1.8,0.5],[0.5,0.5]]),/crosses/i);
});
