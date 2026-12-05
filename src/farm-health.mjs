const symptoms={
 wilting:{label:'Wilting or drooping',checks:['Check soil moisture near the roots and compare dry and wet patches.','Look for blocked drainage, damaged stems or recent hot weather.'],followUp:'Check again later today after confirming the soil condition. Do not add water just from the leaf appearance if the soil is already wet.'},
 yellowing:{label:'Yellowing leaves',checks:['Note whether older leaves, newer leaves or whole plants are affected.','Check recent waterlogging, root condition, weeds and visible pest damage.'],followUp:'Compare a few affected plants with healthy plants nearby before changing fertiliser or other inputs.'},
 leaf_spots:{label:'Leaf spots or unusual marks',checks:['Look at both sides of several leaves and record where the marks begin.','Photograph the same plants again later so the spread can be compared.'],followUp:'Avoid treating from appearance alone. Ask an agricultural extension worker to identify the cause if marks spread.'},
 pest_signs:{label:'Insects or chewing damage',checks:['Inspect several plants, including the undersides of leaves and growing points.','Record whether live insects, eggs or fresh damage are present and where.'],followUp:'If damage is increasing, take a clear photo and ask a local extension worker to identify it before using a pesticide.'},
 uneven_growth:{label:'Uneven or slow growth',checks:['Compare planting date, spacing, weeds and soil wetness across affected and healthy patches.','Mark the affected area on your farm map or describe its location.'],followUp:'Recheck the same patches in a few days. Share the notes with an extension worker if the pattern continues.'},
 waterlogging:{label:'Standing water or waterlogged soil',checks:['Record where water collects and how long it remains after rain or irrigation.','Check nearby plants for wilting, yellowing or damaged roots.'],followUp:'Avoid adding irrigation while the soil is waterlogged. Seek local drainage advice if standing water persists.'},
 other:{label:'Other change',checks:['Write what changed, when it started and which part of the plant is affected.','Compare several plants and note whether the affected area is growing.'],followUp:'Ask an agricultural extension worker if the change is severe, spreading quickly or unclear.'}
};
const areas=['few_plants','patch','most_field','unknown'];
const areaLabels={few_plants:'A few plants',patch:'One or more patches',most_field:'Most of the field',unknown:'Not sure yet'};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function cropHealthSymptoms(){return Object.entries(symptoms).map(([id,item])=>({id,...item}));}
export function cropHealthGuidance(symptom){const item=symptoms[symptom];if(!item)throw Error('Choose a field change to review.');return {checks:[...item.checks],followUp:item.followUp,scope:'Observation guide only. It cannot identify a pest, disease or nutrient problem.'};}
export function normalizeCropHealthCheck(draft){
 if(!draft||!UUID.test(draft.id||''))throw Error('The field check needs a valid ID.');
 if(!validDate(draft.date)||draft.date>today())throw Error('Choose a valid field-check date that is not in the future.');
 if(!Object.hasOwn(symptoms,draft.symptom))throw Error('Choose a field change to review.');
 if(!areas.includes(draft.affectedArea))throw Error('Choose how much of the field is affected.');
 const notes=String(draft.notes||'').trim();if(notes.length>600)throw Error('Notes must be 600 characters or less.');
 return {id:draft.id,date:draft.date,symptom:draft.symptom,affectedArea:draft.affectedArea,notes};
}
export function addCropHealthCheck(checks=[],draft){
 if(!Array.isArray(checks))throw Error('Field checks must be a list.');
 const entry=normalizeCropHealthCheck(draft);
 const previous=checks.filter(item=>item.id!==entry.id).map(normalizeCropHealthCheck);if(previous.length>=250)throw Error('Remove an older field check before adding another.');
 return [...previous,entry].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
export function removeCropHealthCheck(checks=[],id){return checks.filter(item=>item.id!==id).map(normalizeCropHealthCheck);}
export function cropHealthAreaLabel(value){if(!Object.hasOwn(areaLabels,value))throw Error('Choose how much of the field is affected.');return areaLabels[value];}
