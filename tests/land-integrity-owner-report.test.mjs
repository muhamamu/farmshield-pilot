import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const sql=await readFile(new URL('../supabase/migrations/20261126174055_land_integrity_owner_reports.sql',import.meta.url),'utf8');

test('farmers can report concerns only for their own submitted records and documents',()=>{
 assert.match(sql,/create policy land_integrity_owner_report[\s\S]*for insert to authenticated/i);
 assert.match(sql,/owner_id\s*=\s*\(select auth\.uid\(\)\)/i);
 assert.match(sql,/reported_by\s*=\s*\(select auth\.uid\(\)\)/i);
 assert.match(sql,/r\.owner_id\s*=\s*farmshield_land_integrity_cases\.owner_id/i);
 assert.match(sql,/d\.owner_id\s*=\s*\(select auth\.uid\(\)\)/i);
});
