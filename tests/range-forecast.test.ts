import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {HORIZON,backtest,compareAstro,forecastSessions,rangeScore,scorecard,toSessions,usualOdds,type Band,type Outcome} from '../lib/range-forecast.ts';
import {emptyLedger,ledgerOutcomes,recordForecasts} from '../lib/forecast-ledger.ts';
import {mergeVix,parseVixChart} from '../lib/india-vix.ts';
import {updateForecasts} from '../scripts/update-daily-archive.ts';
const read=(n:string)=>JSON.parse(readFileSync(new URL('../data/'+n,import.meta.url),'utf8'));
const history=read('macro-history.json'),vix=read('india-vix.json');
const sessions=toSessions(history.rows.map((r:any[])=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]})),vix.closes).filter(s=>s.date<='2026-11-23');
const band=(lo:number,hi:number):Band=>({sigma:1,typical:1,q:[lo,lo/2,hi/2,hi]});
test('a forecast never changes when later prices or scores change',()=>{
 const i=sessions.findIndex(s=>s.date>='2020-02-14'),date=sessions[i].date,changed=sessions.map((s,k)=>k>i?{...s,close:s.close*(1+k%7),scores:[99,99,99] as [number,number,number],vix:90}:s);
 assert.deepEqual(forecastSessions(changed,date)[0],forecastSessions(sessions,date)[0]);
 assert.deepEqual(forecastSessions(sessions.slice(0,i+1),date)[0],forecastSessions(sessions,date)[0]);
});
test('replay: the 8 in 10 range holds about 80% and beats a fixed range',()=>{
 const c=scorecard(backtest(sessions));assert.ok(c.days>3600);assert.ok(Math.abs(c.main!.inside80-80)<2);assert.ok(c.main!.score<c.flat!.score);assert.equal(c.test.passes,false);
});
test('without India VIX the forecast falls back to past volatility and says so',()=>{
 const f=forecastSessions(sessions.map((s,i)=>i===sessions.length-1?{...s,vix:null}:s),sessions.at(-1)!.date)[0];assert.equal(f.usesVix,false);assert.ok(f.main.q[0]<0&&f.main.q[3]>0);
});
test('range score adds ten times the miss; astrology needs 25 blocks and a clear lead',()=>{
 assert.equal(rangeScore(band(-2,2),1),4);assert.equal(rangeScore(band(-2,2),3),14);assert.equal(rangeScore(band(-2,2),-2.5),9);
 const days=(n:number,better:(i:number)=>number):Outcome[]=>Array.from({length:n},(_,i)=>({date:String(i),move:0,bands:{main:band(-2,2),astro:band(-2,2-better(i)),flat:band(-4,4)}}));
 assert.equal(compareAstro(days(240,()=>.1)).passes,false);assert.equal(compareAstro(days(250,()=>.1)).passes,true);
 assert.equal(compareAstro(days(250,i=>Math.floor(i/10)%2?.1:-.1)).passes,false);assert.equal(compareAstro([]).passes,false);
});
test('ledger records recent sessions once, never rewrites them, and scores after ten sessions',()=>{
 const cut=sessions.slice(0,-HORIZON),last=cut.at(-1)!,next=(d:string,n:number)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const first=recordForecasts(emptyLedger(),cut,next(last.date,4));assert.equal(first.entries.at(-1)!.date,last.date);
 assert.equal(recordForecasts(first,cut.map(s=>({...s,vix:50})),next(last.date,4)),first,'existing entries stay as written');
 assert.equal(ledgerOutcomes(first,cut).scored.length,0);assert.equal(ledgerOutcomes(first,cut).waiting,first.entries.length);
 const {scored,waiting}=ledgerOutcomes(first,sessions);assert.equal(waiting,0);assert.equal(scored.at(-1)!.move,100*(sessions.at(-1)!.close/last.close-1));
 assert.equal(recordForecasts(emptyLedger(),cut,next(last.date,30)).entries.length,0,'old sessions are not back-filled');
 const late={...first,entries:first.entries.map(e=>({...e,recordedOn:next(e.date,20)}))};assert.equal(ledgerOutcomes(late,sessions).scored.length,0);
});
test('India VIX: rejects other symbols, excludes today, keeps saved values',()=>{
 const chart=(symbol:string)=>({chart:{result:[{meta:{symbol},timestamp:[1795405500,1795491900],indicators:{quote:[{close:[14.2,null]}]}}]}});
 assert.throws(()=>parseVixChart(chart('^NSEI')));const got=parseVixChart(chart('^INDIAVIX'));assert.equal(Object.keys(got).length,1);
 const a={version:'v',source:'s',updated:'2026-01-01',closes:{'2026-01-01':10}};
 assert.deepEqual(mergeVix(a,{'2026-01-01':99,'2026-01-02':11,'2026-01-03':12},'2026-01-03').closes,{'2026-01-01':10,'2026-01-02':11});
});
test('daily job still records a forecast when India VIX is unavailable',async()=>{
 const root=await mkdtemp(join(tmpdir(),'forecast-'));try{await mkdir(join(root,'data'));await writeFile(join(root,'data','macro-history.json'),JSON.stringify(history));
  const r=await updateForecasts(root,new Date('2026-11-27T02:00:00Z'),(async()=>new Response('no',{status:503})) as typeof fetch);assert.ok(r.recorded>=1);assert.match(r.vixError,/503/);
  const l=JSON.parse(await readFile(join(root,'data','forecast-ledger.json'),'utf8'));assert.equal(l.entries.at(-1).date,'2026-11-23');assert.equal(l.entries.at(-1).usesVix,false);
 }finally{await rm(root,{recursive:true,force:true})}
});
test('usual odds count rises after every eligible session',()=>{const s=[1,2,3,2,5].map((close,i)=>({date:String(i),close,scores:[0,0,0] as [number,number,number],vix:null}));assert.deepEqual(usualOdds(s,1),{up:3,n:4,share:75});});
test('a late India VIX close is carried briefly, and the ledger waits for the real one',()=>{
 const rows=history.rows.filter((r:any[])=>r[0]<='2026-11-23').map((r:any[])=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]})),closes={...vix.closes};delete closes['2026-11-23'];
 const s=toSessions(rows,closes);assert.equal(s.at(-1)!.vixDate,'2026-11-20');assert.equal(forecastSessions(s,'2026-11-23')[0].usesVix,true);
 assert.ok(!recordForecasts(emptyLedger(),s,'2026-11-24').entries.some(e=>e.date==='2026-11-23'));
 assert.ok(recordForecasts(emptyLedger(),s,'2026-11-27').entries.some(e=>e.date==='2026-11-23'));
 for(const d of ['2026-11-20','2026-11-19','2026-11-18'])delete closes[d];assert.equal(toSessions(rows,closes).at(-1)!.vix,null);
});
