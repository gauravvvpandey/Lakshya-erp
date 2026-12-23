'use client';
import {useEffect} from 'react';
export default function GlassEffects(){
 useEffect(()=>{
 if(!window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches)return;
 const root=document.documentElement;let tx=0,ty=0,x=0,y=0,raf=0,active=false,last=null;
 const clean=()=>{if(last){last.style.removeProperty('--sx');last.style.removeProperty('--sy');last=null}};
 function draw(){raf=0;x+=(tx-x)*.19;y+=(ty-y)*.19;root.style.setProperty('--pointer-x',x+'px');root.style.setProperty('--pointer-y',y+'px');
 const el=document.elementFromPoint(tx,ty)?.closest('section,article,aside button,.primary,aside');
 if(last&&last!==el)clean();
 if(el){const r=el.getBoundingClientRect();el.style.setProperty('--sx',(x-r.left)+'px');el.style.setProperty('--sy',(y-r.top)+'px')}last=el;
 if(active&&Math.abs(tx-x)+Math.abs(ty-y)>.5)raf=requestAnimationFrame(draw)}
 function move(e){tx=e.clientX;ty=e.clientY;if(!active){x=tx;y=ty;active=true;root.style.setProperty('--glow','1')}if(!raf)raf=requestAnimationFrame(draw)}
 function leave(){root.style.setProperty('--glow','0');active=false;clean();if(raf){cancelAnimationFrame(raf);raf=0}}
 window.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',leave);window.addEventListener('blur',leave);
 return()=>{window.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',leave);window.removeEventListener('blur',leave);leave()};
 },[]);
 return <div id="sky" aria-hidden="true"><svg viewBox="0 0 1400 960" preserveAspectRatio="none"><defs>
 <filter id="liquid" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB"><feImage href="/glass-refraction.png" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale=".065" xChannelSelector="R" yChannelSelector="G"/></filter>
 <linearGradient id="wave" x1="0" x2=".27" y2="1"><stop stopColor="#f9f1e5" stopOpacity=".64"/><stop offset=".32" stopColor="#e3bd88" stopOpacity=".32"/><stop offset="1" stopColor="#473324" stopOpacity=".05"/></linearGradient></defs>
 <path d="M-90 70 C380 1020 940 120 1500 280 L1500 1050H-90Z" fill="url(#wave)"/>
 <path d="M-50 550 C410 1000 1030 800 1470 -155 L1470 1000H-50Z" fill="url(#wave)"/>
 <path d="M-50 895 Q400 450 1040 865 T1550 700 V1050H-50Z" fill="url(#wave)"/>
 </svg></div>
}
