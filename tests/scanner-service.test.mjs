import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createServer as createHttpServer} from 'node:http';
import {createServer as createNetServer} from 'node:net';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

const secret='local-synthetic-scanner-test-secret';
const eicar=Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*','ascii');

async function listen(server){
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 return server.address().port;
}

async function reservePort(){
 const server=createNetServer();
 const port=await listen(server);
 await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
 return port;
}

function fakeClamd(){
 return createNetServer(socket=>{
  let buffer=Buffer.alloc(0),answered=false;
  const respond=value=>{if(answered)return;answered=true;socket.end(Buffer.from(value+'\0'));};
  socket.on('data',chunk=>{
   if(answered)return;
   buffer=Buffer.concat([buffer,chunk]);
   const commandEnd=buffer.indexOf(0);
   if(commandEnd<0)return;
   const command=buffer.subarray(0,commandEnd).toString('utf8');
   if(command==='zVERSION'){respond('ClamAV 1.4.6 local synthetic daemon');return;}
   if(command!=='zINSTREAM'){respond('ERROR');return;}
   let offset=commandEnd+1;const parts=[];
   while(buffer.length>=offset+4){
    const length=buffer.readUInt32BE(offset);offset+=4;
    if(length===0){
     const bytes=Buffer.concat(parts);
     respond(bytes.includes(Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE'))?'Eicar-Test-Signature FOUND':'stream: OK');
     return;
    }
    if(buffer.length<offset+length)return;
    parts.push(buffer.subarray(offset,offset+length));offset+=length;
   }
  });
 });
}

function makeTicket(ownerId,recordId,documentId,kind='draft'){
 const objectPath=`${ownerId}/drafts/${recordId}/lease-${documentId}.pdf`;
 const ticket={kind,record_id:recordId,owner_id:ownerId,object_path:objectPath,expires_at:Math.floor(Date.now()/1000)+180};
 const payload=['v1',ticket.kind,ticket.record_id,ticket.owner_id,ticket.object_path,String(ticket.expires_at)].join('\n');
 ticket.ticket_signature=createHmac('sha256',secret).update(payload).digest('hex');
 return ticket;
}

test('scanner rejects an unsigned ticket and returns signed clean and infected receipts',{timeout:20000},async t=>{
 const objectBytes=new Map();let storageReads=0,scanner;
 const clamd=fakeClamd();
 const clamdPort=await listen(clamd);
 const storage=createHttpServer((req,res)=>{
  storageReads++;
  const prefix='/storage/v1/object/sign/farmshield-land-documents/';
  const url=new URL(req.url,'http://127.0.0.1');
  if(req.method!=='GET'||!url.pathname.startsWith(prefix)||!url.searchParams.has('token')){res.writeHead(404);res.end();return;}
  const path=decodeURIComponent(url.pathname.slice(prefix.length)),bytes=objectBytes.get(path);
  if(!bytes){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':'application/pdf','content-length':bytes.length});res.end(bytes);
 });
 const storagePort=await listen(storage);
 const scannerPort=await reservePort();
 scanner=spawn(process.execPath,[fileURLToPath(new URL('../scanner/server.mjs',import.meta.url))],{
  env:{...process.env,PORT:String(scannerPort),CLAMD_HOST:'127.0.0.1',CLAMD_PORT:String(clamdPort),LAND_SCAN_HMAC_SECRET:secret,SUPABASE_URL:`http://127.0.0.1:${storagePort}`},
  stdio:['ignore','ignore','pipe']
 });
 let stderr='';scanner.stderr.setEncoding('utf8');scanner.stderr.on('data',chunk=>stderr+=chunk);
 t.after(async()=>{
  scanner.kill();
  await Promise.all([new Promise(resolve=>clamd.close(()=>resolve())),new Promise(resolve=>storage.close(()=>resolve()))]);
 });

 const scannerUrl=`http://127.0.0.1:${scannerPort}/internal/malware-scan/scan`;
 let healthy=false;
 for(let attempt=0;attempt<100;attempt++){
  if(scanner.exitCode!==null)throw Error(`scanner exited before healthy: ${stderr}`);
  try{const response=await fetch(`http://127.0.0.1:${scannerPort}/healthz`);if(response.ok&&(await response.json()).self_test_passed){healthy=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 assert.equal(healthy,true,`scanner did not become healthy: ${stderr}`);

 const owner='00000000-0000-4000-8000-000000000001';
 const record='00000000-0000-4000-8000-000000000002';
 const cleanDocument='00000000-0000-4000-8000-000000000003';
 const cleanTicket=makeTicket(owner,record,cleanDocument);
 const cleanBytes=Buffer.from('%PDF-1.7\nSynthetic local scanner check.\n','ascii');
 objectBytes.set(cleanTicket.object_path,cleanBytes);
 const signedUrl=`http://127.0.0.1:${storagePort}/storage/v1/object/sign/farmshield-land-documents/${encodeURIComponent(cleanTicket.object_path)}?token=synthetic`;

 const rejected=await fetch(scannerUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket:{...cleanTicket,ticket_signature:'0'.repeat(64)},download_url:signedUrl})});
 assert.equal(rejected.status,401);
 assert.equal(storageReads,0,'invalid ticket must not download a file');

 const cleanResponse=await fetch(scannerUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket:cleanTicket,download_url:signedUrl})});
 assert.equal(cleanResponse.status,200);
 const cleanReceipt=await cleanResponse.json();
 assert.equal(cleanReceipt.verdict,'clean');
 assert.equal(cleanReceipt.sha256,createHash('sha256').update(cleanBytes).digest('hex'));
 const receiptPayload=['v1',cleanReceipt.kind,cleanReceipt.record_id,cleanReceipt.owner_id,cleanReceipt.object_path,cleanReceipt.sha256,cleanReceipt.verdict,cleanReceipt.engine_version,cleanReceipt.scanned_at].join('\n');
 assert.equal(cleanReceipt.signature,createHmac('sha256',secret).update(receiptPayload).digest('hex'));

 const infectedDocument='00000000-0000-4000-8000-000000000004';
 const infectedTicket=makeTicket(owner,record,infectedDocument,'document');
 const infectedBytes=Buffer.concat([Buffer.from('%PDF-1.7\nSynthetic EICAR marker: ','ascii'),eicar]);
 objectBytes.set(infectedTicket.object_path,infectedBytes);
 const infectedUrl=`http://127.0.0.1:${storagePort}/storage/v1/object/sign/farmshield-land-documents/${encodeURIComponent(infectedTicket.object_path)}?token=synthetic`;
 const infectedResponse=await fetch(scannerUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket:infectedTicket,download_url:infectedUrl})});
 assert.equal(infectedResponse.status,200);
 assert.equal((await infectedResponse.json()).verdict,'infected');
});
