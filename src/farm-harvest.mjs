const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNITS=['kg','tonnes','bags','crates','baskets','pieces'];
export function harvestRecord(draft,{today,idFactory}={}){
 const id=typeof draft?.id==='string'&&draft.id?draft.id:(idFactory||(()=>crypto.randomUUID()))();
 const crop=String(draft?.crop||'').trim(),amount=Number(draft?.amount),unit=draft?.unit,plotId=draft?.plotId||null;
 if(!UUID.test(id))throw Error('The harvest record needs a valid ID.');
 if(!crop||crop.length>60)throw Error('Enter a crop name of up to 60 characters.');
 if(!Number.isFinite(amount)||amount<=0||amount>1e9)throw Error('Enter a harvest amount greater than zero.');
 if(!UNITS.includes(unit))throw Error('Choose a harvest unit.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(draft?.date)||!Number.isFinite(Date.parse(draft.date+'T12:00:00Z'))||new Date(draft.date+'T12:00:00Z').toISOString().slice(0,10)!==draft.date)throw Error('Choose a valid harvest date.');
 if(today&&draft.date>today)throw Error('Harvest dates cannot be in the future.');
 if(plotId!==null&&typeof plotId!=='string')throw Error('Choose a valid plot.');
 const notes=String(draft?.notes||'').trim();if(notes.length>500)throw Error('Harvest notes must be 500 characters or less.');
 return {id,date:draft.date,crop,amount,unit,plotId,notes};
}
export function saveHarvestRecord(records=[],draft,options={}){
 if(!Array.isArray(records))throw Error('Harvest records must be a list.');
 const record=harvestRecord(draft,options);
 return [...records.filter(item=>item.id!==record.id),record].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
export function removeHarvestRecord(records=[],id){return records.filter(record=>record.id!==id);}
