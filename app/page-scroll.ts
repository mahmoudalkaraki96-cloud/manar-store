"use client";
/* 1.10.18: one light page-scroll lock for every popup (cart, checkout, order, editors).
   The old lock pinned <body> with position:fixed; iPhone Safari then kept a wrong screen size,
   so the cart bar floated mid-screen and the admin header slid up. This lock only stops scrolling. */
let locks=0;
let saved:{html:string;body:string;overscroll:string}|null=null;

export function isPageScrollLocked(){
 return typeof document!=="undefined"&&document.documentElement.dataset.scrollLocked==="1";
}

export function lockPageScroll():()=>void{
 if(typeof document==="undefined")return()=>{};
 const root=document.documentElement,body=document.body;
 if(locks++===0){
  saved={html:root.style.overflow,body:body.style.overflow,overscroll:root.style.overscrollBehavior};
  root.style.overflow="hidden";
  body.style.overflow="hidden";
  root.style.overscrollBehavior="none";
  root.dataset.scrollLocked="1";
 }
 let released=false;
 return()=>{
  if(released)return;
  released=true;
  locks=Math.max(0,locks-1);
  if(locks>0||!saved)return;
  root.style.overflow=saved.html;
  body.style.overflow=saved.body;
  root.style.overscrollBehavior=saved.overscroll;
  delete root.dataset.scrollLocked;
  saved=null;
  syncViewportGap();
 };
}

/* If the browser still reports a visible screen taller than the layout screen
   (iPhone toolbar bug), move bars pinned to the bottom down and bars pinned to the top down
   by the gap. Ignored while zoomed or while the keyboard is open. */
export function syncViewportGap(){
 if(typeof window==="undefined")return;
 const root=document.documentElement,v=window.visualViewport;
 let bottom=0,top=0;
 if(v&&Math.abs(v.scale-1)<0.01&&v.height>=window.innerHeight*0.8){
  bottom=Math.round(v.offsetTop+v.height-window.innerHeight);
  top=Math.round(v.offsetTop);
  if(bottom<2||bottom>240)bottom=0;
  if(top<2||top>240)top=0;
 }
 root.style.setProperty("--vv-bottom-gap",bottom+"px");
 root.style.setProperty("--vv-top-gap",top+"px");
}

let watching=false;
export function watchViewportGap(){
 if(watching||typeof window==="undefined")return;
 watching=true;
 let frame=0;
 const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(syncViewportGap)};
 window.visualViewport?.addEventListener("resize",update);
 window.visualViewport?.addEventListener("scroll",update);
 window.addEventListener("resize",update);
 window.addEventListener("orientationchange",update);
 window.addEventListener("pageshow",update);
 window.addEventListener("scroll",update,{passive:true});
 update();
}
