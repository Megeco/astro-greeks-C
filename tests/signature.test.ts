import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSignature,compactSignatureRanking,compareSignatures,rankSignatureMatches,shiftDate,SIGNATURE_VERSION,ENGINE_VERSION,type SignatureDay,type Contact} from '../lib/astro-signature.ts';
import {signatureForDate} from '../lib/signature-generator.ts';
import {getResearchContext} from '../lib/astro-engine/realEphemeris.js';
const contact:Contact=['aspect:mars+saturn:square:pressure',10,1,'applying'];
const day=(date:string,contacts:Contact[]=[contact]):SignatureDay=>({date,scores:[12,4,8],motion:0,contacts});
test('identical scores with different contacts do not imply signature similarity',()=>{
 const a=[day('2026-01-01')],same=[day('2000-01-01')],different=[day('2000-01-01',[['aspect:jupiter+venus:trine:expansion',10,1,'applying']])];
 assert.equal(compareSignatures(a,same).fit,1);assert.equal(compareSignatures(a,different).fit,0);
});
test('phase reversal and contact-order reversal reduce an otherwise equal match',()=>{
 const applying=day('2026-01-01'),separating=day('2000-01-01',[[contact[0],10,1,'separating']]);assert.ok(compareSignatures([applying],[separating]).fit<1);
 const reference=[applying,day('2026-01-02',[])],reversed=[day('2000-01-01',[]),day('2000-01-02')];assert.equal(compareSignatures(reference,reversed).overlap,0);
});
test('canonical contact identity deduplicates pair order and keeps the strongest contribution',()=>{
 const sig=buildSignature({date:'2026-01-01',scores:[1,2,3],positions:{},nextPositions:{},events:[{label:'Saturn-Mars square',planets:['saturn','mars'],aspect:'square',type:'pressure',strength:6},{label:'Mars-Saturn square',planets:['mars','saturn'],aspect:'square',type:'pressure',strength:10}]});
 assert.equal(sig.contacts.length,1);assert.equal(sig.contacts[0][1],10);
});
test('complete past windows only; no market price fields enter the ranking',()=>{
 const reference=Array.from({length:75},(_,i)=>day(shiftDate('2026-01-01',i))),days:Record<string,SignatureDay>={};
 for(let i=0;i<75;i++)days[shiftDate('2000-01-01',i)]=day(shiftDate('2000-01-01',i));
 const archive={version:SIGNATURE_VERSION,engineVersion:ENGINE_VERSION,days};const a=rankSignatureMatches(reference,archive,['2000-01-01','2025-12-01','2000-01-02']);assert.equal(a.ranked.length,1);assert.equal(a.unavailable.length,2);
 for(const r of Object.values(days))Object.assign(r,{close:999999,return:500});assert.deepEqual(rankSignatureMatches(reference,archive,['2000-01-01']).ranked,a.ranked);
});
test('signature adapter preserves original P/E/V calculations and returns real differentiated phases',()=>{
 for(const date of ['1996-01-01','2008-10-24','2026-11-23']){const original=getResearchContext(date),sig=signatureForDate(date);assert.deepEqual(sig.scores,[original.P,original.E,original.V]);assert.ok(sig.contacts.length);assert.ok(sig.contacts.every(c=>Number.isFinite(c[1])))}
});

test('compact transport preserves every similarity value and global rank, removing explanations only',()=>{
 const ref=Array.from({length:75},(_,i)=>day(shiftDate('2026-01-01',i)));
 const days=Object.fromEntries(Array.from({length:100},(_,i)=>{const r=day(shiftDate('2000-01-01',i));return [r.date,r]}));
 const result=rankSignatureMatches(ref,{version:SIGNATURE_VERSION,engineVersion:ENGINE_VERSION,days},['2000-01-01','2000-01-02']);
 const compact=compactSignatureRanking(result);
 assert.ok(result.ranked[0].sharedContacts.length>0);
 assert.deepEqual(compact.unavailable,result.unavailable);
 compact.ranked.forEach((row,i)=>{
  const {sharedContacts,referenceOnly,historicalOnly,...metrics}=row;
  const {sharedContacts:a,referenceOnly:b,historicalOnly:c,...original}=result.ranked[i];
  assert.deepEqual(metrics,original);assert.deepEqual(sharedContacts,[]);
 });
 assert.ok(JSON.stringify(compact).length<JSON.stringify(result).length);
});
