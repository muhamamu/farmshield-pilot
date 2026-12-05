import {boundaryError} from '../shared/farm-boundary.mjs';

const dateOk=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function onSegment(a,b,p){return Math.abs(cross(a,b,p))<1e-10&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;}
function segmentsMeet(a,b,c,d){const one=cross(a,b,c),two=cross(a,b,d),three=cross(c,d,a),four=cross(c,d,b);return one*two<0&&three*four<0||onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);}
function inside(point,polygon){let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if(((a[1]>point[1])!==(b[1]>point[1]))&&(point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]))yes=!yes;}return yes;}
export function potentialBoundaryOverlaps(boundary,registrations=[],exclude){
 if(boundaryError(boundary))return [];
 return registrations.filter(row=>!(typeof exclude==='object'&&exclude?row.owner_id===exclude.owner_id&&row.local_farm_id===exclude.local_farm_id:row.id===exclude)&&Array.isArray(row.boundary)&&!boundaryError(row.boundary)&&(
  boundary.some(point=>inside(point,row.boundary))||row.boundary.some(point=>inside(point,boundary))||
  boundary.some((a,i)=>row.boundary.some((c,j)=>segmentsMeet(a,boundary[(i+1)%boundary.length],c,row.boundary[(j+1)%row.boundary.length])))
 )).map(row=>({id:row.id,farmName:row.farm_name}));
}
export function siteCheckInput(draft,{today,boundaryLimit=1000}={}){
 const notes=String(draft.notes||'').trim(),reference=String(draft.sourceReference||'').trim();
 if(!['survey','inspection'].includes(draft.kind))throw Error('Choose a survey or physical inspection.');
 if(!dateOk(draft.observedOn)||draft.observedOn>today)throw Error('Choose a valid check date up to today.');
 if(!['consistent','needs_followup','not_confirmed'].includes(draft.outcome))throw Error('Choose a review outcome.');
 if(!reference||reference.length>160)throw Error('Add a source or report reference of up to 160 characters.');
 if(!notes||notes.length>2000)throw Error('Add notes of up to 2,000 characters.');
 let boundary=[];
 if(draft.kind==='survey'){
  try{boundary=JSON.parse(draft.boundaryText);}catch{throw Error('Enter the surveyed boundary as a JSON array of [latitude, longitude] pairs.');}
  if(!Array.isArray(boundary)||boundary.length>boundaryLimit||boundaryError(boundary)||boundary.some(p=>Math.abs(p[0])>90||Math.abs(p[1])>180))throw Error('The survey boundary is not a valid map outline.');
 }
 return {kind:draft.kind,observed_on:draft.observedOn,source_reference:reference,boundary,outcome:draft.outcome,notes};
}
