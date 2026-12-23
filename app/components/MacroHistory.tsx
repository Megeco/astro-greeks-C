'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import ComparisonDialog from './ComparisonDialog';
import SignatureComparison, { type SignatureResult } from './SignatureComparison';
import { selectRankedMatches, type RankingMode } from '@/lib/match-selection';
import { referenceCoverage, closingChange } from '@/lib/nifty-comparison';
import ScorePathComparison from './ScorePathComparison';
import { usualOdds, toSessions } from '@/lib/range-forecast';
import { compareScorePaths, findAnalogueCandidates, type Analogue, type HistoryRow, type Scores } from '@/lib/analogues';
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const fmt = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const pct = (n: number) => `${n >= 0 ? '+' : ''}${fmt(n)}%`;
const colors = { P: '#b44b4b', E: '#148269', V: '#bd8c25', close: '#456fa7' };
type Context = Scores & {
    version: string;
    basis: string;
    positions: {
        planet: string;
        degree: number;
        sign: string;
        retrograde: boolean;
        speed: number;
    }[];
    events: {
        label: string;
        type: string;
        strength: number;
        phase: string;
        orb?: number;
        notes: string;
    }[];
};
function Transit({ context, title, error }: {
    context: Context | null;
    title: string;
    error: string;
}) { return <div className="transit-box"><h3>{title}</h3>{error ? <p role="alert">{error}</p> : context ? <><p><strong>{context.date}</strong> · P {context.P} / E {context.E} / V {context.V}</p><small>{context.basis}</small><details><summary>Planetary positions</summary><div className="table-wrap"><table><thead><tr><th>Body</th><th>Sidereal sign</th><th>Longitude</th><th>Motion</th></tr></thead><tbody>{context.positions.map(p => <tr key={p.planet}><td>{p.planet}</td><td>{p.sign}</td><td>{fmt(p.degree)}°</td><td>{p.speed < 0 ? 'Retrograde' : 'Direct'}</td></tr>)}</tbody></table></div></details><h4>Active macro transits</h4>{context.events.length ? <ul>{context.events.map((e, i) => <li key={i}><strong>{e.label}</strong> · {e.type} · strength {e.strength}{e.orb !== undefined ? ` · orb ${e.orb}°` : ''} · {e.phase}<details><summary>Interpretation</summary><p>{e.notes}</p></details></li>)}</ul> : <p>No active scored events on this date.</p>}</> : <p>Loading transits…</p>}</div>; }
function HistoryChart({ rows, relative = false, actual = [], referenceDate, coverageMessage, missingLabel = 'No stored close for this session' }: {
    rows: HistoryRow[];
    relative?: boolean;
    actual?: HistoryRow[];
    referenceDate?: string;
    coverageMessage?: string;
    missingLabel?: string;
}) {
    const [cursor, setCursor] = useState(0), [visible, setVisible] = useState({ P: true, E: true, V: true, close: true });
    const r = rows[Math.min(cursor, Math.max(0, rows.length - 1))];
    if (!r)
        return <p>No dates in this range.</p>;
    const w = 940, left = 55, right = 880, x = (i: number) => left + i / Math.max(1, rows.length - 1) * (right - left);
    const closes = rows.filter(r => r.close !== null).map(r => r.close!), lo = Math.min(...closes), hi = Math.max(...closes);
    const anchor = rows[0].close;
    const changes = closes.map(v => 100 * (v / anchor! - 1));
    const actualChanges = relative ? actual.slice(0, rows.length).map((_, i) => closingChange(actual, i)!) : [];
    const extent = Math.max(.1, ...changes.map(Math.abs), ...actualChanges.map(Math.abs));
    const actualPath = actualChanges.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${(297.5 - v / extent * 57.5).toFixed(2)}`).join(' ');
    const actualChange = closingChange(actual, Math.min(cursor, rows.length - 1));
    const historicalChange = closingChange(rows, Math.min(cursor, rows.length - 1));
    const path = (key: 'P' | 'E' | 'V' | 'close') => { let d = '', pen = false; rows.forEach((r, i) => { const v = r[key]; if (v === null) {
        pen = false;
        return;
    } const y = key === 'close' ? (relative ? 297.5 - 100 * (v / anchor! - 1) / extent * 57.5 : 355 - (v - lo) / Math.max(1, hi - lo) * 115) : 165 - v * 1.35; d += `${pen ? 'L' : 'M'}${x(i).toFixed(2)},${y.toFixed(2)} `; pen = true; }); return d; };
    return <><div className="history-legend">{(['P', 'E', 'V', 'close'] as const).map(k => <label key={k} style={{ color: colors[k] }}><input type="checkbox" checked={visible[k]} onChange={e => setVisible({ ...visible, [k]: e.target.checked })}/>{k === 'close' ? (relative ? 'Historical Nifty close' : 'Nifty close') : k === 'P' ? 'Pressure' : k === 'E' ? 'Expansion' : 'Volatility'}</label>)}{relative && actual.length > 0 && <span>⋯ Observed reference Nifty</span>}</div>{relative && <p className="quiet">Solid blue: historical Nifty. Dotted dark line: actual Nifty after reference {referenceDate}, each rebased to its own first available close. Aligned by available closing session, not calendar day. {actual.length ? `Actual anchor: ${actual[0].date}. The dotted line stops at the last available close.` : 'No actual reference closes in the stored archive.'}</p>}<p aria-live="polite"><strong>{r.date}</strong> · P {r.P} · E {r.E} · V {r.V} · Nifty {r.close === null ? 'No published close' : fmt(r.close)}{relative && r.close !== null ? ` · From anchor ${pct(100 * (r.close / anchor! - 1))}` : ''}</p>{relative && coverageMessage && <p role="status" className="reference-coverage">{coverageMessage}</p>}{relative && actual.length > 0 && <p aria-live="polite">Reference actual: {actualChange === null ? missingLabel : `${actual[Math.min(cursor, rows.length - 1)].date} · ${pct(actualChange)}`} · Deviation: {actualChange === null || historicalChange === null ? '—' : `${fmt(actualChange - historicalChange)} percentage points (actual − historical)`}</p>}<svg className="history-svg" viewBox={`0 0 ${w} 400`} role="img" aria-label="Aligned daily macro scores and Nifty closing levels" onPointerMove={e => { const rect = e.currentTarget.getBoundingClientRect(); setCursor(Math.round(Math.max(0, Math.min(1, ((e.clientX - rect.left) / rect.width * w - left) / (right - left))) * (rows.length - 1))); }}>
 {[0, 25, 50, 75, 100].map(v => <g key={v}><line x1={left} x2={right} y1={165 - v * 1.35} y2={165 - v * 1.35} stroke="#e3e8e2"/><text x="8" y={170 - v * 1.35}>{v}</text></g>)}<text x={left} y="20">Macro scores · 0–100</text><text x={left} y="220">{relative ? 'Nifty % from anchor close · own scale' : 'Nifty daily close · own scale'}</text>{closes.length > 0 && <><text x="5" y="245">{relative ? `+${fmt(extent)}%` : Math.round(hi)}</text><text x="5" y="357">{relative ? `−${fmt(extent)}%` : Math.round(lo)}</text></>}{relative && <line x1={left} x2={right} y1="297.5" y2="297.5" stroke="#a9b8ad" strokeDasharray="4 4"/>}{(['P', 'E', 'V', 'close'] as const).filter(k => visible[k]).map(k => <path key={k} d={path(k)} fill="none" stroke={colors[k]} strokeWidth="1.8"/>)}{relative && visible.close && actualChanges.length > 0 && <path data-series="actual-reference" d={actualPath} fill="none" stroke="#343c48" strokeWidth="2.4" strokeDasharray="1 5" strokeLinecap="round"/>}{relative && visible.close && actualChanges.length === 1 && <circle cx={x(0)} cy="297.5" r="3" fill="#343c48"/>}<line x1={x(Math.min(cursor, rows.length - 1))} x2={x(Math.min(cursor, rows.length - 1))} y1="28" y2="360" stroke="#71817b" strokeDasharray="4 4"/><text x={left} y="390">{rows[0].date}</text><text x={right} y="390" textAnchor="end">{rows.at(-1)!.date}</text></svg><label className="desk-field"><span>Shared date cursor · drag or use arrow keys</span><input type="range" min="0" max={rows.length - 1} value={Math.min(cursor, rows.length - 1)} onChange={e => setCursor(Number(e.target.value))}/></label></>;
}
export default function MacroHistory({ referenceStart, referencePath }: {
    referenceStart: string;
    referencePath: Scores[];
}) {
    const [comparisonDates, setComparisonDates] = useState<string[]>([]);
    const [comparisonOpen, setComparisonOpen] = useState(false);
    useEffect(() => {
        setComparisonDates([]);
        setComparisonOpen(false);
    }, [referenceStart]);
    function toggleComparison(matchDate: string) {
        setComparisonDates(current => current.includes(matchDate)
            ? current.filter(value => value !== matchDate)
            : current.length < 4 ? [...current, matchDate] : current);
    }
    const [rows, setRows] = useState<HistoryRow[]>([]), [error, setError] = useState(''), [meta, setMeta] = useState<any>(null), [from, setFrom] = useState('2025-10-22'), [to, setTo] = useState('2026-10-21');
    const [date, setDate] = useState(today), [context, setContext] = useState<Context | null>(null), [contextError, setContextError] = useState(''), [past, setPast] = useState<Context | null>(null), [pastError, setPastError] = useState(''), [selected, setSelected] = useState(''), [tolerance, setTolerance] = useState(100), [horizon, setHorizon] = useState(10), [searchFrom, setSearchFrom] = useState('1996-01-01'), [searchTo, setSearchTo] = useState('2026-10-21'), [count, setCount] = useState(20);
    const request = useRef(0), pastRequest = useRef(0);
    useEffect(() => { let alive = true; fetch('/api/macro-history').then(async (r) => { if (!r.ok)
        throw Error('Could not load historical archive.'); return r.json(); }).then(j => { if (!alive)
        return; setMeta(j); setRows(j.rows.map((r: any[]) => ({ date: r[0], P: r[1], E: r[2], V: r[3], close: r[4] }))); setTo(j.priceUpdated); setSearchTo(j.priceUpdated); const d = new Date(j.priceUpdated + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - 1); setFrom(d.toISOString().slice(0, 10)); }).catch(e => { if (alive)
        setError(e.message); }); return () => { alive = false; }; }, []);
    useEffect(() => { const id = ++request.current; setContext(null); setContextError(''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        setContextError('Choose a valid reference date.');
        return;
    } fetch('/api/transits?date=' + date).then(async (r) => { const j = await r.json(); if (!r.ok)
        throw Error(j.error); return j; }).then(j => { if (id === request.current)
        setContext(j); }).catch(e => { if (id === request.current)
        setContextError(e.message); }); return () => { request.current++; }; }, [date]);
    useEffect(() => { if (referenceStart)
        setDate(referenceStart); }, [referenceStart]);
    const [targetPath, setTargetPath] = useState<Scores[]>([]), [pathError, setPathError] = useState('');
    useEffect(() => { let alive = true; setPathError(''); setTargetPath([]); if (referencePath.length === 75 && referencePath[0].date === date) {
        setTargetPath(referencePath);
        return;
    } if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
        return; fetch(`/api/macro?date=${date}&days=75`).then(async (r) => { const j = await r.json(); if (!r.ok)
        throw Error(j.error); if (j.rows?.length !== 75)
        throw Error('Incomplete 75-day reference path.'); return j.rows; }).then(p => { if (alive)
        setTargetPath(p); }).catch(e => { if (alive)
        setPathError(e.message); }); return () => { alive = false; }; }, [date, referencePath]);
    const cutoff = today(), chartRows = useMemo(() => rows.filter(r => r.date >= from && r.date <= to && r.date < cutoff), [rows, from, to, cutoff]);
    const candidates = useMemo(() => context ? findAnalogueCandidates(rows, context, tolerance, horizon, searchFrom, searchTo, cutoff) : [], [rows, context, tolerance, horizon, searchFrom, searchTo, cutoff]);
    const [mode, setMode] = useState<RankingMode>('joint'), [signatureState, setSignatureState] = useState<{
        key: string;
        result: SignatureResult | null;
        error: string;
    }>({ key: '', result: null, error: '' });
    const [rankingRetry,setRankingRetry]=useState(0);
    const candidateKey = date + '|' + candidates.map(m => m.row.date).join(',');
    useEffect(() => {
        if (!context || !candidates.length)
            return;
        const abort = new AbortController();
        setSignatureState({ key: candidateKey, result: null, error: '' });
        fetch('/api/signature-match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, candidates: candidates.map(m => m.row.date) }), signal: abort.signal })
            .then(async (r) => { const text=await r.text();let j;try{j=JSON.parse(text);}catch{throw Error(`Comparison service returned HTTP ${r.status} without a valid result. Please retry.`);}if(!r.ok)throw Error(j.error||`Comparison failed (HTTP ${r.status}).`);return j; })
            .then(result => { if (!abort.signal.aborted)
            setSignatureState({ key: candidateKey, result, error: '' }); })
            .catch(e => { if (!abort.signal.aborted)
            setSignatureState({ key: candidateKey, result: null, error: e instanceof TypeError?'The comparison request could not complete. Please retry; no score-only fallback has been substituted.':e.message }); });
        return () => abort.abort();
    }, [candidateKey,rankingRetry]);
    const signatureResult = signatureState.key === candidateKey ? signatureState.result : null;
    const rankingError = signatureState.key === candidateKey ? signatureState.error : '';
    const matches = useMemo(() => selectRankedMatches(candidates, signatureResult?.ranked || [], mode, horizon), [candidates, signatureResult, mode, horizon]);
    const pathComparisons = useMemo(() => compareScorePaths(rows, targetPath, matches), [rows, targetPath, matches]);
    const rankedPaths = matches.slice(0, 3).map(m => ({ date: m.row.date, distance: signatureResult?.ranked.find(r => r.date === m.row.date)?.pathGap ?? null }));
    const firstRankedDate = rankedPaths[0]?.date || '';
    const coverage = useMemo(() => referenceCoverage(rows, date, cutoff, horizon), [rows, date, cutoff, horizon]);
    const actualRows = coverage.actual;
    const found = { matches, candidates: candidates.length };
    function inspectPath(pathDate: string) {
        setSelected(pathDate);
        requestAnimationFrame(() => document.getElementById(`match-${pathDate}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        const index = found.matches.findIndex(match => match.row.date === pathDate);
        setCount(current => Math.max(current, Math.ceil((index + 1) / 20) * 20));
    }
    useEffect(() => {
        if (!firstRankedDate)
            return;
        setSelected(firstRankedDate);
        const index = found.matches.findIndex(match => match.row.date === firstRankedDate);
        setCount(Math.max(20, Math.ceil((index + 1) / 20) * 20));
    }, [firstRankedDate, matches]);
    const chosen = matches.find(m => m.row.date === selected) || matches[0];
    const chosenDate = chosen?.row.date || '';
    const chosenPath = pathComparisons.find(p => p.date === chosenDate);
    useEffect(() => { const id = ++pastRequest.current; setPast(null); setPastError(''); if (!chosenDate)
        return; fetch('/api/transits?date=' + chosenDate).then(async (r) => { const j = await r.json(); if (!r.ok)
        throw Error(j.error); return j; }).then(j => { if (id === pastRequest.current)
        setPast(j); }).catch(e => { if (id === pastRequest.current)
        setPastError(e.message); }); return () => { pastRequest.current++; }; }, [chosenDate]);
    useEffect(() => {
        setComparisonDates([]);
        setComparisonOpen(false);
    }, [date, tolerance, horizon, searchFrom, searchTo, mode]);
    const comparisonMatches = comparisonDates
        .map(matchDate => matches.find(match => match.row.date === matchDate))
        .filter((match): match is NonNullable<typeof match> => Boolean(match));
    const closest = matches.slice(0, 3), closestRose = closest.filter(m => m.returns[horizon] > 0).length;
    const usual = useMemo(() => usualOdds(toSessions(rows.filter(r => r.date < date && r.date < cutoff), {}), horizon), [rows, date, cutoff, horizon]);
    const outcomes = matches.map(m => m.returns[horizon]).sort((a, b) => a - b), mean = outcomes.reduce((a, b) => a + b, 0) / outcomes.length, median = outcomes.length ? (outcomes[Math.floor((outcomes.length - 1) / 2)] + outcomes[Math.floor(outcomes.length / 2)]) / 2 : 0;
    function download() { const text = ['Date,RankingMode,PathRank,AstroRank,JointRank,AstroFit,Pressure,Expansion,Volatility,RMSDistance,Return5Pct,Return10Pct,Return20Pct,WorstClosingChangePct', ...matches.map(m => [m.row.date, mode, ...(['pathRank', 'astroRank', 'jointRank', 'fit'] as const).map(k => signatureResult?.ranked.find(r => r.date === m.row.date)?.[k]), m.row.P, m.row.E, m.row.V, m.distance, m.returns[5] ?? '', m.returns[10] ?? '', m.returns[20] ?? '', m.worst].join(','))].join('\n'); const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = `macro-analogues-${date}-${horizon}s.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    function dailyValues(match:Analogue){return <details open>
      <summary>What Nifty actually did after {match.row.date} · daily values</summary>
      <p className="quiet">Historical Nifty closes for the next {horizon} available closing sessions. The historical move is measured from {match.row.date}’s close. These are observed prices, not model projections.{actualRows.length>0?' Reference-period observations are shown alongside; difference means reference return minus historical return, in percentage points.':''}</p>
      <div className="episode-values"><table><thead><tr>
       <th>Historical session / date</th><th>Historical P / E / V</th><th>Historical Nifty close</th><th>Historical move</th>
       {actualRows.length>0&&<><th>Reference date / Nifty</th><th>Reference move</th><th>Difference · pp</th></>}
      </tr></thead><tbody>{match.pathRows.map((r,i)=><tr key={r.date}>
       <td data-label="Historical session / date">+{i}<br/>{r.date}</td><td data-label="Historical P / E / V">{r.P} / {r.E} / {r.V}</td><td data-label="Historical Nifty close">{fmt(r.close!)}</td><td data-label="Historical move">{pct(match.path[i])}</td>
       {actualRows.length>0&&<><td data-label="Reference date / Nifty">{actualRows[i]?`${actualRows[i].date} / ${fmt(actualRows[i].close!)}`:coverage.missingLabel}</td><td data-label="Reference move">{closingChange(actualRows,i)===null?'—':pct(closingChange(actualRows,i)!)}</td><td data-label="Difference · pp">{closingChange(actualRows,i)===null?'—':fmt(closingChange(actualRows,i)!-match.path[i])}</td></>}
      </tr>)}</tbody></table></div>
    </details>;}
    const episodePanel = chosen && <div className="episode-path" id={`episode-${chosen.row.date}`}>
 <h3>Reference {date} · historical {chosen.row.date}</h3><p className="quiet">Nifty moved {pct(chosen.returns[horizon])} in the {horizon} sessions after this date. Usual odds of a rise: {fmt(Math.round(usual.share))}%.</p>{chosenPath?.distance !== null && chosenPath?.path.length === 75 && targetPath.length === 75 && <><h3>Reference vs historical 75-day score path</h3><ScorePathComparison key={targetPath[0].date} current={targetPath} past={chosenPath.path}/></>}<h3>Historical path after {chosen.row.date} · scores + Nifty</h3><p className="quiet">The P/E/V readings are from each historical session in this episode, not today's scores. Both charts share dates and a cursor. Move the cursor or slider to see that session's scores, Nifty close and change from the anchor.</p><HistoryChart key={`${chosen.row.date}-${horizon}`} rows={chosen.pathRows} relative actual={actualRows} referenceDate={date} coverageMessage={coverage.message} missingLabel={coverage.missingLabel}/>{dailyValues(chosen)}</div>;
    return <section className="desk-card macro-history"><details open><summary><strong>Macro + Nifty · history & similar readings</strong></summary><p className="quiet">Compare the score path with actual Nifty closes, then inspect past readings similar to your selected date. Historical associations are exploratory; matching scores do not imply matching planetary configurations or future outcomes.</p>{error && <p role="alert">{error}</p>}{!meta && !error && <p>Loading historical scores and Nifty closes…</p>}{meta && <><div className="desk-row"><label className="desk-field"><span>Chart start</span><input type="date" min="1996-01-01" max={meta.priceUpdated} value={from} onChange={e => setFrom(e.target.value)}/></label><label className="desk-field"><span>Chart end</span><input type="date" min={from} max={meta.priceUpdated} value={to} onChange={e => setTo(e.target.value)}/></label><button className="ghost" onClick={() => { setFrom('1996-01-01'); setTo(meta.priceUpdated); }}>All history</button></div>{from > to ? <p role="alert">Start must precede end.</p> : <HistoryChart rows={chartRows}/>}<p className="quiet">Nifty: {meta.priceSource}. Latest stored close: {meta.priceUpdated}. Weekends and missing closes remain gaps; today's session is excluded. Daily archive updates automatically; unavailable reports remain gaps. {meta.archiveNotice && <strong>{meta.archiveNotice} </strong>}{meta.sync?.lastAttempt && <>Last archive check: {new Date(meta.sync.lastAttempt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. </>}{meta.sync?.conflicts?.length > 0 && <strong>{meta.sync.conflicts.length} published closes differ from saved history; saved values have been preserved for review. </strong>}Research engine: {meta.version}, {meta.scoreTime}; the 75-day notebook and this research panel use this same bundled engine.</p>
 <hr /><h2>Find similar score paths + astrology</h2><div className="desk-row"><label className="desk-field"><span>Reference date · IST</span><input type="date" min="1996-01-01" max="2099-12-31" value={date} onChange={e => setDate(e.target.value)}/></label><button className="ghost" onClick={() => setDate(today())}>Today</button><label className="desk-field"><span>Score tolerance · RMS points</span><select value={tolerance} onChange={e => setTolerance(Number(e.target.value))}>{[100, 0, 2, 3, 5, 8, 10].map(n => <option key={n} value={n}>{n === 100 ? 'All score levels' : n === 0 ? 'Exact anchor scores' : n}</option>)}</select></label><label className="desk-field"><span>Outcome horizon · sessions</span><select value={horizon} onChange={e => setHorizon(Number(e.target.value))}>{[5, 10, 20].map(n => <option key={n}>{n}</option>)}</select></label></div><div className="desk-row"><label className="desk-field"><span>Search from</span><input type="date" min="1996-01-01" value={searchFrom} max={searchTo} onChange={e => setSearchFrom(e.target.value)}/></label><label className="desk-field"><span>Search through</span><input type="date" min={searchFrom} max={meta.priceUpdated} value={searchTo} onChange={e => setSearchTo(e.target.value)}/></label><button className="ghost" disabled={!matches.length} onClick={download}>Export all matches</button></div>
 <label className="desk-field"><span>Main ranking · applies to the dates below</span><select value={mode} onChange={e => setMode(e.target.value as RankingMode)}><option value="joint">Combined · score path + astrology</option><option value="astro">Astro signature only</option><option value="path">Score path only · same pool</option></select></label>
 <p className="quiet"><strong>Astrology factors:</strong> active contacts/events, planet pairs and aspects, the engine’s interpretation roles and contact strengths, orb closeness, applying / near-exact / separating sequence, and Mercury–Pluto retrograde motion across 75 aligned calendar days. Sign placements, houses and natal charts do not enter this similarity score. <strong>Method: contact-sequence-v1.</strong></p>
 <p className="quiet">Combined ranking equally weights the 75-day score-path rank and astrology-signature rank. All eligible historical dates are considered by default; the anchor score tolerance is an optional filter. Episode spacing of at least {horizon + 1} closing sessions is applied after ranking. Each historical 75-calendar-day window must end before the reference date. Nifty outcomes never select matches. Spacing follows the outcome horizon; score windows can overlap.</p>
 {rankingError&&<button type="button" className="ghost" onClick={()=>setRankingRetry(n=>n+1)}>Retry combined comparison</button>}{context && candidates.length > 0 && !signatureResult && <p role={rankingError ? 'alert' : 'status'}>{rankingError ? `Combined comparison unavailable: ${rankingError}` : 'Computing score-path and astrology rankings…'}</p>}
        {context && <p><strong>Reference {context.date}: P {context.P} · E {context.E} · V {context.V}</strong></p>}{context && (!matches.length ? <p>No ranked episodes available. {candidates.length ? 'Await the comparison above, or review its error.' : 'Widen the tolerance or search dates.'}</p> : <><div className="analog-summary"><span>Closest {closest.length} matches: Nifty rose after <strong>{closestRose} of {closest.length}</strong></span><span>Usual odds: Nifty rose after <strong>{fmt(Math.round(usual.share))}%</strong> of all {usual.n.toLocaleString('en-IN')} earlier days</span></div><p className="quiet">Both are over {horizon} sessions. In a replay of about 5,100 days since 2006, the three closest combined matches got the 10-session direction right 51% of the time. Always saying “up” got 58.5%. Treat the matches as an experiment, not a signal.</p><details><summary>All {matches.length} separate episodes, from {found.candidates} qualifying dates</summary><p className="quiet">Rose {matches.filter(m => m.returns[horizon] > 0).length}/{matches.length}. Mean {pct(mean)}, median {pct(median)}, range {pct(outcomes[0])} to {pct(outcomes.at(-1)!)}. This covers nearly all of history rather than the close matches, so it sits near the usual odds on any date.</p></details><p className="quiet">Historical frequencies, not forecast probabilities. {matches.length < 30 ? 'Small sample: fewer than 30 episodes.' : ''} Returns use anchor-day close; scores at 17:30 IST are after the market close. These are comparisons, not executable option entries or estimates of option profit.</p><div className="path-match-status" role="status">{pathError ? <p>Path comparison unavailable: {pathError}</p> : targetPath.length !== 75 ? <p>Computing the reference 75-day P/E/V path…</p> : rankedPaths.length ? <><strong>Top {rankedPaths.length} · {mode === 'joint' ? 'combined score-path + astrology matches' : mode === 'astro' ? 'astro signature matches' : 'score-path matches'}</strong>
 <div className="ranked-path-buttons" aria-label="Main ranked matches">
 {rankedPaths.map((path, index) => <button type="button" key={path.date} className={`ranked-path rank-${index + 1}`} aria-pressed={path.date === chosenDate} onClick={() => inspectPath(path.date)}>
 <strong>#{index + 1} · {path.date}</strong><span>Path gap {fmt(path.distance!)} · Astro fit {fmt(100 * (signatureResult?.ranked.find(r => r.date === path.date)?.fit ?? 0))}/100</span>
 </button>)}</div>
 <p>{pathComparisons.filter(p => p.distance !== null).length} ranked separate historical episodes. Main list follows the selected ranking.</p></> : <p>No complete historical 75-day path among these matches. Broaden the search dates or tolerance.</p>}<small>Path comparison uses calendar days 0–74, not just the anchor score. Historical paths must be complete and end before the reference date. Nifty returns do not influence the ranking; a similarity match is not a Nifty forecast. Episode spacing still follows the selected return horizon, so 75-day score paths can overlap.</small></div>{signatureResult && <SignatureComparison date={date} result={signatureResult} top={rankedPaths.flatMap(p => { const r = signatureResult.ranked.find(r => r.date === p.date); return r ? [r] : []; })}/>}<div className="match-comparison-toolbar">
 <span>Select up to four dates to compare their details and charts together.</span>
 <button type="button" className="ghost" disabled={comparisonMatches.length < 2} onClick={() => setComparisonOpen(true)}>Compare selected ({comparisonMatches.length}/4)</button>
 {comparisonDates.length > 0 && <button type="button" className="ghost small" onClick={() => setComparisonDates([])}>Clear selection</button>}
 </div><div className="analogue-table-wrap"><table className="analogue-table"><thead><tr><th>Inspect</th><th>Date</th><th>P / E / V</th><th>Score gap</th><th>+5 sess.</th><th>+10 sess.</th><th>+20 sess.</th><th>Worst close</th></tr></thead><tbody>{matches.slice(0, count).map(m => {
                    const rank = rankedPaths.findIndex(path => path.date === m.row.date) + 1;
                    return <Fragment key={m.row.date}><tr id={`match-${m.row.date}`} onClick={() => inspectPath(m.row.date)} className={['analogue-result', m.row.date === chosenDate ? 'analogue-selected' : '', rank ? `ranked-path rank-${rank}` : ''].join(' ')}><td data-label="Inspect">
 <label className="match-select" onClick={event => event.stopPropagation()}>
  <input type="checkbox" checked={comparisonDates.includes(m.row.date)} disabled={comparisonDates.length >= 4 && !comparisonDates.includes(m.row.date)} aria-label={`Select ${m.row.date} for comparison`} onChange={() => toggleComparison(m.row.date)}/>
  Select
 </label>
 <button type="button" className="ghost small" onClick={event => { event.stopPropagation(); inspectPath(m.row.date); }} aria-expanded={m.row.date === chosenDate} aria-controls={m.row.date === chosenDate ? `episode-${m.row.date}` : undefined}>Compare</button>
 </td><td data-label="Date">{m.row.date}{rank > 0 && <strong className="path-rank-badge">Rank {rank}</strong>}<small>Path gap {pathComparisons.find(p => p.date === m.row.date)?.distance == null ? "—" : fmt(pathComparisons.find(p => p.date === m.row.date)!.distance!)}</small></td><td data-label="P / E / V">{m.row.P} / {m.row.E} / {m.row.V}</td><td data-label="Score gap">{fmt(m.distance)}</td>{[5, 10, 20].map(h => <td key={h} data-label={`+${h} sessions`}>{m.returns[h] === undefined ? 'Unavailable' : pct(m.returns[h])}</td>)}<td data-label="Worst close">{pct(m.worst)}</td></tr>
 {m.row.date === chosenDate && <tr className="analogue-details"><td colSpan={8}>{episodePanel}</td></tr>}
 </Fragment>;
                })}</tbody></table></div>{count < matches.length && <button className="ghost" onClick={() => setCount(c => c + 20)}>Show 20 more ({matches.length - count} remaining)</button>}</>)}
 <ComparisonDialog open={comparisonOpen} onClose={() => setComparisonOpen(false)} referenceDate={date}>
 {comparisonMatches.map(match => {
                const scorePath = pathComparisons.find(path => path.date === match.row.date);
                const rank = rankedPaths.findIndex(path => path.date === match.row.date) + 1;
                return <section key={match.row.date} className={`match-comparison-card ${rank ? `ranked-path rank-${rank}` : ''}`}>
   <h3>{match.row.date}{rank > 0 && <span className="path-rank-badge">Rank {rank}</span>}</h3>
   <dl className="match-comparison-facts">
    <div><dt>P / E / V</dt><dd>{match.row.P} / {match.row.E} / {match.row.V}</dd></div>
    <div><dt>Score gap</dt><dd>{fmt(match.distance)}</dd></div>
    <div><dt>75-day path gap</dt><dd>{scorePath?.distance == null ? 'Unavailable' : fmt(scorePath.distance)}</dd></div>
    {[5, 10, 20].map(sessions => <div key={sessions}><dt>+{sessions} sessions</dt><dd>{match.returns[sessions] === undefined ? 'Unavailable' : pct(match.returns[sessions])}</dd></div>)}
    <div><dt>Worst close</dt><dd>{pct(match.worst)}</dd></div>
   </dl>
   {comparisonOpen && <>
    {scorePath?.path.length === 75 && targetPath.length === 75
                            ? <><h4>Reference vs historical 75-day score path</h4><ScorePathComparison current={targetPath} past={scorePath.path}/></>
                            : <p className="quiet">{pathError || 'A complete 75-day score comparison is unavailable for this date.'}</p>}
    <h4>Historical scores and Nifty</h4>
    <HistoryChart rows={match.pathRows} relative actual={actualRows} referenceDate={date} coverageMessage={coverage.message} missingLabel={coverage.missingLabel}/>{dailyValues(match)}
   </>}
  </section>;
            })}
 </ComparisonDialog>
 <div className="transit-grid"><Transit context={context} error={contextError} title="Reference date · present / selected transits"/>{chosenDate ? <Transit context={past} error={pastError} title="Selected historical match · past transits"/> : <div className="transit-box"><h3>Past transits</h3><p>Select an eligible match to compare planetary configurations.</p></div>}</div></>}</details></section>;
}
