"use client";
import {useEffect,useRef,useState,type RefObject} from "react";

export const PRODUCT_BATCH=48;

/** 1.10.12: long product lists draw 48 cards first and add 48 more as the visitor nears the end.
 * Search, filters and sorting still work on the whole list; changing them starts again from the top batch. */
export function useProductBatches<T>(list:T[],resetKey:string,size=PRODUCT_BATCH){
 const [count,setCount]=useState(size);
 const sentinel=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{setCount(size)},[resetKey,size]);
 useEffect(()=>{
  const node=sentinel.current;
  if(!node||count>=list.length||typeof IntersectionObserver!=="function")return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))setCount(current=>current+size)},{rootMargin:"900px 0px"});
  observer.observe(node);
  return ()=>observer.disconnect();
 },[count,list.length,size]);
 return {visible:list.slice(0,count),remaining:Math.max(0,list.length-count),showMore:()=>setCount(current=>current+size),sentinel};
}

/** The spot that loads the next batch when it scrolls near; the button is there for slow devices and keyboards. */
export function MoreProducts({remaining,showMore,sentinel,label}:{remaining:number;showMore:()=>void;sentinel:RefObject<HTMLDivElement|null>;label:string}){
 if(remaining<=0)return null;
 return <div ref={sentinel} className="moreProducts"><button type="button" className="secondaryAction" onClick={showMore}>{label}</button></div>;
}
