import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const sql=await readFile(new URL('../supabase/migrations/20261126162617_land_document_removal_completion.sql',import.meta.url),'utf8');
test('document removal completion is admin-only, consent-gated and keeps review metadata',()=>{
 assert.match(sql,/create or replace function public\.farmshield_complete_land_document_removal/i);
 assert.match(sql,/from public\.farmshield_admins/i);
 assert.match(sql,/farmshield_land_removal_requests/i);
 assert.match(sql,/retention_choice\s*=\s*'remove_after_review'[\s\S]*farmshield_land_document_reviews/i);
 assert.match(sql,/set file_removed_at\s*=\s*clock_timestamp\(\)/i);
 assert.doesNotMatch(sql,/delete\s+from\s+public\.farmshield_land_documents/i);
 assert.match(sql,/revoke all on function[\s\S]*from public, anon/i);
});
