"use client";
/* 1.14.0: turns the «ساعدني أختار» assistant on, and shows what it did in the last 30 days. */
import {useEffect,useState} from "react";

type Usage={visitors:number;adds:number;buyers:number;questions:number;failures:number;today:number;dailyCap:number;costUsd:number};
export default function AssistantSettings({enabled,onChange}:{enabled:boolean;onChange:(enabled:boolean)=>void}){
 const [usage,setUsage]=useState<Usage|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let alive=true;fetch("/api/admin/assistant-usage",{cache:"no-store"}).then(r=>r.ok?r.json() as Promise<Usage>:Promise.reject(new Error("usage"))).then(data=>{if(alive)setUsage(data)}).catch(()=>{if(alive)setFailed(true)});return()=>{alive=false}},[]);
 const rows:Array<[string,string|number]>=usage?[["زوار فتحوا المساعد",usage.visitors],["إضافات للسلة من المساعد",usage.adds],["زوار فتحوه وبعدها اشتروا",usage.buyers],["أسئلة مكتوبة",usage.questions],["أسئلة ما زبط فيها الذكاء",usage.failures],["أسئلة اليوم",`${usage.today} من ${usage.dailyCap}`],["تكلفة الذكاء التقريبية",`$${usage.costUsd}`]]:[];
 return <><div className="editorSectionHead"><h3>مساعد الاختيار</h3><p>كبسة «ساعدني أختار» بالمتجر: 3 أسئلة، وبعدها اقتراحات من أصنافك المتوفرة.</p></div>
  <div className="editorToggleGrid"><label className="editorToggle"><span>إظهار المساعد للزباين</span><input type="checkbox" checked={enabled} onChange={e=>onChange(e.target.checked)}/></label></div>
  <p className="editorHelp">خانة الكتابة بتظهر بس بعد إضافة مفتاح Claude باسم ANTHROPIC_API_KEY على Worker واجهة المتجر في Cloudflare. بدون المفتاح بيشتغل المساعد بالأزرار.</p>
  <h4>آخر 30 يوم</h4>{failed?<p role="alert">تعذر تحميل أرقام المساعد</p>:!usage?<p role="status">جاري التحميل…</p>:<ul className="assistantUsage">{rows.map(([label,value])=><li key={label}>{label}: <b dir="auto">{value}</b></li>)}</ul>}</>;
}
