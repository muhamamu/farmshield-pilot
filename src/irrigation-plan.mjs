const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS=['Manual','Furrow','Sprinkler','Drip','Other'];
const UNITS=['L','m³','mm','minutes'];
function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function irrigationEvent(draft){
 const id=String(draft?.id||'');if(!UUID.test(id))throw Error('The irrigation record needs a valid ID.');
 if(!validDate(draft?.date))throw Error('Choose a valid irrigation date.');
 const amount=Number(draft.amount);if(!Number.isFinite(amount)||amount<=0||amount>1e9)throw Error('Enter a planned amount greater than zero.');
 if(!METHODS.includes(draft.method)||!UNITS.includes(draft.unit))throw Error('Choose a method and unit.');
 const notes=String(draft.notes||'').trim();if(notes.length>500)throw Error('Notes must be 500 characters or less.');
 if(draft.plotId!=null&&typeof draft.plotId!=='string')throw Error('Choose a valid plot.');
 return {id,date:draft.date,plotId:draft.plotId||null,method:draft.method,amount,unit:draft.unit,notes,completed:Boolean(draft.completed)};
}
export function saveIrrigationEvent(events=[],draft){
 if(!Array.isArray(events))throw Error('Irrigation records must be a list.');
 const event=irrigationEvent(draft);
 return [...events.filter(item=>item.id!==event.id),event].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function toggleIrrigationEvent(events=[],id,completed){return events.map(item=>item.id===id?{...item,completed:Boolean(completed)}:item);}
export function removeIrrigationEvent(events=[],id){return events.filter(item=>item.id!==id);}
