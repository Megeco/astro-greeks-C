import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {ENGINE_VERSION,SIGNATURE_VERSION,type SignatureArchive} from './astro-signature.ts';
import {VIX_VERSION,type VixArchive} from './india-vix.ts';
import {LEDGER_VERSION,type Ledger} from './forecast-ledger.ts';
export type HistoryArchive={version:string;scoreTime:string;priceSource:string;priceUpdated:string;columns:string[];rows:[string,number,number,number,number|null][]};
export type SyncStatus={lastAttempt?:string;through?:string;lastStoredClose?:string;unavailableReports?:string[];conflicts?:{date:string;stored:number;published:number}[];source?:string};
const base=process.env.RESEARCH_ARCHIVE_BASE_URL||'https://raw.githubusercontent.com/Megeco/Astro-Greeks/main/data';
function validHistory(x:any):x is HistoryArchive{return x?.version===ENGINE_VERSION&&Array.isArray(x.rows)&&x.rows.length<50000&&x.rows.every((r:any)=>Array.isArray(r)&&/^\d{4}-\d{2}-\d{2}$/.test(r[0])&&r.slice(1,4).length===3&&r.slice(1,4).every((v:any)=>Number.isFinite(v)&&v>=0&&v<=100)&&(r[4]===null||Number.isFinite(r[4])&&r[4]>0))}
function validSignatures(x:any):x is SignatureArchive{return x?.version===SIGNATURE_VERSION&&x.engineVersion===ENGINE_VERSION&&x.days&&typeof x.days==='object'&&Object.keys(x.days).length<50000}
async function stored(name:string,valid:(x:any)=>boolean){
 const bundled=JSON.parse(await readFile(join(process.cwd(),'data',name),'utf8'));if(!valid(bundled))throw Error('Bundled archive has an invalid schema.');
 if(process.env.RESEARCH_ARCHIVE_REMOTE==='0')return {data:bundled,source:'bundled',notice:''};
 try{
  const r=await fetch(`${base}/${name}`,{signal:AbortSignal.timeout(6000),next:{revalidate:300}});if(!r.ok)throw Error('Remote archive unavailable');
  const x=await r.json();if(!valid(x))throw Error('Remote archive schema mismatch');
  const last=(v:any)=>name==='macro-history.json'?v.rows.at(-1)?.[0]:name==='astro-signatures.json'?Object.keys(v.days).sort().at(-1):name==='india-vix.json'||name==='forecast-ledger.json'?v.updated:v.lastAttempt;
  return last(x)>=last(bundled)?{data:x,source:'automatic archive',notice:''}:{data:bundled,source:'bundled',notice:'Saved deployment archive is newer than the remote archive.'};
 }catch{return {data:bundled,source:'bundled',notice:'Automatic archive is temporarily unreachable; showing the saved deployment copy.'}}
}
export async function loadHistory(){const r=await stored('macro-history.json',validHistory);return {...r,data:r.data as HistoryArchive}}
export async function loadSignatures(){const r=await stored('astro-signatures.json',validSignatures);return {...r,data:r.data as SignatureArchive}}
export async function loadSync(){const r=await stored('nifty-sync.json',x=>x&&typeof x==='object');return r.data as SyncStatus}
export async function loadVix(){const r=await stored('india-vix.json',x=>x?.version===VIX_VERSION&&x.closes&&typeof x.closes==='object'&&Object.values(x.closes).every(v=>Number.isFinite(v)&&(v as number)>0));return {...r,data:r.data as VixArchive}}
export async function loadLedger(){const r=await stored('forecast-ledger.json',x=>x?.version===LEDGER_VERSION&&Array.isArray(x.entries));return {...r,data:r.data as Ledger}}
