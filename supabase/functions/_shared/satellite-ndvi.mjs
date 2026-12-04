import {boundaryError} from './farm-boundary.mjs';

const DAY=24*60*60*1000;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const EVALSCRIPT=`//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B04", "B08", "SCL", "dataMask"] }],
    output: [
      { id: "ndvi", bands: 1, sampleType: "FLOAT32" },
      { id: "dataMask", bands: 1 }
    ]
  };
}
function evaluatePixel(samples) {
  const total = samples.B08 + samples.B04;
  const cloudyOrInvalid = [0, 1, 2, 3, 6, 7, 8, 9, 10, 11].includes(samples.SCL);
  const valid = !cloudyOrInvalid && samples.dataMask === 1 && total !== 0;
  const ndvi = valid ? (samples.B08 - samples.B04) / total : 0;
  return { ndvi: [ndvi], dataMask: [valid ? 1 : 0] };
}`;

function validDate(value){
 if(typeof value!=='string'||!datePattern.test(value))return false;
 const stamp=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
}

export function toCopernicusGeometry(boundary){
 if(!Array.isArray(boundary)||boundary.length>1000||boundaryError(boundary)||boundary.some(([lat,lon])=>Math.abs(lat)>90||Math.abs(lon)>180))throw Error('Save a valid farm outline before requesting satellite statistics.');
 const ring=boundary.map(([lat,lon])=>[lon,lat]);
 if(ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])ring.push([...ring[0]]);
 return {type:'Polygon',coordinates:[ring]};
}

function dimensions(geometry,limit=2500){
 const ring=geometry.coordinates[0],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
 const latitude=(Math.min(...ys)+Math.max(...ys))/2;
 const width=Math.max(1,Math.ceil((Math.max(...xs)-Math.min(...xs))*111320*Math.cos(latitude*Math.PI/180)/10));
 const height=Math.max(1,Math.ceil((Math.max(...ys)-Math.min(...ys))*111320/10));
 if(width>2500||height>2500)throw Error('Farm outline is too large for this satellite analysis.');
 const scale=Math.min(1,limit/Math.max(width,height));
 return {width:Math.max(1,Math.ceil(width*scale)),height:Math.max(1,Math.ceil(height*scale))};
}

export function copernicusNdviRequest({boundary,from,to,today=new Date().toISOString().slice(0,10)}){
 const geometry=toCopernicusGeometry(boundary);
 if(!validDate(today)||!validDate(from)||!validDate(to)||from>=to||to>today)throw Error('Choose a valid satellite date range that ends today or earlier.');
 const days=(Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/DAY;
 if(days>365)throw Error('Choose a satellite date range no longer than 365 days.');
 return {
  input:{
   bounds:{geometry,properties:{crs:'http://www.opengis.net/def/crs/OGC/1.3/CRS84'}},
   data:[{type:'sentinel-2-l2a',dataFilter:{maxCloudCoverage:80,mosaickingOrder:'leastCC'}}]
  },
  aggregation:{
   timeRange:{from:from+'T00:00:00Z',to:to+'T23:59:59Z'},
   aggregationInterval:{of:'P10D'},
   evalscript:EVALSCRIPT,
   ...dimensions(geometry)
  }
 };
}

export function normalizeCopernicusNdvi(response){
 if(!response||response.status!=='OK'||!Array.isArray(response.data))throw Error('Copernicus satellite statistics are unavailable.');
 return response.data.map(row=>{
  const from=typeof row?.interval?.from==='string'?row.interval.from.slice(0,10):'';
  const raw=row?.outputs?.ndvi?.bands?.B0?.stats;
  const sampleCount=Number(raw?.sampleCount),noDataCount=Number(raw?.noDataCount),validCount=sampleCount-noDataCount;
  const mean=validCount===0||raw?.mean==null?null:Number(raw.mean),stDev=validCount===0||raw?.stDev==null?null:Number(raw.stDev);
  const geometryCount=response.geometryPixelCount??row.geometryPixelCount??raw?.geometryPixelCount??null;
  if(!validDate(from)||!raw||!Number.isInteger(sampleCount)||sampleCount<1||!Number.isInteger(noDataCount)||noDataCount<0||validCount<0||
    (mean!==null&&(!Number.isFinite(mean)||mean< -1||mean>1))||
    (stDev!==null&&(!Number.isFinite(stDev)||stDev<0||stDev>2))||
    (validCount>0&&(mean===null||stDev===null)))throw Error('Copernicus returned invalid satellite statistics.');
  const coverage=Number.isInteger(geometryCount)&&geometryCount>=validCount&&geometryCount>0&&geometryCount<=sampleCount?Number((validCount/geometryCount*100).toFixed(1)):null;
  return {date:from,mean:validCount?mean:null,stDev:validCount?stDev:null,sampleCount,noDataCount,validCount,validPixelPct:coverage};
 });
}

export function copernicusImageRequest({boundary,from,to,mode}){
 const request=copernicusNdviRequest({boundary,from,to});
 const geometry=request.input.bounds.geometry;
 const color=mode==='ndvi'?'const n=(s.B08-s.B04)/(s.B08+s.B04); return n<0.2?[0.75,0.48,0.22,1]:n<0.5?[0.9,0.82,0.23,1]:[0.12,0.65,0.3,1];':'return [s.B04*2.5,s.B03*2.5,s.B02*2.5,1];';
 return {input:{...request.input,data:request.input.data.map(d=>({...d,dataFilter:{...d.dataFilter,timeRange:request.aggregation.timeRange}}))},output:{...dimensions(geometry,512),responses:[{identifier:'default',format:{type:'image/png'}}]},evalscript:`//VERSION=3\nfunction setup(){return {input:[{bands:['B02','B03','B04','B08','SCL','dataMask']}],output:{bands:4}};}\nfunction evaluatePixel(s){if(!s.dataMask||[0,1,2,3,7,8,9,10,11].includes(s.SCL)||s.B08+s.B04===0)return [0,0,0,0]; ${color}}`};
}

