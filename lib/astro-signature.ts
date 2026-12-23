export const SIGNATURE_VERSION='contact-sequence-v1';
export const ENGINE_VERSION='37.9.14-consistency-3';
export type Phase='applying'|'near-exact'|'separating'|'active';
export type Contact=[string,number,number|null,Phase];
export type SignatureDay={date:string;scores:number[];motion:number;contacts:Contact[]};
export type SignatureArchive={version:string;engineVersion:string;days:Record<string,SignatureDay>};
type Position={degree:number;speedLongitude?:number;retrograde?:boolean};
type EventInput={label:string;type:string;strength:number;phase?:string;orb?:number;planets?:string[];aspect?:string;daysRemaining?:number};
export type SignatureInputs={date:string;scores:number[];positions:Record<string,Position>;nextPositions:Record<string,Position>;events:EventInput[]};
const MOTION=['mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto'];
const ANGLES:Record<string,number>={conjunction:0,sextile:60,square:90,trine:120,opposition:180};
export function shiftDate(date:string,n:number){return new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
function orbAt(a:number,b:number,angle:number){let d=Math.abs(a-b)%360;d=Math.min(d,360-d);return Math.abs(d-angle)}
function phaseOf(value:string|undefined,days:number|undefined):Phase{
 const s=(value||'').toLowerCase();if(s.includes('peak')||s.includes('exact'))return 'near-exact';if(s.includes('apply')||s.includes('upcoming'))return 'applying';if(s.includes('separat')||s.includes('past'))return 'separating';
 if(Number.isFinite(days)&&days!==0)return Math.abs(days!)<=.5?'near-exact':days!>0?'applying':'separating';return 'active';
}
export function buildSignature(input:SignatureInputs):SignatureDay{
 const contacts=new Map<string,Contact>();
 for(const e of input.events){
  if(!Number.isFinite(e.strength)||e.strength<=0)continue;
  const parsed=e.label.toLowerCase().match(/(sun|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|rahu|ketu)[–-](sun|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|rahu|ketu)\s+(conjunction|sextile|square|trine|opposition)/);
  const pair=(e.planets?.length===2?e.planets:parsed?[parsed[1],parsed[2]]:[]).map(x=>x.toLowerCase()).sort();
  const aspect=(e.aspect||parsed?.[3]||'').toLowerCase();let phase=phaseOf(e.phase,e.daysRemaining),orb:number|null=Number.isFinite(e.orb)?e.orb!:null;
  const p=pair.map(x=>input.positions[x]),next=pair.map(x=>input.nextPositions[x]);
  if(pair.length===2&&aspect in ANGLES&&p.every(Boolean)&&next.every(Boolean)){
   orb=orbAt(p[0].degree,p[1].degree,ANGLES[aspect]);const later=orbAt(next[0].degree,next[1].degree,ANGLES[aspect]);
   phase=orb<=.5?'near-exact':Math.abs(later-orb)<1e-6?'active':later<orb?'applying':'separating';
  }
  const key=pair.length===2&&aspect in ANGLES?`aspect:${pair.join('+')}:${aspect}:${e.type}`:`event:${e.label.toLowerCase().replace(/\s+/g,' ').trim()}:${e.type}`;
  const c:Contact=[key,e.strength,orb===null?null:Math.round(orb*1000)/1000,phase];const old=contacts.get(key);if(!old||old[1]<c[1])contacts.set(key,c);
 }
 let motion=0;MOTION.forEach((p,i)=>{if(input.positions[p]?.retrograde)motion|=1<<i});
 return {date:input.date,scores:input.scores,motion,contacts:[...contacts.values()].sort((a,b)=>a[0].localeCompare(b[0]))};
}
export function contactLabel(key:string){const [kind,pair,aspect,role]=key.split(':');return kind==='aspect'?`${pair.split('+').map(p=>p[0].toUpperCase()+p.slice(1)).join('–')} ${aspect} · ${role}`:key.slice(6).replace(/:([^:]+)$/,' · $1')}
export function compareSignatures(reference:SignatureDay[],past:SignatureDay[]){
 if(reference.length!==past.length||!reference.length)throw Error('Signature windows must be aligned and complete.');
 let shared=0,union=0,geometry=0,phase=0,motion=0;const totals=new Map<string,{key:string;shared:number;referencePeakDay:number;historicalPeakDay:number;refPeak:number;pastPeak:number}>();
 reference.forEach((a,i)=>{
  const b=past[i],aa=new Map(a.contacts.map(c=>[c[0],c])),bb=new Map(b.contacts.map(c=>[c[0],c]));
  for(const key of new Set([...aa.keys(),...bb.keys()])){
   const x=aa.get(key),y=bb.get(key),sx=x?.[1]||0,sy=y?.[1]||0,w=Math.min(sx,sy);shared+=w;union+=Math.max(sx,sy);
   if(x&&y){geometry+=w*(x[2]===null||y[2]===null?1:Math.max(0,1-Math.abs(x[2]-y[2])/3.5));phase+=w*(x[3]===y[3]?1:0);}
   const t=totals.get(key)||{key,shared:0,referencePeakDay:0,historicalPeakDay:0,refPeak:0,pastPeak:0};t.shared+=w;if(sx>t.refPeak){t.refPeak=sx;t.referencePeakDay=i}if(sy>t.pastPeak){t.pastPeak=sy;t.historicalPeakDay=i}totals.set(key,t);
  }
  let same=0;for(let bit=0;bit<MOTION.length;bit++)if(((a.motion>>bit)&1)===((b.motion>>bit)&1))same++;motion+=same/MOTION.length;
 });
 const overlap=union?shared/union:0,orbFit=shared?geometry/shared:0,phaseFit=shared?phase/shared:0,motionFit=motion/reference.length;
 return {fit:overlap*(orbFit+phaseFit+motionFit)/3,overlap,orbFit,phaseFit,motionFit,
 sharedContacts:[...totals.values()].filter(x=>x.shared>0).sort((a,b)=>b.shared-a.shared||a.key.localeCompare(b.key)).slice(0,6).map(x=>({label:contactLabel(x.key),referencePeakDay:x.referencePeakDay,historicalPeakDay:x.historicalPeakDay})),
 referenceOnly:[...totals.values()].filter(x=>x.refPeak>0&&!x.pastPeak).sort((a,b)=>b.refPeak-a.refPeak).slice(0,4).map(x=>contactLabel(x.key)),
 historicalOnly:[...totals.values()].filter(x=>x.pastPeak>0&&!x.refPeak).sort((a,b)=>b.pastPeak-a.pastPeak).slice(0,4).map(x=>contactLabel(x.key))};
}
export function rankSignatureMatches(reference:SignatureDay[],archive:SignatureArchive,dates:string[]){
 if(archive.version!==SIGNATURE_VERSION||archive.engineVersion!==ENGINE_VERSION)throw Error('Signature archive version mismatch.');
 if(reference.length!==75)throw Error('A complete 75-calendar-day reference is required.');
 const ranked=[];const unavailable:string[]=[];
 for(const date of [...new Set(dates)]){
  const past=Array.from({length:75},(_,i)=>archive.days[shiftDate(date,i)]);
  if(past.some((r,i)=>!r||r.date!==shiftDate(date,i))||shiftDate(date,74)>=reference[0].date){unavailable.push(date);continue;}
  let sum=0;reference.forEach((r,i)=>r.scores.forEach((v,k)=>{sum+=(v-past[i].scores[k])**2}));
  ranked.push({date,pathGap:Math.sqrt(sum/225),...compareSignatures(reference,past),pathRank:0,astroRank:0,jointRank:0,jointRankMean:0});
 }
 [...ranked].sort((a,b)=>a.pathGap-b.pathGap||a.date.localeCompare(b.date)).forEach((r,i)=>r.pathRank=i+1);
 [...ranked].sort((a,b)=>b.fit-a.fit||a.date.localeCompare(b.date)).forEach((r,i)=>r.astroRank=i+1);
 ranked.forEach(r=>r.jointRankMean=(r.pathRank+r.astroRank)/2);
 ranked.sort((a,b)=>a.jointRankMean-b.jointRankMean||a.date.localeCompare(b.date)).forEach((r,i)=>r.jointRank=i+1);
 return {ranked,unavailable};
}

/** Keep full precision and every global rank; contact explanations are loaded separately. */
export function compactSignatureRanking(result:ReturnType<typeof rankSignatureMatches>){
 return {...result,ranked:result.ranked.map(({sharedContacts,referenceOnly,historicalOnly,...r})=>({...r,sharedContacts:[],referenceOnly:[],historicalOnly:[]}))};
}
