import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const sql=await readFile(new URL('../supabase/migrations/20261201093551_land_document_rls_initplans.sql',import.meta.url),'utf8');

test('land-document RLS performance migration preserves owner checks and caches auth lookups per statement',()=>{
 const policies={
  land_drafts_read_own:{table:'farmshield_land_document_drafts',expression:'using'},
  land_drafts_delete_own:{table:'farmshield_land_document_drafts',expression:'using'},
  land_drafts_insert_own:{table:'farmshield_land_document_drafts',expression:'with check'},
  land_document_metadata_submit:{table:'farmshield_land_documents',expression:'with check'},
 };
 for(const [name,expected] of Object.entries(policies)){
  const statement=sql.split(';').find(part=>new RegExp(`alter\\s+policy\\s+${name}\\b`,'i').test(part));
  assert.ok(statement,`missing policy optimization for ${name}`);
  assert.match(statement,new RegExp(`on\\s+public\\.${expected.table}\\b`,'i'));
  assert.match(statement,new RegExp(expected.expression.replace(' ','\\s+')+'\\s*\\(','i'));
  assert.match(statement,/\(\s*select\s+auth\.uid\(\)\s*\)/i);
  assert.doesNotMatch(statement,/(?<!select\s)auth\.uid\(\)/i,`${name} must not evaluate auth.uid per row`);
  assert.doesNotMatch(statement,/(?<!select\s)auth\.jwt\(\)/i,`${name} must not evaluate auth.jwt per row`);
 }
 const submission=sql.split(';').find(part=>/alter\s+policy\s+land_document_metadata_submit\b/i.test(part));
 assert.match(submission,/scan_status\s*=\s*'clean'/i);
 assert.match(submission,/land_object_is_clean/i);
 assert.match(submission,/land_object_exists_for_owner/i);
 assert.match(submission,/farmshield_registrations/i);
 assert.match(submission,/farmshield_land_document_drafts/i);
 const draftInsert=sql.split(';').find(part=>/alter\s+policy\s+land_drafts_insert_own\b/i.test(part));
 assert.match(draftInsert,/farmshield_farms/i);
 assert.match(draftInsert,/deleted_at\s+is\s+null/i);
 assert.match(draftInsert,/land_object_exists_for_owner/i);
});
