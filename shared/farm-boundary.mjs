import {boundaryError} from '../supabase/functions/_shared/farm-boundary.mjs';
export {boundaryError};

// Spherical polygon area in hectares. This is an imagery-based estimate, not a survey.
export function boundaryAreaHa(points){
 const error=boundaryError(points);if(error)throw new Error(error);
 const rad=Math.PI/180,radius=6371008.8;let sum=0;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];let delta=(b[1]-a[1])*rad;
  if(delta>Math.PI)delta-=2*Math.PI;if(delta< -Math.PI)delta+=2*Math.PI;
  sum+=delta*(Math.sin(a[0]*rad)+Math.sin(b[0]*rad));
 }
 return Math.abs(sum*radius*radius/2)/10000;
}
export function withFarmBoundary(farm,boundary){
 return {...farm,boundary,size:boundaryAreaHa(boundary),areaSource:'outline',enteredAreaHa:farm.enteredAreaHa??(farm.areaSource==='outline'?null:farm.size)};
}
export function formatAreaHa(value){const area=Number(value);if(!Number.isFinite(area)||area<0||value==null||value==='')return '—';if(area>0&&area<0.00005)return '<0.0001';return area.toLocaleString('en-NG',{minimumFractionDigits:4,maximumFractionDigits:4});}
