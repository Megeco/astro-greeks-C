import {NextResponse} from 'next/server';
import {loadHistory,loadSync} from '@/lib/archive-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 const cutoff=new Date(Date.now()+19800000).toISOString().slice(0,10);
 const [stored,sync]=await Promise.all([loadHistory(),loadSync()]);
 const rows=stored.data.rows.filter(r=>r[0]<cutoff);const priceUpdated=rows.filter(r=>r[4]!==null).at(-1)?.[0]||'';
 return NextResponse.json({...stored.data,rows,priceUpdated,historyApiVersion:'daily-archive-v1',archiveSource:stored.source,archiveNotice:stored.notice,sync},{headers:{'Cache-Control':'public, max-age=300'}});
}
