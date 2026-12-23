import {readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseNiftyReport} from '../lib/nifty-report.ts';
import {SIGNATURE_VERSION,ENGINE_VERSION,shiftDate,type SignatureArchive} from '../lib/astro-signature.ts';
import {signatureForDate} from '../lib/signature-generator.ts';
import type {HistoryArchive} from '../lib/archive-store.ts';
import {VIX_URL,VIX_VERSION,parseVixChart,mergeVix,type VixArchive} from '../lib/india-vix.ts';
import {emptyLedger,recordForecasts,type Ledger} from '../lib/forecast-ledger.ts';
import {toSessions} from '../lib/range-forecast.ts';
export function istToday(now=new Date()){return new Date(now.getTime()+19800000).toISOString().slice(0,10)}
export function reportUrl(date:string){return `https://nsearchives.nseindia.com/content/indices/ind_close_all_${date.slice(8,10)}${date.slice(5,7)}${date.slice(0,4)}.csv`}
export function applyPublishedClose(row:HistoryArchive['rows'][number],close:number){
 if(!Number.isFinite(close)||close<=0)throw Error('Invalid published close.');
 if(row[4]!==null&&Math.abs(row[4]-close)>.005)return {date:row[0],stored:row[4],published:close};row[4]=close;return null;
}
async function atomic(file:string,value:unknown){const temp=file+'.tmp';await writeFile(temp,JSON.stringify(value));await rename(temp,file)}
async function saved<T>(file:string,fallback:T):Promise<T>{let text;try{text=await readFile(file,'utf8')}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return fallback;throw e}return JSON.parse(text)}
/** Runs after closes are saved. A missing India VIX report leaves the forecast on past volatility alone. */
export async function updateForecasts(root=process.cwd(),now=new Date(),fetcher:typeof fetch=fetch){
 const today=istToday(now),at=(n:string)=>join(root,'data',n);
 let vix=await saved<VixArchive>(at('india-vix.json'),{version:VIX_VERSION,source:'Yahoo Finance daily closes for India VIX (^INDIAVIX)',updated:'',closes:{}}),vixError='';
 try{const r=await fetcher(VIX_URL,{headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(`HTTP ${r.status}`);const next=mergeVix(vix,parseVixChart(await r.json()),today);if(next!==vix){vix=next;await atomic(at('india-vix.json'),vix)}}
 catch(e){vixError=(e as Error).message;console.warn(`India VIX not updated: ${vixError}`)}
 const history:HistoryArchive=JSON.parse(await readFile(at('macro-history.json'),'utf8'));
 const sessions=toSessions(history.rows.filter(r=>r[0]<today).map(r=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]})),vix.closes);
 const ledger=await saved<Ledger>(at('forecast-ledger.json'),emptyLedger()),next=recordForecasts(ledger,sessions,today);
 if(next!==ledger)await atomic(at('forecast-ledger.json'),next);
 const result={vixThrough:vix.updated,vixError,recorded:next.entries.length-ledger.entries.length,ledgerEntries:next.entries.length};console.log(JSON.stringify(result));return result;
}
export async function updateArchive(root=process.cwd(),now=new Date(),fetcher:typeof fetch=fetch){
 const today=istToday(now),through=shiftDate(today,-1),file=join(root,'data','macro-history.json');const history:HistoryArchive=JSON.parse(await readFile(file,'utf8'));
 if(history.version!==ENGINE_VERSION)throw Error('Archive engine version mismatch.');
 const priorLast=history.rows.filter(r=>r[4]!==null&&r[0]<today).at(-1)?.[0];if(!priorLast)throw Error('A starting price archive is required.');
 let signatures:SignatureArchive;
 try{signatures=JSON.parse(await readFile(join(root,'data','astro-signatures.json'),'utf8'))}catch{signatures={version:SIGNATURE_VERSION,engineVersion:ENGINE_VERSION,days:{}}}
 if(signatures.version!==SIGNATURE_VERSION||signatures.engineVersion!==ENGINE_VERSION)throw Error('Signature archive requires an explicit rebuild.');
 const byDate=new Map(history.rows.filter(r=>r[0]<today).map(r=>[r[0],r]));
 // Fill every calendar score date, including weekends; never fabricate a price.
 for(let d=shiftDate(history.rows.at(-1)![0],1);d<=through;d=shiftDate(d,1)){
  const sig=signatureForDate(d);byDate.set(d,[d,sig.scores[0],sig.scores[1],sig.scores[2],null]);signatures.days[d]=sig;
 }
 let built=0;
 for(const row of byDate.values())if(!signatures.days[row[0]]){signatures.days[row[0]]=signatureForDate(row[0]);if(++built%1000===0)console.log(`Signature history: ${built} dates`)}
 for(const row of byDate.values()){const scores=signatures.days[row[0]].scores;if(scores.some((v,i)=>v!==row[i+1]))throw Error(`Score/signature archive mismatch on ${row[0]}; no files replaced.`)}
 const dates:string[]=[];for(let d=shiftDate(priorLast,-14);d<=through;d=shiftDate(d,1))if(byDate.has(d))dates.push(d);
 const unavailable:string[]=[],conflicts:{date:string;stored:number;published:number}[]=[];let fetched=0,index=0;
 async function worker(){while(index<dates.length){const date=dates[index++];try{
  const response=await fetcher(reportUrl(date),{headers:{'User-Agent':'Fin-Lumen personal research archive','Accept':'text/csv'},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('No published report');const close=parseNiftyReport(await response.text(),date);const conflict=applyPublishedClose(byDate.get(date)!,close);if(conflict)conflicts.push(conflict);fetched++;
 }catch{unavailable.push(date)}}}
 await Promise.all(Array.from({length:4},worker));
 history.rows=[...byDate.values()].sort((a,b)=>a[0].localeCompare(b[0]));history.priceUpdated=history.rows.filter(r=>r[4]!==null).at(-1)![0];
 const status={lastAttempt:now.toISOString(),through,lastStoredClose:history.priceUpdated,source:'Published NSE daily index CSV reports; existing closes preserved',fetchedReports:fetched,unavailableReports:unavailable.sort(),conflicts:conflicts.sort((a,b)=>a.date.localeCompare(b.date)),notice:'Unavailable dates can be holidays, publication delays or retrieval failures. No price interpolation. Current IST date excluded.'};
 if(!fetched)throw Error('No NSE reports could be verified. Existing on-disk archives were not replaced.');
 await atomic(file,history);await atomic(join(root,'data','astro-signatures.json'),signatures);await atomic(join(root,'data','nifty-sync.json'),status);
 console.log(JSON.stringify({through,lastStoredClose:history.priceUpdated,fetchedReports:fetched,unavailableReports:unavailable.length,conflicts:conflicts.length,signatureDates:Object.keys(signatures.days).length}));return status;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){await updateArchive();await updateForecasts();}
