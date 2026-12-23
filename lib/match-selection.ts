import {spaceAnalogueMatches,type Analogue} from './analogues.ts';
import type {rankSignatureMatches} from './astro-signature.ts';
export type Ranking=ReturnType<typeof rankSignatureMatches>['ranked'][number];
export type RankingMode='joint'|'astro'|'path';
export function selectRankedMatches(candidates:Analogue[],ranked:Ranking[],mode:RankingMode,horizon:number){
 const byDate=new Map(candidates.map(c=>[c.row.date,c]));
 const key=mode==='joint'?'jointRank':mode==='astro'?'astroRank':'pathRank';
 const ordered=[...ranked].sort((a,b)=>a[key]-b[key]).flatMap(r=>{const c=byDate.get(r.date);return c?[c]:[]});
 return spaceAnalogueMatches(ordered,horizon);
}
