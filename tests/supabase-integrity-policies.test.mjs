import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const sql=await readFile(new URL('../supabase/migrations/20261126162542_land_integrity_owner_read_policies.sql',import.meta.url),'utf8');

test('integrity read policies scope every response and appeal row to its case owner or admin',()=>{
 const relations=['farmshield_land_integrity_decisions','farmshield_land_integrity_responses','farmshield_land_integrity_appeals','farmshield_land_integrity_appeal_reviews'];
 for(const relation of relations){
  const statement=sql.split(';').find(part=>part.includes('create policy')&&part.includes('on public.'+relation));
  assert.ok(statement,`missing select policy for ${relation}`);
  assert.match(statement,/c\.owner_id\s*=\s*\(select auth\.uid\(\)\)/i,`${relation} must be private to the case owner`);
  assert.match(statement,/farmshield_admins/i,`${relation} must remain available to authorized reviewers`);
 }
});
