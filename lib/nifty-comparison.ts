import type {HistoryRow} from './analogues.ts';
export function referenceCloses(rows:HistoryRow[],reference:string,cutoff:string,sessions:number){
 return rows.filter(r=>r.date>=reference&&r.date<cutoff&&r.close!==null&&r.close>0).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,sessions+1);
}
export function closingChange(rows:HistoryRow[],session:number){
 const anchor=rows[0]?.close,value=rows[session]?.close;
 return anchor&&value?100*(value/anchor-1):null;
}

/** Explain absence of observed prices without implying a missing future price is an error. */
export function referenceCoverage(rows:HistoryRow[],reference:string,cutoff:string,sessions:number){
 const observed=rows.filter(r=>r.date<cutoff&&r.close!==null&&r.close>0).sort((a,b)=>a.date.localeCompare(b.date));
 const latest=observed.at(-1)?.date||'';
 const actual=referenceCloses(rows,reference,cutoff,sessions);
 const suffix=latest?` Latest stored Nifty close: ${latest}.`:' No stored Nifty closes are available.';
 if(reference>=cutoff)return {actual,kind:'unobserved',missingLabel:'Not yet observed',message:`Reference ${reference} ${reference===cutoff?'is today':'is in the future'}. Actual daily values and the dotted line appear only after closes are stored. Today’s session is excluded from this research view.${suffix}`};
 if(!actual.length)return {actual,kind:'archive-gap',missingLabel:'Not in stored archive',message:`No stored Nifty closes are available on or after reference ${reference}.${suffix} This is a data-coverage gap; it does not mean Nifty was unchanged.`};
 return {actual,kind:actual.length===sessions+1?'complete':'partial',missingLabel:'No further stored close',message:`Actual reference ${reference}: ${actual.length} of ${sessions+1} closing observations available, anchored on ${actual[0].date}${actual[0].date!==reference?' (first available close after the reference date)':''}. ${actual.length< sessions+1?'Later rows remain blank until closing data is available. ':''}${suffix.trim()}`};
}
