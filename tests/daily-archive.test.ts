import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {istToday,applyPublishedClose,updateArchive} from '../scripts/update-daily-archive.ts';
import {signatureForDate} from '../lib/signature-generator.ts';
import {ENGINE_VERSION} from '../lib/astro-signature.ts';
test('IST cutoff excludes the current day and a different published close does not overwrite history',()=>{
 assert.equal(istToday(new Date('2026-11-23T20:00:00Z')),'2026-11-24');const row:[string,number,number,number,number|null]=['2026-11-20',1,2,3,25000];assert.ok(applyPublishedClose(row,25001));assert.equal(row[4],25000);assert.throws(()=>applyPublishedClose(row,NaN));
});
async function fixture(){const root=await mkdtemp(join(tmpdir(),'nifty-archive-'));await mkdir(join(root,'data'));const s=signatureForDate('2026-11-20');await writeFile(join(root,'data','macro-history.json'),JSON.stringify({version:ENGINE_VERSION,scoreTime:'12:00 UTC',priceSource:'test',priceUpdated:s.date,columns:['date','P','E','V','close'],rows:[[s.date,...s.scores,25000]]}));return root}
test('daily append persists verified closes, retains weekend gaps and is idempotent',async()=>{
 const root=await fixture();let todayRequested=false;
 const mock=(async(url:any)=>{const u=String(url);if(u.includes('24112026'))todayRequested=true;if(u.includes('21112026')||u.includes('22112026'))return new Response('missing',{status:404});const date=u.includes('20112026')?'20-11-2026':'23-11-2026';return new Response(`Index Name,Index Date,Closing Index Value\nNifty 50,${date},${date.startsWith('20')?25000:25100}\n`)} ) as typeof fetch;
 try{await updateArchive(root,new Date('2026-11-24T02:00:00Z'),mock);const first=JSON.parse(await readFile(join(root,'data','macro-history.json'),'utf8'));assert.equal(first.rows.length,4);assert.equal(first.priceUpdated,'2026-11-23');assert.equal(first.rows[1][4],null);assert.equal(first.rows[2][4],null);assert.equal(first.rows[3][4],25100);assert.equal(todayRequested,false);await updateArchive(root,new Date('2026-11-24T02:00:00Z'),mock);assert.deepEqual(JSON.parse(await readFile(join(root,'data','macro-history.json'),'utf8')),first)}finally{await rm(root,{recursive:true,force:true})}
});
test('source failure leaves the prior durable archive intact',async()=>{const root=await fixture();try{const before=await readFile(join(root,'data','macro-history.json'),'utf8');await assert.rejects(()=>updateArchive(root,new Date('2026-11-24T02:00:00Z'),(async()=>new Response('blocked',{status:503})) as typeof fetch),/No NSE reports/);assert.equal(await readFile(join(root,'data','macro-history.json'),'utf8'),before)}finally{await rm(root,{recursive:true,force:true})}});
