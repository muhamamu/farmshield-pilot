import test from 'node:test';
import assert from 'node:assert/strict';
import {LAND_DOCUMENT_SCANNER_URL} from '../supabase/functions/scan-land-document/scanner-endpoint.mjs';

test('land document scanning targets the public Vercel project alias',()=>{
 const endpoint=new URL(LAND_DOCUMENT_SCANNER_URL);
 assert.equal(endpoint.protocol,'https:');
 assert.equal(endpoint.hostname,'farmshield-pilot.vercel.app');
 assert.equal(endpoint.pathname,'/internal/malware-scan/scan');
});
