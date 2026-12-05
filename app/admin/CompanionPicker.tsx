"use client";
import {useMemo,useState} from "react";
import {companionGroup,matches,type Product} from "../catalog-types";
import AdminThumb from "./AdminThumb";

// 1.10.5: "يُطلب معه عادةً" on the product screen. The owner searches by name or item number, adds as many
// items as they like, drags (or uses the arrows) to set the order, and removes with ✕. With "both ways"
// on, each added item also lists this product, and removing it here removes the link there too.
export default function CompanionPicker({products,productId,value,onChange,bothWays,onBothWays}:{products:Product[];productId:number;value:number[];onChange:(ids:number[])=>void;bothWays:boolean;onBothWays:(on:boolean)=>void}){
 const [query,setQuery]=useState(""),[dragged,setDragged]=useState<number|null>(null);
 const byId=useMemo(()=>new Map(products.map(item=>[item.id,item])),[products]);
 const chosen=value.map(id=>byId.get(id)).filter((item):item is Product=>Boolean(item));
 const results=useMemo(()=>{
  const q=query.trim();if(!q)return [];
  const taken=new Set(value);
  return products.filter(item=>item.id!==productId&&!taken.has(item.id)&&matches(item,q)).slice(0,8);
 },[products,query,value,productId]);
 const add=(id:number)=>{onChange([...value,id]);setQuery("")};
 const remove=(id:number)=>onChange(value.filter(item=>item!==id));
 const move=(from:number,to:number)=>{if(to<0||to>=chosen.length||from===to)return;const ids=chosen.map(item=>item.id);const [item]=ids.splice(from,1);ids.splice(to,0,item);onChange(ids)};
 // 1.10.10: the shop shows the whole linked group, so tell the owner how big it is with the current (unsaved) list.
 const groupSize=useMemo(()=>companionGroup(productId,[...products.filter(item=>item.id!==productId),{id:productId,companions:value}]).length,[products,productId,value]);
 const note=(item:Product)=>!item.active?"مخفي — ما رح يظهر بالمتجر":!item.inStock?"خلصان — ما رح يظهر لحد ما يرجع":item.customFields?.length?"فيه حقول تخصيص — ما بنضاف من الشريط":"";
 return <section className="editorCard companionPicker">
  <div className="editorCardHead"><h3>يمكن شراؤه معاً</h3><small>{chosen.length?`${chosen.length} صنف`:"اختياري"}</small></div>
  <p className="companionHint">أصناف بتظهر للزبون داخل صفحة هذا الصنف تحت زر الواتساب، وبقدر يضيفها للسلة مع الصنف بضغطة.</p>
  <div className="companionSearch">
   <input value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();if(results[0])add(results[0].id)}}} placeholder="ابحث باسم الصنف أو رقمه…" aria-label="ابحث عن صنف لإضافته"/>
   {results.length>0&&<div className="companionResults" role="listbox">{results.map(item=><button type="button" role="option" aria-selected={false} key={item.id} onClick={()=>add(item.id)}><AdminThumb src={item.image||item.images?.[0]} width={96}/><span><b>{item.name}</b><small>#{item.itemNumber} · {item.price} ₪{note(item)?" · "+note(item):""}</small></span><i>＋</i></button>)}</div>}
   {query.trim()&&results.length===0&&<div className="companionResults empty">ما في أصناف بهالاسم أو الرقم</div>}
  </div>
  {groupSize>chosen.length&&<p className="companionGroupNote">هالصنف ضمن مجموعة فيها {groupSize+1} صنف، وكل صنف منهم بيعرض باقي المجموعة بالمتجر. لتطليع صنف من المجموعة شيله من الصنف اللي رابطه.</p>}
  {chosen.length>0&&<ol className="companionList">{chosen.map((item,index)=><li key={item.id} draggable onDragStart={()=>setDragged(index)} onDragEnd={()=>setDragged(null)} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(dragged!=null)move(dragged,index);setDragged(null)}} className={dragged===index?"dragging":""}>
   <span className="companionHandle" aria-hidden>⋮⋮</span>
   <AdminThumb src={item.image||item.images?.[0]} width={96}/>
   <span className="companionInfo"><b>{item.name}</b><small>#{item.itemNumber} · {item.price} ₪</small>{note(item)&&<em>⚠ {note(item)}</em>}</span>
   <span className="companionMove"><button type="button" aria-label="لفوق" disabled={index===0} onClick={()=>move(index,index-1)}>▲</button><button type="button" aria-label="لتحت" disabled={index===chosen.length-1} onClick={()=>move(index,index+1)}>▼</button></span>
   <button type="button" className="companionRemove" aria-label={`شيل ${item.name}`} onClick={()=>remove(item.id)}>✕</button>
  </li>)}</ol>}
  <label className="companionBoth"><input type="checkbox" checked={bothWays} onChange={event=>onBothWays(event.target.checked)}/> اربطهم بالاتجاهين <small>(كل صنف بضيفه هون، بصير هذا الصنف يظهر عنده كمان)</small></label>
 </section>;
}
