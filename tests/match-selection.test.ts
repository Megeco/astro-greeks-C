import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRankedMatches,type Ranking} from '../lib/match-selection.ts';
import {referenceCloses,closingChange,referenceCoverage} from '../lib/nifty-comparison.ts';
import type {Analogue,HistoryRow} from '../lib/analogues.ts';
const candidate=(date:string,index:number,distance:number)=>({row:{date,P:0,E:0,V:0,close:100},index,distance,returns:{10:1},path:[0],pathRows:[],worst:0}) as Analogue;
test('combined ranking drives selected dates before episode spacing; modes share pool',()=>{
 const candidates=[candidate('2000-01-01',0,0),candidate('2000-01-02',1,8),candidate('2000-02-01',30,2)];
 const rankings=[{date:'2000-01-01',pathRank:1,astroRank:3,jointRank:3},{date:'2000-01-02',pathRank:2,astroRank:1,jointRank:1},{date:'2000-02-01',pathRank:3,astroRank:2,jointRank:2}] as Ranking[];
 assert.deepEqual(selectRankedMatches(candidates,rankings,'joint',10).map(r=>r.row.date),['2000-01-02','2000-02-01']);
 assert.equal(selectRankedMatches(candidates,rankings,'path',10)[0].row.date,'2000-01-01');
 assert.deepEqual(selectRankedMatches(candidates,[],'joint',10),[],'never silently fall back to old dates');
 candidates.forEach(c=>c.returns[10]=999);
 assert.equal(selectRankedMatches(candidates,rankings,'joint',10)[0].row.date,'2000-01-02');
});
const row=(date:string,close:number|null):HistoryRow=>({date,P:0,E:0,V:0,close});
test('actual overlay starts at next available close and stops before today without filling gaps',()=>{
 const rows=[row('2026-02-20',100),row('2026-02-21',null),row('2026-02-23',200),row('2026-02-24',220),row('2026-02-25',250)];
 const actual=referenceCloses(rows,'2026-02-21','2026-02-25',10);
 assert.deepEqual(actual.map(r=>r.date),['2026-02-23','2026-02-24']);
 assert.equal(closingChange(actual,0),0);assert.ok(Math.abs(closingChange(actual,1)!-10)<1e-10);
 assert.equal(closingChange(actual,2),null);
 assert.deepEqual(referenceCloses(rows,'2026-03-01','2026-02-25',10),[]);
 assert.equal(closingChange([row('2000-01-01',1000),row('2000-01-02',1100)],1),closingChange(actual,1));
});

test('daily coverage distinguishes future observations from an expired archive',()=>{
 const rows=[row('2026-10-20',100),row('2026-10-21',110)];
 const stale=referenceCoverage(rows,'2026-11-01','2026-11-24',10);
 assert.equal(stale.kind,'archive-gap');assert.match(stale.message,/2026-10-21/);assert.equal(stale.actual.length,0);
 const today=referenceCoverage(rows,'2026-11-24','2026-11-24',10);
 assert.equal(today.kind,'unobserved');assert.match(today.message,/is today/);
 const future=referenceCoverage(rows,'2026-12-01','2026-11-24',10);
 assert.match(future.message,/in the future/);
 const partial=referenceCoverage(rows,'2026-10-20','2026-11-24',10);
 assert.equal(partial.kind,'partial');assert.match(partial.message,/2 of 11/);
 const complete=referenceCoverage(rows,'2026-10-20','2026-11-24',1);
 assert.equal(complete.kind,'complete');
});
