export const INTEGRITY_CATEGORIES={document_authenticity:'Document authenticity concern',conflicting_claim:'Conflicting land claim',identity_mismatch:'Rights holder details do not match',other:'Other evidence concern'};
const clean=(value,max,label)=>{const text=String(value||'').trim();if(!text||text.length>max)throw Error(`${label} must be between 1 and ${max} characters.`);return text;};
export function integrityCaseInput(draft){if(!Object.hasOwn(INTEGRITY_CATEGORIES,draft.category))throw Error('Choose an evidence concern.');return {category:draft.category,description:clean(draft.description,2000,'Case notes'),document_id:draft.documentId||null};}
export function integrityDecisionInput(draft,{canConfirm}){
 if(!['confirmed_misrepresentation','not_substantiated','inconclusive'].includes(draft.outcome))throw Error('Choose a case outcome.');
 if(draft.outcome==='confirmed_misrepresentation'&&!canConfirm)throw Error('Wait for the farmer’s response or the seven-day response period before confirming misrepresentation.');
 const evidence=String(draft.evidenceReference||'').trim()||null;
 if(draft.outcome==='confirmed_misrepresentation'&&!evidence)throw Error('A source reference is required to confirm misrepresentation.');
 if(evidence&&evidence.length>160)throw Error('Source references must be 160 characters or less.');
 return {outcome:draft.outcome,evidence_reference:evidence,notes:clean(draft.notes,2000,'Decision notes')};
}
export function integrityExplanation(text){return {explanation:clean(text,2000,'Your response')};}
export function appealReviewInput(draft,{independent}){
 if(!independent)throw Error('An independent reviewer must review this appeal.');
 if(!['upheld','overturned','inconclusive'].includes(draft.outcome))throw Error('Choose an appeal outcome.');
 return {outcome:draft.outcome,evidence_reference:clean(draft.evidenceReference,160,'Evidence reference'),notes:clean(draft.notes,2000,'Review notes')};
}
