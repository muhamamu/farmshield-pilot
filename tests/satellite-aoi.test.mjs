import test from 'node:test';
import assert from 'node:assert/strict';
import {copernicusBrowserUrl,farmBoundaryGeoJson} from '../src/satellite-aoi.mjs';

test('saved farm outlines export as a closed GeoJSON polygon in longitude-first order',()=>{
 const result=farmBoundaryGeoJson([[6.5,3.3],[6.5,3.32],[6.52,3.32],[6.52,3.3]]);
 assert.equal(result.features[0].geometry.type,'Polygon');
 assert.deepEqual(result.features[0].geometry.coordinates[0],[[3.3,6.5],[3.32,6.5],[3.32,6.52],[3.3,6.52],[3.3,6.5]]);
 assert.match(result.features[0].properties.precision,/Approximate/);
 assert.throws(()=>farmBoundaryGeoJson([]),/valid farm outline/i);
});

test('Copernicus Browser opens with valid selected farm coordinates',()=>{
 const url=new URL(copernicusBrowserUrl({latitude:6.5244,longitude:3.3792}));
 assert.equal(url.hostname,'browser.dataspace.copernicus.eu');assert.equal(url.searchParams.get('lat'),'6.52440');assert.equal(url.searchParams.get('lng'),'3.37920');
 assert.throws(()=>copernicusBrowserUrl({latitude:95,longitude:3}),/valid farm/i);
});
