export const VIX_VERSION='india-vix-v1';
export type VixArchive={version:string;source:string;updated:string;closes:Record<string,number>};
export const VIX_URL='https://query1.finance.yahoo.com/v8/finance/chart/%5EINDIAVIX?interval=1d&range=3mo';
export function parseVixChart(json:any):Record<string,number>{
 const r=json?.chart?.result?.[0],closes=r?.indicators?.quote?.[0]?.close;
 if(r?.meta?.symbol!=='^INDIAVIX'||!Array.isArray(r.timestamp)||!Array.isArray(closes))throw Error('Not an India VIX report');
 const out:Record<string,number>={};
 r.timestamp.forEach((t:number,i:number)=>{const v=closes[i];if(Number.isFinite(v)&&v>0&&v<200)out[new Date((t+19800)*1000).toISOString().slice(0,10)]=Math.round(v*1e4)/1e4;});
 return out;
}
/** Adds completed days only. Saved values are kept. */
export function mergeVix(archive:VixArchive,fresh:Record<string,number>,today:string):VixArchive{
 const add=Object.entries(fresh).filter(([d])=>d<today&&!(d in archive.closes));if(!add.length)return archive;
 const closes=Object.fromEntries([...Object.entries(archive.closes),...add].sort((a,b)=>a[0].localeCompare(b[0])));
 return {...archive,updated:Object.keys(closes).at(-1)!,closes};
}
