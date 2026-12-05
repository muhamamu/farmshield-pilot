const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function normalizeSatelliteObservation(draft){
 if(!draft||!UUID.test(draft.id||''))throw Error('The satellite observation needs a valid ID.');
 if(!validDate(draft.date)||draft.date>today())throw Error('Choose a valid image date that is not in the future.');
 if(draft.ndvi===''||draft.ndvi==null)throw Error('Enter the NDVI value shown by your image source, from -1 to 1.');
 const ndvi=Number(draft.ndvi);if(!Number.isFinite(ndvi)||ndvi< -1||ndvi>1)throw Error('Enter the NDVI value shown by your image source, from -1 to 1.');
 const cloudCoverPct=draft.cloudCoverPct===''||draft.cloudCoverPct==null?null:Number(draft.cloudCoverPct);
 if(cloudCoverPct!==null&&(!Number.isFinite(cloudCoverPct)||cloudCoverPct<0||cloudCoverPct>100))throw Error('Cloud cover must be between 0 and 100 percent.');
 const sceneId=String(draft.sceneId||'').trim(),notes=String(draft.notes||'').trim();
 if(sceneId.length>120||notes.length>500)throw Error('Scene ID or notes exceed the allowed length.');
 return {id:draft.id,date:draft.date,ndvi,cloudCoverPct,sceneId,notes};
}
export function addSatelliteObservation(observations=[],draft){
 if(!Array.isArray(observations))throw Error('Satellite observations must be a list.');
 const next=observations.filter(item=>item.id!==draft?.id).map(normalizeSatelliteObservation);if(next.length>=250)throw Error('Remove an older image observation before adding another.');
 return [...next,normalizeSatelliteObservation(draft)].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function removeSatelliteObservation(observations=[],id){return observations.filter(item=>item.id!==id).map(normalizeSatelliteObservation);}
