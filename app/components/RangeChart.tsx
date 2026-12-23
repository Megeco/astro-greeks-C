'use client';
import {useEffect,useRef,useState} from 'react';
const level=(n:number)=>Math.round(n).toLocaleString('en-IN');
const day=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
export default function RangeChart({recent,q,horizon}:{recent:[string,number][];q:number[];horizon:number}){
 const [cursor,setCursor]=useState<number|null>(null),[w,setW]=useState(780),box=useRef<HTMLElement>(null);
 useEffect(()=>{if(!box.current)return;const o=new ResizeObserver(e=>setW(Math.max(260,Math.round(e[0].contentRect.width))));o.observe(box.current);return()=>o.disconnect();},[]);
 const h=w<500?240:300,l=58,r=w-54,t=18,b=h-34,last=recent.length-1,close=recent[last][1],ends=q.map(v=>close*(1+v/100));
 const all=[...recent.map(p=>p[1]),...ends],step=[100,200,250,500,1000,2000,5000,10000].find(s=>(Math.max(...all)-Math.min(...all))/s<=5)||20000;
 const lo=Math.floor(Math.min(...all)/step)*step,hi=Math.ceil(Math.max(...all)/step)*step;
 const x=(i:number)=>l+i/(last+horizon)*(r-l),y=(v:number)=>b-(v-lo)/(hi-lo)*(b-t);
 const cone=(a:number,z:number)=>{const steps=Array.from({length:horizon+1},(_,i)=>i),at=(k:number,i:number)=>`${x(last+i).toFixed(1)},${y(close*(1+q[k]/100*Math.sqrt(i/horizon))).toFixed(1)}`;return `M${steps.map(i=>at(z,i)).join('L')}L${steps.reverse().map(i=>at(a,i)).join('L')}Z`;};
 const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step),c=cursor===null?null:recent[cursor];
 return <figure className="range-chart" ref={box}><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Nifty closes since ${recent[0][0]}, then the expected range ${horizon} sessions ahead: ${level(ends[0])} to ${level(ends[3])}`} onPointerLeave={()=>setCursor(null)} onPointerMove={e=>{const rect=e.currentTarget.getBoundingClientRect(),i=Math.round(((e.clientX-rect.left)/rect.width*w-l)/(r-l)*(last+horizon));setCursor(i>=0&&i<=last?i:null);}}>
  {ticks.map(v=><g key={v}><line x1={l} x2={r} y1={y(v)} y2={y(v)} stroke="#e8e9ea"/><text x={l-10} y={y(v)+4} textAnchor="end">{level(v)}</text></g>)}
  <path d={cone(0,3)} fill="#d3e0f1"/><path d={cone(1,2)} fill="#a5c0e2"/>
  <path d={recent.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('')} fill="none" stroke="#2f5f9e" strokeWidth="2" strokeLinejoin="round"/>
  <circle cx={x(last)} cy={y(close)} r="4.5" fill="#2f5f9e" stroke="#fff" strokeWidth="2"/>
  <text className="strong" x={r+8} y={y(ends[3])+4}>{level(ends[3])}</text><text className="strong" x={r+8} y={y(ends[0])+4}>{level(ends[0])}</text>
  <text x={l} y={h-10}>{day(recent[0][0])}</text><text x={x(last)-6} y={h-10} textAnchor="end">{day(recent[last][0])}</text><text x={w<500?w-2:r} y={h-10} textAnchor="end">+{horizon}{w<500?'':' sessions'}</text>
  {c&&<g><line x1={x(cursor!)} x2={x(cursor!)} y1={t} y2={b} stroke="#71777d"/><circle cx={x(cursor!)} cy={y(c[1])} r="4.5" fill="#2f5f9e" stroke="#fff" strokeWidth="2"/><text className="strong" x={x(cursor!)+(cursor!>last/2?-8:8)} y={t+10} textAnchor={cursor!>last/2?'end':'start'}>{day(c[0])}: {level(c[1])}</text></g>}
 </svg><figcaption><span><i style={{background:'#d3e0f1'}}/>8 in 10 range</span><span><i style={{background:'#a5c0e2'}}/>5 in 10 range</span><span>Only the end of the cone is tested. The path to it is a guide.</span></figcaption></figure>;
}
