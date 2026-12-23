import {NextResponse} from 'next/server';
import {loadHistory,loadVix,loadLedger} from '@/lib/archive-store';
import {ledgerOutcomes} from '@/lib/forecast-ledger';
import {RANGE_VERSION,HORIZON,backtest,forecastSessions,scorecard,toSessions,usualOdds} from '@/lib/range-forecast';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
let memo:{key:string;past:ReturnType<typeof scorecard>}|null=null; // the replay changes only when a new close is stored
export async function GET(){
 try{
  const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
  const [history,vix,ledger]=await Promise.all([loadHistory(),loadVix(),loadLedger()]);
  const sessions=toSessions(history.data.rows.filter(r=>r[0]<today).map(r=>({date:r[0],P:r[1],E:r[2],V:r[3],close:r[4]})),vix.data.closes);
  const anchor=sessions.at(-1);if(!anchor)throw Error('No stored closes');
  const forecast=forecastSessions(sessions,anchor.date).at(-1);if(!forecast)throw Error('No forecast');
  const key=[anchor.date,anchor.close,vix.data.updated,sessions.length].join('|');
  if(memo?.key!==key)memo={key,past:scorecard(backtest(sessions))};
  const {scored,waiting}=ledgerOutcomes(ledger.data,sessions);
  return NextResponse.json({version:RANGE_VERSION,horizon:HORIZON,today,anchor:{date:anchor.date,close:anchor.close,vix:anchor.vix,vixDate:anchor.vixDate,scores:anchor.scores},forecast,
   recent:sessions.slice(-60).map(s=>[s.date,s.close]),usual:usualOdds(sessions),past:memo.past,live:{...scorecard(scored),waiting,startedOn:ledger.data.entries[0]?.date||''},
   notice:history.notice},{headers:{'Cache-Control':'public, max-age=300'}});
 }catch{return NextResponse.json({error:'The forecast could not be calculated from the stored closes. Please retry.'},{status:503})}
}
