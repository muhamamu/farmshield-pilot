import test from 'node:test';
import assert from 'node:assert/strict';
import {qrCodeMatrix,qrCodeSvg,optionalQrCodeSvg} from '../src/qr-code.mjs';

test('verification links render a self-contained QR image',()=>{
 const matrix=qrCodeMatrix('https://farmshield.example/certificate/00000000-0000-4000-8000-000000000001');
 assert.equal(matrix.length,37);assert.ok(matrix.every(row=>row.length===37));
 assert.equal(matrix[0][0],true);assert.equal(matrix[3][1],false);assert.equal(matrix[2][2],true);
 const format=0x77c4,read=(x,y)=>matrix[y][x]?1:0;
 for(let i=0;i<15;i++){
  const x=i<6?8:i<8?8:i===8?7:14-i,y=i<6?i:i<8?i+1:8;
  assert.equal(read(x,y),(format>>i)&1,`format information bit ${i}`);
 }
 const svg=qrCodeSvg('https://farmshield.example/certificate/00000000-0000-4000-8000-000000000001');
 assert.match(svg,/viewBox="0 0 45 45"/);assert.match(svg,/role="img"/);assert.match(svg,/<path d="M/);
});

test('QR generation rejects non-links and links beyond its supported size',()=>{
 assert.throws(()=>qrCodeMatrix('not a link'),/verification link/i);
 assert.throws(()=>qrCodeMatrix('https://farmshield.example/'+'.'.repeat(120)),/too long/i);
});

test('long Vercel deployment certificate URLs render without crashing the passport',()=>{
 const url='https://farmshield-phase12-staging-r9b4s0dc9-mamus-projects-2ecace9c.vercel.app/certificate/00000000-0000-4000-8000-000000000001';
 const matrix=qrCodeMatrix(url);
 assert.equal(matrix.length,41);
 assert.ok(matrix.every(row=>row.length===41));
 assert.match(qrCodeSvg(url),/viewBox="0 0 49 49"/);
 assert.match(optionalQrCodeSvg(url),/viewBox="0 0 49 49"/);
 assert.equal(optionalQrCodeSvg('https://example.com/'+'.'.repeat(200)),null);
});
