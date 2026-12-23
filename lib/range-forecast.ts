import type {HistoryRow} from './analogues.ts';
/** Ten-session Nifty range forecast, and the same forecast with P/E/V added. Price outcomes are used only once they are complete. */
export const RANGE_VERSION='range-v1';
export const HORIZON=10;
export const TEST_FROM='2012-01-01';
const MIN_TRAIN=500;
export type Session={date:string;close:number;scores:[number,number,number];vix:number|null;vixDate?:string};
export type Band={sigma:number;typical:number;q:[number,number,number,number]}; // % moves: 10th, 25th, 75th, 90th percentile
export type DayForecast={date:string;index:number;usesVix:boolean;main:Band;astro:Band;flat:Band};
export type ModelName='main'|'astro'|'flat';

/** India VIX can be published late or skip a special session, so the last close is carried for at most this many sessions. */
export const VIX_CARRY=3;
export function toSessions(rows:HistoryRow[],vix:Record<string,number>):Session[]{
 const s=rows.filter(r=>r.close!==null&&r.close>0).sort((a,b)=>a.date.localeCompare(b.date));
 return s.map((r,i)=>{let vixDate='';for(let k=0;k<=VIX_CARRY&&k<=i&&!vixDate;k++)if(vix[s[i-k].date]>0)vixDate=s[i-k].date;return {date:r.date,close:r.close!,scores:[r.P,r.E,r.V],vix:vixDate?vix[vixDate]:null,vixDate};});
}
function solve(a:number[][],b:number[]){
 const n=b.length,m=a.map((r,i)=>[...r,b[i]]);
 for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;[m[i],m[p]]=[m[p],m[i]];
  for(let j=i+1;j<n;j++){const f=m[j][i]/m[i][i];for(let k=i;k<=n;k++)m[j][k]-=f*m[i][k];}}
 const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=m[i][n];for(let j=i+1;j<n;j++)s-=m[i][j]*x[j];x[i]=s/m[i][i];}return x as number[];
}
export function quantile(sorted:ArrayLike<number>,q:number){const k=(sorted.length-1)*q,i=Math.floor(k);return sorted[i]+(k-i)*((sorted[i+1]??sorted[i])-sorted[i]);}
type Fit={beta:number[];q:Band['q'];absMean:number};
type Prepared={logVol:(number[]|null)[];move:number[];target:number[]};
function prepare(s:Session[]):Prepared{
 const sq=[0];for(let i=1;i<s.length;i++)sq.push(sq[i-1]+(100*Math.log(s[i].close/s[i-1].close))**2);
 const vol=(a:number,b:number)=>Math.log(Math.sqrt((sq[b]-sq[a])/(b-a))+.05);
 return {logVol:s.map((_,i)=>i<60?null:[vol(i-5,i),vol(i-20,i),vol(i-60,i)]),
  move:s.map((r,i)=>i+HORIZON<s.length?100*(s[i+HORIZON].close/r.close-1):NaN),
  target:s.map((_,i)=>i+HORIZON<s.length?vol(i,i+HORIZON):NaN)};
}
function features(s:Session[],p:Prepared,i:number,withVix:boolean,withAstro:boolean){
 const base=p.logVol[i];if(!base||withVix&&s[i].vix===null)return null;
 return [1,...base,...(withVix?[Math.log(s[i].vix!)]:[]),...(withAstro?s[i].scores.map(v=>v/100):[])];
}
const dot=(a:number[],b:number[])=>a.reduce((t,v,i)=>t+v*b[i],0);
const toSigma=(logVol:number)=>Math.max(.05,Math.exp(logVol)-.05)*Math.sqrt(HORIZON);
/** Train only on sessions whose ten-session outcome was known before session `before`. */
function train(s:Session[],p:Prepared,before:number,withVix:boolean,withAstro:boolean):Fit|null{
 const X:number[][]=[],idx:number[]=[];
 for(let i=60;i+HORIZON<before;i++){const f=features(s,p,i,withVix,withAstro);if(f){X.push(f);idx.push(i);}}
 if(X.length<MIN_TRAIN)return null;
 const n=X[0].length,A=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j&&i?1e-3:0)),b=Array(n).fill(0);
 X.forEach((f,r)=>{const y=p.target[idx[r]];for(let i=0;i<n;i++){b[i]+=f[i]*y;for(let j=0;j<n;j++)A[i][j]+=f[i]*f[j];}});
 const beta=solve(A,b),z=Float64Array.from(X,(f,r)=>p.move[idx[r]]/toSigma(dot(f,beta)));
 let abs=0;for(const v of z)abs+=Math.abs(v);z.sort();
 return {beta,q:[quantile(z,.1),quantile(z,.25),quantile(z,.75),quantile(z,.9)],absMean:abs/z.length};
}
function band(fit:Fit,f:number[]):Band{const sigma=toSigma(dot(f,fit.beta));return {sigma,typical:sigma*fit.absMean,q:fit.q.map(v=>v*sigma) as Band['q']};}
function flatBand(p:Prepared,before:number):Band{
 const m=Float64Array.from(p.move.slice(60,Math.max(60,before-HORIZON)));let abs=0,sq=0;for(const v of m){abs+=Math.abs(v);sq+=v*v;}m.sort();
 return {sigma:Math.sqrt(sq/m.length),typical:abs/m.length,q:[quantile(m,.1),quantile(m,.25),quantile(m,.75),quantile(m,.9)]};
}
/** One forecast per session from `from`. Weights are refitted at the first session of each month. */
export function forecastSessions(s:Session[],from=TEST_FROM):DayForecast[]{
 const p=prepare(s),out:DayForecast[]=[];let month='',monthStart=0;
 let fits:{vix:[Fit|null,Fit|null];plain:[Fit|null,Fit|null]}|null=null,flat:Band|null=null;
 let i=s.findIndex(r=>r.date>=from);if(i<0)return out;
 while(i>0&&s[i-1].date.slice(0,7)===s[i].date.slice(0,7))i--; // same monthly refit whatever start date is asked for
 for(;i<s.length;i++){
  if(s[i].date.slice(0,7)!==month){month=s[i].date.slice(0,7);monthStart=i;fits=null;flat=null;}
  if(s[i].date<from)continue;
  fits??={vix:[train(s,p,monthStart,true,false),train(s,p,monthStart,true,true)],plain:[train(s,p,monthStart,false,false),train(s,p,monthStart,false,true)]};
  const usesVix=s[i].vix!==null&&!!fits.vix[0],pair=usesVix?fits.vix:fits.plain;
  const a=features(s,p,i,usesVix,false),b=features(s,p,i,usesVix,true);if(!pair[0]||!pair[1]||!a||!b)continue;
  flat??=flatBand(p,monthStart);
  out.push({date:s[i].date,index:i,usesVix,main:band(pair[0],a),astro:band(pair[1],b),flat});
 }
 return out;
}
/** Interval score for the 80% range: width plus a penalty of 10x any miss. Lower is better. */
export function rangeScore(b:Band,move:number){const [lo,,,hi]=b.q;return hi-lo+10*Math.max(0,lo-move)+10*Math.max(0,move-hi);}
export type Outcome={date:string;move:number;bands:Record<ModelName,Band>};
export type ModelScore={inside80:number;inside50:number;width:number;score:number;sizeError:number};
export function scoreModel(outcomes:Outcome[],m:ModelName):ModelScore|null{
 const n=outcomes.length;if(!n)return null;const avg=(f:(o:Outcome)=>number)=>outcomes.reduce((t,o)=>t+f(o),0)/n;
 return {inside80:100*avg(o=>+(o.move>=o.bands[m].q[0]&&o.move<=o.bands[m].q[3])),inside50:100*avg(o=>+(o.move>=o.bands[m].q[1]&&o.move<=o.bands[m].q[2])),
  width:avg(o=>o.bands[m].q[3]-o.bands[m].q[0]),score:avg(o=>rangeScore(o.bands[m],o.move)),sizeError:avg(o=>Math.abs(Math.abs(o.move)-o.bands[m].typical))};
}
export const NEEDED_BLOCKS=25;
/** Daily ten-session outcomes overlap, so compare averages over separate ten-session blocks. */
export function compareAstro(outcomes:Outcome[]){
 const lead:number[]=[];for(let i=0;i+HORIZON<=outcomes.length;i+=HORIZON)lead.push(outcomes.slice(i,i+HORIZON).reduce((t,o)=>t+rangeScore(o.bands.main,o.move)-rangeScore(o.bands.astro,o.move),0)/HORIZON);
 const n=lead.length,mean=n?lead.reduce((a,b)=>a+b,0)/n:0,se=n>1?Math.sqrt(lead.reduce((t,v)=>t+(v-mean)**2,0)/(n-1)/n):0;
 return {blocks:n,needed:NEEDED_BLOCKS,lead:mean,se,passes:n>=NEEDED_BLOCKS&&mean>2*se&&mean>0};
}
export function backtest(s:Session[],from=TEST_FROM):Outcome[]{
 return forecastSessions(s,from).filter(f=>f.index+HORIZON<s.length).map(f=>({date:f.date,move:100*(s[f.index+HORIZON].close/s[f.index].close-1),bands:{main:f.main,astro:f.astro,flat:f.flat}}));
}
export function scorecard(outcomes:Outcome[]){
 return {days:outcomes.length,from:outcomes[0]?.date||'',through:outcomes.at(-1)?.date||'',main:scoreModel(outcomes,'main'),astro:scoreModel(outcomes,'astro'),flat:scoreModel(outcomes,'flat'),test:compareAstro(outcomes)};
}
/** Plain odds: how often any session was followed by a rise. */
export function usualOdds(s:Session[],horizon=HORIZON){let up=0,n=0;for(let i=0;i+horizon<s.length;i++){n++;if(s[i+horizon].close>s[i].close)up++;}return {up,n,share:n?100*up/n:0};}
