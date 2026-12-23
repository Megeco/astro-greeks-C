export default function SiteNav({active}:{active:'range'|'astrology'}){
 return <nav><a href="/" className={active==='range'?'active':''} aria-current={active==='range'?'page':undefined}>10-day range</a><a href="/astrology" className={active==='astrology'?'active':''} aria-current={active==='astrology'?'page':undefined}>Astrology experiment</a></nav>;
}
