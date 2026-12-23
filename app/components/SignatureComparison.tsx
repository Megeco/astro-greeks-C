'use client';
import {useEffect,useState} from 'react';
import type { rankSignatureMatches } from '@/lib/astro-signature';
type Ranking = ReturnType<typeof rankSignatureMatches>['ranked'][number];
type Result = {
    ranked: Ranking[];
    unavailable: string[];
    method: string;
    notice: string;
    windowDays: number;
    detailsIncluded?: boolean;
};
const fit = (n: number) => (n * 100).toFixed(1);
export type SignatureResult = Result;
export default function SignatureComparison({ result, top, date }: {
    date: string;
    result: Result;
    top: Ranking[];
}) {
    const key=date+'|'+top.map(r=>r.date).join(',');
    const [detailState,setDetailState]=useState<{key:string;rows:Ranking[];error:string}>({key:'',rows:[],error:''});
    const [retry,setRetry]=useState(0);
    useEffect(()=>{
      if(result.detailsIncluded)return;
      const abort=new AbortController();setDetailState({key,rows:[],error:''});
      fetch('/api/signature-match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date,candidates:top.map(r=>r.date),details:true}),signal:abort.signal})
       .then(async response=>{if(!response.ok)throw Error(`Contact details unavailable (HTTP ${response.status}).`);return response.json();})
       .then(data=>{if(!abort.signal.aborted)setDetailState({key,rows:data.ranked,error:''});})
       .catch(e=>{if(!abort.signal.aborted)setDetailState({key,rows:[],error:e.message});});
      return()=>abort.abort();
    },[key,result.detailsIncluded,retry]);
    const details=result.detailsIncluded?top:detailState.key===key?top.flatMap(r=>{const detail=detailState.rows.find(d=>d.date===r.date);return detail?[detail]:[];}):[];
    return <section className="signature-comparison" aria-label="Astro signature research comparison">
  <h3>Astro signature + score path</h3>
  <p>Matched factors: active contact/event identity, planet-pair/aspect identity and interpretation role; event-strength-weighted overlap; orb closeness; applying / near-exact / separating sequence; and Mercury–Pluto retrograde motion, aligned over 75 calendar days.</p><p className="quiet">Method: contact-sequence-v1 · engine 37.9.14-consistency-3. Astro fit = contact overlap × average of orb, phase and motion fits. Combined ranking = equal mean of the score-path rank and astro rank. Sign placements, houses and natal charts are not matching inputs. No price returns enter the ranking.</p><details><summary>Fixed similarity parameters</summary><p>Weighted contact overlap uses the strongest contribution per contact. Orb fit falls linearly to zero at a 3.5° difference. Near-exact means orb ≤0.5°. Phase compares the same aligned day; retrograde motion compares Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto. There is no time stretching.</p></details>
  {result.notice && <p role="status">{result.notice}</p>}
  <p className="quiet">{result.ranked.length} complete paths compared · {result.unavailable.length} unavailable. These are the same selected matches used in the main list. Fits are similarity points out of 100, not market probabilities.</p>
  <div className="table-wrap"><table><thead><tr><th>Match</th><th>Astro fit /100</th><th>Contact overlap /100</th><th>Phase fit /100</th><th>Path rank</th><th>Astro rank</th><th>Joint rank</th></tr></thead><tbody>{top.map(r => <tr key={r.date}><td>{r.date}</td><td>{fit(r.fit)}</td><td>{fit(r.overlap)}</td><td>{fit(r.phaseFit)}</td><td>{r.pathRank}</td><td>{r.astroRank}</td><td>{r.jointRank}</td></tr>)}</tbody></table></div>
   {details.map(r => <details key={r.date}><summary>{r.date} · shared contacts and differences</summary><p>Orb fit {fit(r.orbFit)}/100 · motion fit {fit(r.motionFit)}/100 · score-path gap {r.pathGap.toFixed(2)} points</p>
    <p className="quiet">Existing pressure, expansion, volatility, reset and transition roles are retained. “Strongest day” is the first strongest sampled contact day in each 75-calendar-day window, not a predicted Nifty high or low.</p>
    {r.sharedContacts.length ? <ul>{r.sharedContacts.map(c => <li key={c.label}><strong>{c.label}</strong> · reference strongest day +{c.referencePeakDay}; historical day +{c.historicalPeakDay}</li>)}</ul> : <p>No aligned contact overlap.</p>}
    <p><strong>Reference only:</strong> {r.referenceOnly.join('; ') || 'None among the active contacts.'}</p><p><strong>Historical only:</strong> {r.historicalOnly.join('; ') || 'None among the active contacts.'}</p>
   </details>)}
   {!result.detailsIncluded&&!details.length&&<p role="status">{detailState.key===key&&detailState.error?<>{detailState.error} <button type="button" className="ghost small" onClick={()=>setRetry(n=>n+1)}>Retry contact details</button></>:"Loading contact explanations for these matches…"}</p>}
   <details><summary>Fixed research method</summary><p>{result.method}</p><p>Same planet pair, aspect and interpretation role define a contact. Duplicate contributions count once at their strongest strength. Daily phases use next-day Swiss orb movement. Dates remain aligned; no stretching or price outcomes enter the ranking. Initial scope: active contacts, phases and motion. Planetary-sign context remains visible in the transit panels. This combination has not been calibrated against market outcomes.</p></details>
 </section>;
}
