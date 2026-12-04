import test from 'node:test';
import assert from 'node:assert/strict';
import {copernicusImageRequest,copernicusNdviRequest,normalizeCopernicusNdvi,toCopernicusGeometry} from '../supabase/functions/_shared/satellite-ndvi.mjs';

const boundary=[[11,8],[11.001,8],[11,8.001]];
const stats=(mean,sampleCount=12,noDataCount=3,stDev=.12)=>({mean,sampleCount,noDataCount,stDev});
const response=(rows,status='OK')=>({status,geometryPixelCount:15,data:rows.map(([from,value])=>({interval:{from:from+'T00:00:00Z',to:from+'T10:00:00Z'},outputs:{ndvi:{bands:{B0:{stats:value}}}}}))});

test('Copernicus geometry converts the saved latitude-longitude outline to a closed GeoJSON ring',()=>{
 const result=toCopernicusGeometry(boundary);
 assert.deepEqual(result,{type:'Polygon',coordinates:[[[8,11],[8,11.001],[8.001,11],[8,11]]]});
});

test('Copernicus NDVI request uses the exact field, 10-day bins and cloud plus pixel masks',()=>{
 const request=copernicusNdviRequest({boundary,from:'2026-06-01',to:'2026-08-30',today:'2026-11-27'});
 assert.deepEqual(request.input.bounds.geometry,toCopernicusGeometry(boundary));
 assert.equal(request.input.bounds.properties.crs,'http://www.opengis.net/def/crs/OGC/1.3/CRS84');
 assert.equal(request.input.data[0].type,'sentinel-2-l2a');
 assert.equal(request.input.data[0].dataFilter.maxCloudCoverage,80);
 assert.equal(request.aggregation.aggregationInterval.of,'P10D');
 assert.equal(request.aggregation.width,11);assert.equal(request.aggregation.height,12);
 assert.match(request.aggregation.evalscript,/samples\.SCL/);
 assert.match(request.aggregation.evalscript,/samples\.dataMask/);
 assert.match(request.aggregation.evalscript,/samples\.B08/);
});

test('NDVI request rejects invalid outlines, impossible dates and ranges over one year',()=>{
 assert.throws(()=>toCopernicusGeometry([[11,8],[11,8],[11,8]]),/outline/i);
 assert.throws(()=>toCopernicusGeometry([[91,8],[91.1,8],[91,8.1]]),/outline/i);
 assert.throws(()=>copernicusNdviRequest({boundary,from:'2026-06-02',to:'2026-06-01',today:'2026-11-27'}),/date range/i);
 assert.throws(()=>copernicusNdviRequest({boundary,from:'2025-01-01',to:'2026-01-02',today:'2026-11-27'}),/365 days/i);
 assert.throws(()=>copernicusNdviRequest({boundary,from:'2026-10-01',to:'2026-11-28',today:'2026-11-27'}),/today or earlier/i);
});

test('NDVI statistics retain valid-pixel coverage and unavailable intervals',()=>{
 const result=normalizeCopernicusNdvi(response([['2026-06-01',stats(.42,18,6)],['2026-06-11',stats(null,15,15,null)]]));
 assert.equal(result[0].mean,.42);assert.equal(result[0].stDev,.12);assert.equal(result[0].validPixelPct,80);
 assert.equal(result[1].mean,null);assert.equal(result[1].validPixelPct,0);
});

test('fully masked satellite intervals may return NaN or omit mean and deviation',()=>{
 const rows=normalizeCopernicusNdvi(response([['2026-06-01',stats('NaN',15,15,'NaN')],['2026-06-11',{sampleCount:15,noDataCount:15}],['2026-06-21',stats(.45,18,6)]]));
 assert.equal(rows[0].mean,null);assert.equal(rows[1].mean,null);assert.equal(rows[2].mean,.45);
});

test('imagery requests produce bounded transparent PNG previews for the same farm',()=>{
 const request=copernicusImageRequest({boundary,from:'2025-06-01',to:'2025-06-10',mode:'ndvi'});
 assert.deepEqual(request.input.bounds.geometry,toCopernicusGeometry(boundary));
 assert.equal(request.output.responses[0].format.type,'image/png');
 assert.ok(request.output.width<=512&&request.output.height<=512);
 assert.match(request.evalscript,/s\.B08-s\.B04/);
});

test('malformed or out-of-range Copernicus statistics fail closed',()=>{
 assert.throws(()=>normalizeCopernicusNdvi({status:'ERROR',data:[]}),/unavailable/i);
 assert.throws(()=>normalizeCopernicusNdvi(response([['2026-06-01',stats(1.1)]])),/statistics/i);
 assert.throws(()=>normalizeCopernicusNdvi(response([['bad-date',stats(.4)]])),/statistics/i);
});

