import {HORIZON,RANGE_VERSION,forecastSessions,type Band,type Outcome,type Session} from './range-forecast.ts';
/** Forecasts written down by the daily job soon after each close. An entry is never changed afterwards. */
export type LedgerEntry={date:string;recordedOn:string;version:string;close:number;usesVix:boolean;main:Band;astro:Band;flat:Band};
export type Ledger={version:string;updated:string;entries:LedgerEntry[]};
export const LEDGER_VERSION='forecast-ledger-v1';
/** Long enough for a weekend plus a holiday, and far short of the ten sessions being forecast. */
export const MAX_DELAY_DAYS=5;
/** Give a late India VIX close this long to arrive before recording without it. */
export const WAIT_FOR_VIX_DAYS=4;
export const emptyLedger=():Ledger=>({version:LEDGER_VERSION,updated:'',entries:[]});
const days=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
export function recordForecasts(ledger:Ledger,sessions:Session[],today:string):Ledger{
 const known=new Set(ledger.entries.map(e=>e.date)),recent=sessions.find(s=>days(s.date,today)<=MAX_DELAY_DAYS);
 if(!recent)return ledger;
 const added=forecastSessions(sessions,recent.date).filter(f=>f.date<today&&!known.has(f.date)&&(sessions[f.index].vixDate===f.date||days(f.date,today)>=WAIT_FOR_VIX_DAYS)).map(f=>({date:f.date,recordedOn:today,version:RANGE_VERSION,close:sessions[f.index].close,usesVix:f.usesVix,main:f.main,astro:f.astro,flat:f.flat}));
 return added.length?{...ledger,updated:today,entries:[...ledger.entries,...added].sort((a,b)=>a.date.localeCompare(b.date))}:ledger;
}
export function ledgerOutcomes(ledger:Ledger,sessions:Session[]):{scored:Outcome[];waiting:number}{
 const at=new Map(sessions.map((s,i)=>[s.date,i])),scored:Outcome[]=[];let waiting=0;
 for(const e of ledger.entries){
  if(e.version!==RANGE_VERSION||days(e.date,e.recordedOn)>MAX_DELAY_DAYS)continue;
  const i=at.get(e.date);if(i===undefined||i+HORIZON>=sessions.length){waiting++;continue;}
  scored.push({date:e.date,move:100*(sessions[i+HORIZON].close/e.close-1),bands:{main:e.main,astro:e.astro,flat:e.flat}});
 }
 return {scored,waiting};
}
