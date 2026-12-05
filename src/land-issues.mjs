const dateOk=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
export function landIssueInput(draft,today){
 const description=String(draft.description||'').trim();
 if(!['dispute','mortgage','encumbrance','other'].includes(draft.category))throw Error('Choose an issue type.');
 if(!dateOk(draft.reportedOn)||draft.reportedOn>today)throw Error('Choose a valid report date up to today.');
 if(!description||description.length>2000)throw Error('Add a description of up to 2,000 characters.');
 return {category:draft.category,description,reported_on:draft.reportedOn};
}
export function landIssueFindingInput(draft,today){
 const notes=String(draft.notes||'').trim(),reference=String(draft.sourceReference||'').trim()||null;
 if(!['investigating','inconclusive','confirmed','resolved','not_substantiated'].includes(draft.outcome))throw Error('Choose an investigation outcome.');
 if(!dateOk(draft.checkedOn)||draft.checkedOn>today)throw Error('Choose a valid check date up to today.');
 if(['confirmed','resolved','not_substantiated'].includes(draft.outcome)&&!reference)throw Error('A source reference is required for a confirmed finding.');
 if(reference&&reference.length>160)throw Error('Source references must be 160 characters or less.');
 if(!notes||notes.length>2000)throw Error('Add investigation notes of up to 2,000 characters.');
 return {outcome:draft.outcome,source_reference:reference,checked_on:draft.checkedOn,notes};
}
export function renewalRequestInput(reason){
 const clean=String(reason||'').trim();if(!clean||clean.length>1000)throw Error('Explain why the assessment should be renewed (up to 1,000 characters).');return {reason:clean};
}
