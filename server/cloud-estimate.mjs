const DAY=86400000;
const day=value=>new Date(value).toISOString().slice(0,10);
const stamp=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;const ms=Date.parse(value+'T00:00:00Z');return Number.isFinite(ms)&&day(ms)===value?ms:NaN;};
const localDay=ms=>Math.floor((ms+3600000)/DAY)*DAY;
export function estimateCloudHistory(raw,location,fetchedAt){
 if(!Array.isArray(raw?.days))throw Error('Invalid historical cloud response');
 const today=localDay(Date.parse(fetchedAt));
 const counts=new Map();for(const row of raw.days)if(row?.datetime)counts.set(row.datetime,(counts.get(row.datetime)||0)+1);
 const history=raw.days.filter(row=>row?.source==='obs'&&counts.get(row.datetime)===1).map(row=>({stamp:stamp(row.datetime),cloudCoverPct:row.cloudcover})).filter(row=>Number.isFinite(row.stamp)&&row.stamp<today&&row.stamp>=today-14*DAY&&typeof row.cloudCoverPct==='number'&&Number.isFinite(row.cloudCoverPct)&&row.cloudCoverPct>=0&&row.cloudCoverPct<=100).sort((a,b)=>a.stamp-b.stamp);
 const latest=history.at(-1),ageDays=latest?Math.round((today-latest.stamp)/DAY):null;
 const recent=latest?history.filter(row=>row.stamp>=latest.stamp-6*DAY):[];
 const usable=recent.length>=5&&ageDays<=7;
 const weights=recent.map(row=>7-Math.round((latest.stamp-row.stamp)/DAY));
 const average=usable?recent.reduce((sum,row,i)=>sum+row.cloudCoverPct*weights[i],0)/weights.reduce((sum,value)=>sum+value,0):null;
 return {provider:'Visual Crossing Weather',sourceUrl:'https://www.visualcrossing.com/',parameter:'cloudcover',fetchedAt,location,status:usable?'available':'insufficient-data',method:'Recency-weighted mean over the latest seven-calendar-day window; the same baseline is carried forward three days.',confidence:'Low; predictive accuracy has not been validated.',ageDays,history:recent.map(row=>({date:day(row.stamp),cloudCoverPct:row.cloudCoverPct})),basis:latest?{start:day(recent[0].stamp),end:day(latest.stamp),sampleCount:recent.length,observedMinPct:Math.min(...recent.map(row=>row.cloudCoverPct)),observedMaxPct:Math.max(...recent.map(row=>row.cloudCoverPct))}:null,estimates:usable?Array.from({length:3},(_,i)=>({date:day(today+(i+1)*DAY),cloudCoverPct:Math.round(average)})):[],reason:usable?null:!latest?'No valid recent historical cloud data was returned.':ageDays>7?'The latest historical cloud data is more than seven days old.':'Fewer than five valid days are available in the latest seven-day window.',limitations:['Experimental historical baseline, not a meteorological forecast.','Regional historical cloud cover is not a measurement over an individual farm.','Cloud cover is not a probability of rain.','The observed historical range is not a prediction interval.']};
}
export function createCloudEstimateService({fetchImpl=fetch,now=()=>Date.now(),timeoutMs=20000}={}){
 const cache=new Map(),pending=new Map();
 async function get(location){
  // Use a regional point and cache by that region, not by private farm coordinates.
  const regional={name:'Regional cloud history',latitude:Math.round(location.latitude),longitude:Math.round(location.longitude)};
  const end=localDay(now())-DAY,start=end-13*DAY,key=regional.latitude+','+regional.longitude+':'+day(end),hit=cache.get(key);
  if(hit&&now()<hit.expires)return {...hit.data,cached:true};
  if(pending.has(key))return pending.get(key);
  for(const [id,item] of cache)if(item.expires<now())cache.delete(id);
  if(cache.size>=128)throw Error('Cloud history cache busy');
  const task=(async()=>{
   const url=new URL(`https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/${regional.latitude},${regional.longitude}/${day(start)}/${day(end)}`);url.search=new URLSearchParams({unitGroup:'metric',include:'days',elements:'datetime,cloudcover,source',contentType:'json'});
   const response=await fetchImpl(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(timeoutMs)});
   if(!response.ok)throw Error('Historical cloud source unavailable');
   const data=estimateCloudHistory(await response.json(),regional,new Date(now()).toISOString());
   cache.set(key,{data,expires:now()+6*3600000});return {...data,cached:false};
  })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
 }
 return {get};
}
