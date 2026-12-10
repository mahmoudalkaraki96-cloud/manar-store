"use client";
import {useEffect,useState} from "react";
// 1.11.0: tells the store owner about the license from the platform: 7 days before the end, during the grace days, and when the store is closed.
type View={state:"open"|"warning"|"grace"|"closed";reason:null|"manual"|"expired";expiresOn:string|null;closesOn:string|null;daysLeft:number|null};
export function licenseMessage(view:View|null):{text:string;level:"warning"|"danger"}|null{
 if(!view)return null;
 if(view.state==="closed")return {level:"danger",text:"المتجر مغلق مؤقتاً للزبائن، ولوحة الإدارة للعرض فقط. بياناتك محفوظة كاملة. تواصل مع إدارة المنصة لإعادة فتحه."};
 if(view.state==="grace")return {level:"danger",text:"انتهى ترخيص المتجر في "+view.expiresOn+". سيُغلق المتجر يوم "+view.closesOn+" إذا لم يُجدَّد. تواصل مع إدارة المنصة."};
 if(view.state==="warning"){const days=view.daysLeft??0;return {level:"warning",text:(days===0?"ترخيص المتجر ينتهي اليوم":"ترخيص المتجر ينتهي خلال "+days+(days===1?" يوم":" أيام"))+" ("+view.expiresOn+"). تواصل مع إدارة المنصة للتجديد."}}
 return null;
}
export default function StoreLicenseBanner(){
 const [view,setView]=useState<View|null>(null);
 useEffect(()=>{
  let alive=true;
  const load=()=>fetch("/api/admin/store-license",{cache:"no-store",credentials:"same-origin"}).then(r=>r.ok?r.json():null).then(v=>{if(alive)setView(v)}).catch(()=>{});
  load();const timer=setInterval(()=>{if(!document.hidden)load()},300000);
  return()=>{alive=false;clearInterval(timer)};
 },[]);
 const message=licenseMessage(view);
 if(!message)return null;
 return <div className={"storeLicenseBanner "+message.level} role="status">{message.text}</div>;
}
