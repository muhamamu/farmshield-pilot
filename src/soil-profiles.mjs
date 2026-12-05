const TEXTURES=['Unknown','Sandy','Loamy','Clayey','Silty'];
const DRAINAGE=['Unknown','Good','Moderate','Poor'];
const SOURCES=['Field observation','Soil laboratory','Extension adviser'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createSoilProfile(draft,{today,idFactory}={}){
 const id=typeof draft?.id==='string'&&draft.id?draft.id:(idFactory||(()=>crypto.randomUUID()))();
 if(!UUID.test(id))throw Error('The soil profile needs a valid ID.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(draft?.date)||!Number.isFinite(Date.parse(draft.date+'T12:00:00Z'))||new Date(draft.date+'T12:00:00Z').toISOString().slice(0,10)!==draft.date)throw Error('Choose a valid observation date.');
 if(today&&draft.date>today)throw Error('Observation dates cannot be in the future.');
 if(!TEXTURES.includes(draft.texture)||!DRAINAGE.includes(draft.drainage)||!SOURCES.includes(draft.source))throw Error('Choose valid soil profile details.');
 const ph=draft.ph===''||draft.ph==null?null:Number(draft.ph);
 if(ph!==null&&(!Number.isFinite(ph)||ph<0||ph>14))throw Error('Soil pH must be between 0 and 14.');
 const notes=String(draft.notes||'').trim();if(notes.length>1000)throw Error('Soil profile notes must be 1,000 characters or less.');
 return {id,date:draft.date,texture:draft.texture,drainage:draft.drainage,ph,source:draft.source,plotId:draft.plotId||null,notes};
}
export function saveSoilProfile(records=[],draft,options={}){
 if(!Array.isArray(records))throw Error('Soil profiles must be a list.');
 const profile=createSoilProfile(draft,options);
 return [...records.filter(item=>item.id!==profile.id),profile].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
export function removeSoilProfile(records=[],id){return records.filter(profile=>profile.id!==id);}
