import {boundaryError} from '../shared/farm-boundary.mjs';

export function farmBoundaryGeoJson(boundary){
 if(boundaryError(boundary))throw Error('Save a valid farm outline before exporting it.');
 const ring=boundary.map(([latitude,longitude])=>[longitude,latitude]);
 const first=ring[0],last=ring.at(-1);if(first[0]!==last[0]||first[1]!==last[1])ring.push([...first]);
 return {type:'FeatureCollection',features:[{type:'Feature',properties:{source:'Farmer-drawn FarmShield outline',precision:'Approximate; not a cadastral survey'},geometry:{type:'Polygon',coordinates:[ring]}}]};
}
export function copernicusBrowserUrl(point){
 const latitude=Number(point?.latitude),longitude=Number(point?.longitude);
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('Choose a valid farm location first.');
 const query=new URLSearchParams({zoom:'12',lat:latitude.toFixed(5),lng:longitude.toFixed(5),themeId:'DEFAULT-THEME'});
 return 'https://browser.dataspace.copernicus.eu/?'+query;
}
