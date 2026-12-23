import {readFile,writeFile} from 'node:fs/promises';
import {findAnalogues,type HistoryRow} from '../lib/analogues.ts';
import {rankSignatureMatches,type SignatureArchive} from '../lib/astro-signature.ts';
import {signatureWindow} from '../lib/signature-generator.ts';
const dates=['2017-06-05','2022-05-30','2023-10-28','2024-04-24','2015-02-28','2020-09-25','2020-01-01','2014-11-28','2026-06-28'];
const a=JSON.parse(await readFile('data/macro-history.json','utf8'));const signatures:SignatureArchive=JSON.parse(await readFile('data/astro-signatures.json','utf8'));
const rows:HistoryRow[]=a.rows.map((r:any[])=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]}));
const market=rows.filter(r=>r.close!==null&&r.close>0).sort((a,b)=>a.date.localeCompare(b.date));
const selections=[];
for(const date of dates){const ref=signatureWindow(date),target={date,P:ref[0].scores[0],E:ref[0].scores[1],V:ref[0].scores[2]};const candidates=findAnalogues(rows,target,5,20,'1996-01-01',date,date).matches;const {ranked}=rankSignatureMatches(ref,signatures,candidates.map(c=>c.row.date));
 for(const method of ['path','astro','joint'] as const){const key=method==='path'?'pathRank':method==='astro'?'astroRank':'jointRank';const top=[...ranked].sort((a,b)=>a[key]-b[key]).slice(0,3);selections.push({date,method,eligible:ranked.length,matches:top.map(x=>x.date)})}
}
await writeFile('data/signature-trial-selections.json',JSON.stringify({version:'contact-sequence-v1',exposure:'Previously examined development dates',selections},null,2));
type Checkpoint={sessions:number;actual:number;historical:number;top3Median:number;error:number;medianError:number;direction:boolean;medianDirection:boolean};
type Observation={date:string;method:string;eligible:number;matches:string[];status:string;targetAnchor?:string;checkpoints?:Checkpoint[]};
const observations:Observation[]=[];
for(const s of selections){const i=market.findIndex(r=>r.date>=s.date);if(i<0||i+20>=market.length||!s.matches.length){observations.push({...s,status:'unavailable'});continue}
 const checkpoints=[5,10,15,20].map(h=>{const actual=100*(market[i+h].close!/market[i].close!-1);const past=s.matches.map(date=>{const j=market.findIndex(r=>r.date===date);if(j<0||j+h>=market.length||market[j+h].date>=s.date)throw Error('Historical outcome cutoff violation');return 100*(market[j+h].close!/market[j].close!-1)});const sorted=[...past].sort((a,b)=>a-b),median=sorted.length%2?sorted[Math.floor(sorted.length/2)]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;return {sessions:h,actual,historical:past[0],top3Median:median,error:Math.abs(actual-past[0]),medianError:Math.abs(actual-median),direction:Math.sign(actual)===Math.sign(past[0]),medianDirection:Math.sign(actual)===Math.sign(median)}});
 observations.push({...s,status:'complete',targetAnchor:market[i].date,checkpoints});
}
const summary=['path','astro','joint'].map(method=>{const checks=observations.filter(o=>o.method===method&&o.status==='complete').flatMap(o=>o.checkpoints||[]);return {method,checkpoints:checks.length,meanAbsoluteError:checks.reduce((a,b)=>a+b.error,0)/checks.length,directionCorrect:checks.filter(c=>c.direction).length,top3MedianMeanAbsoluteError:checks.reduce((a,b)=>a+b.medianError,0)/checks.length,top3MedianDirectionCorrect:checks.filter(c=>c.medianDirection).length}});
await writeFile('data/signature-trial-results.json',JSON.stringify({exposure:'Development examples; not independent validation',summary,observations},null,2));console.log(JSON.stringify(summary));
