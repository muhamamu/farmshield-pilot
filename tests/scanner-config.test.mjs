import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

test('ClamAV writes its daemon log to a writable container file',async()=>{
 const config=await readFile(fileURLToPath(new URL('../scanner/clamd.conf',import.meta.url)),'utf8');
 assert.match(config,/^LogFile \/tmp\/clamd\.log$/m);
 assert.doesNotMatch(config,/^LogFile \/dev\/stderr$/m);
});
