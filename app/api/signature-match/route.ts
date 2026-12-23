import {NextResponse} from 'next/server';
import {isDate} from '@/lib/snapshot';
import {rankSignatureMatches,compactSignatureRanking,SIGNATURE_VERSION} from '@/lib/astro-signature';
import {signatureWindow} from '@/lib/signature-generator';
import {loadSignatures} from '@/lib/archive-store';
export const runtime='nodejs';
export const maxDuration=30;
export async function POST(request:Request){
 let body;try{body=await request.json()}catch{return NextResponse.json({error:'Invalid comparison request.'},{status:400})}
 if(!isDate(body?.date)||body.date<'1996-01-01'||body.date>'2099-12-31'||!Array.isArray(body.candidates)||body.candidates.length>15000||body.candidates.some((d:unknown)=>typeof d!=='string'||!isDate(d)))return NextResponse.json({error:'Choose a valid reference and up to 15000 historical candidate dates.'},{status:400});
 if(body.details===true&&body.candidates.length>4)return NextResponse.json({error:'Request contact details for at most four dates.'},{status:400});
 try{
  const stored=await loadSignatures(),reference=signatureWindow(body.date);
  const full=rankSignatureMatches(reference,stored.data,body.candidates);
  const result=body.details===true?full:compactSignatureRanking(full);
  return NextResponse.json({...result,detailsIncluded:body.details===true,version:SIGNATURE_VERSION,windowDays:75,archiveSource:stored.source,notice:stored.notice,method:'Same score-qualified candidate pool. Contact overlap × mean(orb fit, phase fit, motion fit); joint ordering is the mean of path and astro ranks. Fixed research baseline, not outcome-calibrated probabilities. Daily near-exact band is 0.5 degrees. Engine interpretation roles are retained.'});
 }catch{return NextResponse.json({error:'Swiss signature comparison is unavailable. No approximate or substituted sky was used.'},{status:503})}
}
