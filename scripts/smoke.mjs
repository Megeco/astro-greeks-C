// Run after npm run build. Exercises the actual production HTTP boundary.
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const port=Number(process.env.SMOKE_PORT||3011),url=`http://127.0.0.1:${port}`;
process.env.RESEARCH_ARCHIVE_REMOTE='0';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{stdio:['ignore','pipe','pipe']});
let log='';server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
async function post(x){const r=await fetch(url+'/api/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});return {status:r.status,data:await r.json()}}
try{
 let up=false;for(let i=0;i<80;i++){try{if((await fetch(url)).ok){up=true;break}}catch{}await delay(100)}assert.ok(up,log);
 const front=await(await fetch(url)).text();assert.ok(front.includes('Where Nifty may be in 10 sessions'));
 const fr=await fetch(url+'/api/forecast');assert.equal(fr.status,200);const fc=await fr.json();assert.equal(fc.anchor.date,'2026-11-23');assert.ok(fc.forecast.main.q[0]<0&&fc.forecast.main.q[3]>0);assert.ok(fc.past.days>3600);assert.ok(Math.abs(fc.past.main.inside80-80)<2);assert.ok(fc.past.main.score<fc.past.flat.score);assert.equal(fc.live.days,0);
 const home=await(await fetch(url+'/astrology')).text();assert.ok(home.includes('Our next 75 days'));assert.ok(home.includes('Nifty reference'));assert.ok(home.includes('Our observations'));assert.equal((await fetch(url+'/options')).status,200);assert.equal((await fetch(url+'/api/macro?date=invalid')).status,400);assert.equal(home.includes('P − E'),false);assert.equal(home.includes('<svg'),false);assert.equal((await fetch(url+'/research')).status,200);
 const forwardResponse=await fetch(url+'/api/macro?date=2026-10-23&days=75');assert.equal(forwardResponse.status,200);const forward=await forwardResponse.json();assert.equal(forward.rows.length,75);assert.equal(forward.rows[0].date,'2026-10-23');assert.equal(forward.rows.at(-1).date,'2027-01-05');assert.equal(forward.sourceVersion,'37.9.14-consistency-3');assert.ok(home.includes('Daily 75-day P/E/V table'));
 const history=await(await fetch(url+'/api/macro-history')).json();assert.ok(history.rows.length>=11252);assert.ok(history.rows.filter(r=>r[4]!==null).length>=7662);assert.ok(history.rows.every(r=>r[0]<new Date(Date.now()+19800000).toISOString().slice(0,10)));assert.ok(history.sync.lastAttempt);assert.equal(history.historyApiVersion,'daily-archive-v1');assert.equal(history.priceUpdated,'2026-11-23');
 for(const date of ['1996-01-01','1999-10-01','2008-10-24','2026-10-23']){const response=await fetch(url+'/api/transits?date='+date);assert.equal(response.status,200);const j=await response.json();assert.equal(j.positions.length,12);const row=history.rows.find(r=>r[0]===date);if(row)assert.deepEqual([j.P,j.E,j.V],row.slice(1,4));}
 const boot=await(await fetch(url+'/api/research')).json();assert.equal(boot.studies.length,6);assert.equal(boot.studies[0].results,undefined);
 const w=await post({op:'workspace',cutoff:'2024-07-15'});assert.equal(w.status,200);assert.equal(w.data.macro.length,75);assert.equal(w.data.snapshot.date,'2024-07-15');assert.ok(w.data.history.every(d=>d.date<='2024-07-15'));assert.equal(w.data.snapshot.quotes.some(q=>q.strike===25500&&q.expiry==='2024-09-26'),true);
 const old=await post({op:'workspace',cutoff:'2018-02-15'});assert.equal(old.data.snapshot,null);assert.equal(old.data.macro.length,75);
 const plan={name:'API fixture',cutoff:'2024-07-15',horizon:'2024-08-20',windowStart:'2024-08-01',windowEnd:'2024-08-01',entryPolicy:'scheduled',mode:'trade',type:'PE',expiry:'2024-09-26',selection:'fixed',strike:25500,lots:1,minVolume:1000,minOI:1000,capPct:5,slippagePct:1,reserve:100,management:'monitor',profitPct:50,lossPct:40,followThroughDate:'2024-08-09',bias:'fixture',notes:'',milestones:['2024-08-19'],strictQuarter:true,ruleVersion:'v1'};
 const sigResponse=await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:'2026-11-24',candidates:['2019-01-01','2008-09-01']})});assert.equal(sigResponse.status,200);const sig=await sigResponse.json();assert.equal(sig.ranked.length,2);assert.ok(sig.ranked.every(r=>r.fit>=0&&r.fit<=1));assert.equal((await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,400);
 // Full-history regression for the screenshot reference, including actual main-list selection.
 const {findAnalogueCandidates}=await import('../lib/analogues.ts');
 const {selectRankedMatches}=await import('../lib/match-selection.ts');
 const reference=await(await fetch(url+'/api/transits?date=2026-02-24')).json();
 const historyRows=history.rows.map(r=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]}));
 const {referenceCoverage}=await import('../lib/nifty-comparison.ts');
 const coverage=referenceCoverage(historyRows,'2026-02-24','2026-11-24',10);assert.equal(coverage.kind,'complete');assert.equal(coverage.actual.length,11);assert.equal(coverage.actual[0].date,'2026-02-24');
 const candidates=findAnalogueCandidates(historyRows,reference,100,10,'1996-01-01','2026-11-23','2026-11-24');
 const started=Date.now();
 const combinedResponse=await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:'2026-02-24',candidates:candidates.map(c=>c.row.date)})});
 assert.equal(combinedResponse.status,200);const combined=await combinedResponse.json();
 assert.ok(combined.ranked.length>7000);
 const joint=selectRankedMatches(candidates,combined.ranked,'joint',10).slice(0,3).map(c=>c.row.date);
 const pathOnly=selectRankedMatches(candidates,combined.ranked,'path',10).slice(0,3).map(c=>c.row.date);
 assert.equal(joint.length,3);assert.equal(joint[0],combined.ranked[0].date);
 assert.notDeepEqual(joint,pathOnly);
 console.log(JSON.stringify({screenshotReference:'2026-02-24',eligible:combined.ranked.length,joint,pathOnly,elapsedMs:Date.now()-started}));
 // Reproduce the failing Nov 25 deployment query and enforce the uncompressed wire budget.
 const novReference=await(await fetch(url+'/api/transits?date=2026-11-25')).json();
 const novCandidates=findAnalogueCandidates(historyRows,novReference,100,10,'1996-01-01','2026-11-23','2026-11-25');
 const novResponse=await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:'2026-11-25',candidates:novCandidates.map(c=>c.row.date)})});
 assert.equal(novResponse.status,200);const novText=await novResponse.text(),nov=JSON.parse(novText);
 assert.ok(Buffer.byteLength(novText)<3_500_000,'Uncompressed ranking response must remain safely below Vercel response limit');
 assert.equal(nov.detailsIncluded,false);assert.ok(nov.ranked.length>7500);
 const detailDates=selectRankedMatches(novCandidates,nov.ranked,'joint',10).slice(0,3).map(r=>r.row.date);
 const detailResponse=await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:'2026-11-25',candidates:detailDates,details:true})});
 assert.equal(detailResponse.status,200);const detailText=await detailResponse.text(),details=JSON.parse(detailText);
 assert.equal(details.detailsIncluded,true);assert.equal(details.ranked.length,3);assert.ok(Buffer.byteLength(detailText)<30_000);
 for(const detail of details.ranked){const summary=nov.ranked.find(r=>r.date===detail.date);assert.equal(detail.fit,summary.fit);assert.equal(detail.pathGap,summary.pathGap);assert.ok(detail.sharedContacts.length>0);}
 const overDetail=await fetch(url+'/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:'2026-11-25',candidates:novCandidates.slice(0,5).map(c=>c.row.date),details:true})});assert.equal(overDetail.status,400);
 console.log(JSON.stringify({reference:'2026-11-25',eligible:nov.ranked.length,responseBytes:Buffer.byteLength(novText),detailBytes:Buffer.byteLength(detailText),topThree:detailDates}));
 const frozen=await post({op:'freeze',plan});assert.equal(frozen.status,200);assert.equal(frozen.data.hash.length,64);
 const reveal=await post({op:'replay',record:frozen.data});assert.equal(reveal.status,200);assert.equal(reveal.data.result.exitDate,'2024-08-06');assert.ok(Math.abs(reveal.data.result.netPnL-12833.6)<.0001);
 const mon=await post({op:'monitor',record:frozen.data,observation:'2024-08-05'});assert.equal(mon.data.result.status,'open');assert.ok(mon.data.market.every(d=>d.date<='2024-08-05'));
 const tampered=structuredClone(frozen.data);tampered.plan.capPct=50;assert.equal((await post({op:'replay',record:tampered})).status,400);
 const bad=await post({op:'validate',pack:{name:'test',source:'test',macroVersion:'other',macro:[['2018-01-01',1,2,3]]}});assert.equal(bad.status,400);
 const conflict=await post({op:'validate',pack:{name:'test',source:'test',macroVersion:boot.engine,macro:[['2024-07-15',99999,0,0]]}});assert.equal(conflict.status,400);
 const mark=await post({op:'mark',date:'2024-08-06',expiry:'2024-09-26',strike:25500,type:'PE'});assert.equal(mark.status,200);assert.ok(mark.data.mark.date<='2024-08-06');assert.equal(mark.data.mark.kind,'archive');
 const studies=await post({op:'study',id:'august-entry-comparison'});assert.equal(studies.data.results.length,72);
 console.log('PASS: production page, cutoff isolation, 2018 gap, frozen replay, monitoring cutoff, tamper rejection, import conflicts, study reveal.');
}finally{server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
