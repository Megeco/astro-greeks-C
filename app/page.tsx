'use client';
import {useEffect,useState} from 'react';
import SiteNav from './components/SiteNav';
import RangeChart from './components/RangeChart';
import type {Band,DayForecast,scorecard} from '@/lib/range-forecast';
type Card=ReturnType<typeof scorecard>;
type Data={horizon:number;today:string;anchor:{date:string;close:number;vix:number|null;vixDate:string;scores:number[]};forecast:DayForecast;recent:[string,number][];usual:{up:number;n:number;share:number};past:Card;live:Card&{waiting:number;startedOn:string};notice:string};
const level=(n:number)=>Math.round(n).toLocaleString('en-IN');
const one=(n:number)=>n.toLocaleString('en-IN',{minimumFractionDigits:1,maximumFractionDigits:1});
const two=(n:number)=>n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=(n:number)=>`${n<0?'−':'+'}${one(Math.abs(n))}%`;
const day=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const names={main:'Range forecast',astro:'Same forecast plus astrology',flat:'Same range every day'} as const;
function weekdaysAfter(date:string,n:number){const d=new Date(date+'T00:00:00Z');while(n>0){d.setUTCDate(d.getUTCDate()+1);if(d.getUTCDay()%6)n--;}return d.toISOString().slice(0,10);}
function Scores({card}:{card:Card}){return <div className="table-wrap score-table"><table><thead><tr><th>Forecast</th><th>Inside 8 in 10 range</th><th>Range score</th><th>Average width</th><th>Size miss</th></tr></thead><tbody>{(['main','astro','flat'] as const).map(k=>{const s=card[k];return s&&<tr key={k}><td>{k==='main'?<b>{names[k]}</b>:names[k]}</td><td>{one(s.inside80)}%</td><td>{two(s.score)}</td><td>{one(s.width)}%</td><td>{two(s.sizeError)}%</td></tr>;})}</tbody></table></div>;}
export default function RangePage(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 async function load(){setBusy(true);setError('');try{const r=await fetch('/api/forecast'),j=await r.json().catch(()=>null);if(!r.ok||!j)throw Error(j?.error||'The forecast service did not answer. Please retry.');setData(j);}catch(e){setError(e instanceof TypeError?'The forecast could not be loaded. Check the connection and retry.':(e as Error).message);}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 const a=data?.anchor,f=data?.forecast,at=(b:Band,i:number)=>level(a!.close*(1+b.q[i]/100));
 const age=data?Math.round((Date.parse(data.today)-Date.parse(data.anchor.date))/86400000):0;
 return <div className="desk notebook"><header className="desk-header"><a className="desk-logo" href="/">fin-lumen <span>NIFTY RANGE</span></a><SiteNav active="range"/></header>
 <main className="desk-main"><div className="desk-title"><div><h1>Where Nifty may be in 10 sessions</h1><p>A range for the size of the move, not a call on its direction.</p></div><small>v0.8.0</small></div>
 {error&&<section className="desk-card"><p role="alert">{error}</p><button className="ghost" disabled={busy} onClick={()=>void load()}>Retry</button></section>}
 {!data&&!error&&<section className="desk-card"><p role="status">Calculating the range…</p></section>}
 {data&&a&&f&&<>
 {age>5&&<p className="range-stale" role="status"><strong>This range is out of date.</strong> The latest stored close is {day(a.date)}, {age} days ago. Run the daily archive job in GitHub Actions to bring it up to date.</p>}
 <section className="desk-card"><h2>Expected range from {day(a.date)}</h2>
  <p className="range-headline">{at(f.main,0)} to {at(f.main,3)}</p>
  <p>8 times in 10, Nifty should close inside this range 10 sessions later, around {day(weekdaysAfter(a.date,data.horizon))}. That date moves later if there are market holidays.</p>
  <RangeChart recent={data.recent} q={f.main.q} horizon={data.horizon}/>
  <div className="table-wrap"><table><thead><tr><th>Chance of landing inside</th><th>From</th><th>To</th><th>Move from {level(a.close)}</th></tr></thead><tbody>
   <tr><td>8 in 10</td><td>{at(f.main,0)}</td><td>{at(f.main,3)}</td><td>{signed(f.main.q[0])} to {signed(f.main.q[3])}</td></tr>
   <tr><td>5 in 10</td><td>{at(f.main,1)}</td><td>{at(f.main,2)}</td><td>{signed(f.main.q[1])} to {signed(f.main.q[2])}</td></tr></tbody></table></div>
  <dl className="range-facts"><div><dt>Typical move, either way</dt><dd>{one(f.main.typical)}%<small>about {level(a.close*f.main.typical/100)} points</small></dd></div><div><dt>Usual odds of a rise</dt><dd>{Math.round(data.usual.share)}%<small>over any 10 sessions since 1996</small></dd></div><div><dt>India VIX</dt><dd>{a.vix===null?'Missing':two(a.vix)}<small>{f.usesVix?`close on ${day(a.vixDate)}`:'this range uses past volatility alone'}</small></dd></div></dl>
  <p className="quiet">Built from Nifty’s volatility over the last 5, 20 and 60 sessions and India VIX. Its weights are refitted each month on past days only. Astrology is not used in this range. {data.notice}</p>
 </section>
 <section className="desk-card"><h2>Does astrology improve it?</h2>
  <p>The second forecast is the same model with your Pressure, Expansion and Volatility scores added. Both are scored on the same days.</p>
  <h3>New forecasts</h3>
  {data.live.days>0?<><p>{data.live.days} scored since {day(data.live.startedOn)}, and {data.live.waiting} still waiting for their 10 sessions to finish.</p><Scores card={data.live}/></>:<p>{data.live.waiting>0?`${data.live.waiting} recorded since ${day(data.live.startedOn)}. None has reached 10 sessions yet.`:'None recorded yet. The daily job writes down both forecasts each morning, before the outcome is known, and never changes them.'}</p>}
  <p><strong>{data.live.test.passes?'Astrology has passed the test on new data.':`Astrology stays out for now: ${data.live.test.blocks} of ${data.live.test.needed} separate 10-session blocks scored.`}</strong> It joins the main range only if, after {data.live.test.needed} blocks (about a year), its range score is better by more than twice the margin luck would explain.</p>
  <h3>Replay of past days</h3>
  <p>{data.past.days.toLocaleString('en-IN')} days, {day(data.past.from)} to {day(data.past.through)}, each forecast using only what was known that day.</p>
  <Scores card={data.past}/>
  <p>{data.past.test.lead>0?'Adding astrology made the range score slightly better':'Adding astrology made the range score slightly worse'}, {Math.abs(data.past.test.lead)>2*data.past.test.se?'by more than luck would explain.':'by an amount luck could explain.'}</p>
  <details><summary>How to read the scores</summary><ul><li><strong>Inside 8 in 10 range:</strong> closest to 80% is best. Far above means the range is too wide, and far below means it is too narrow.</li><li><strong>Average width:</strong> narrower is more useful, as long as the first column stays near 80%.</li><li><strong>Size miss:</strong> the gap between the typical move forecast and the actual move, whichever way it went. Lower is better.</li><li><strong>Range score:</strong> the width, plus a penalty of 10 times the distance whenever Nifty lands outside. Lower is better.</li></ul></details>
 </section>
 <p className="quiet">Based on Nifty closes. It does not measure option profit, and Nifty can leave the range before the tenth session.</p>
 </>}
 <footer className="notebook-footer"><a href="https://www.nseindia.com/option-chain" target="_blank" rel="noopener noreferrer">Check options separately on NSE ↗</a><span><a href="/options">Earlier options workspace</a> · <a href="/research">Research archive</a></span></footer>
 </main></div>;
}
