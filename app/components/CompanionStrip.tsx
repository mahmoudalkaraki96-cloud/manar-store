"use client";
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type MouseEvent as ReactMouseEvent} from "react";
import Link from "next/link";
import {catalogText,companionGroup,variantText,optionTitle,stockLimit,productAvailable,type Product,type Variant} from "../catalog-types";
import {useStoreLanguage} from "../store-language";
import {productThumbnail} from "../image-utils";
import {addCartItem} from "../cart-storage";

/** Items the strip can offer: the item's whole linked group (1.10.10), on sale now and addable in one tap (no customer text fields to fill). */
export function offeredCompanions(product:Product,catalog:Product[]):Product[]{
 const byId=new Map(catalog.map(item=>[item.id,item]));
 return companionGroup(product.id,catalog.some(item=>item.id===product.id)?catalog:[product,...catalog]).map(id=>byId.get(id)).filter((item):item is Product=>Boolean(item&&item.id!==product.id&&item.active!==false&&productAvailable(item)&&!item.customFields?.length));
}

const availableVariants=(item:Product)=>(item.variants||[]).filter(variant=>stockLimit(item,variant)>0);

/** 1.10.11: one item can be picked in several options at once; ticking an option again removes it. */
export const optionKey=(value?:Variant)=>value?String(value.id??value.sku??value.name):"base";
export function toggleOption(lines:Array<Variant|undefined>,variant?:Variant):Array<Variant|undefined>{
 return lines.some(line=>optionKey(line)===optionKey(variant))?lines.filter(line=>optionKey(line)!==optionKey(variant)):[...lines,variant];
}

/** Which physical sides still have hidden cards. RTL rows scroll from 0 down to -max in current browsers. */
export function scrollEdges(scrollLeft:number,scrollWidth:number,clientWidth:number,rtl:boolean){
 const max=Math.max(0,scrollWidth-clientWidth);
 if(max<2)return {left:false,right:false};
 return rtl?{left:scrollLeft>-max+1,right:scrollLeft<-1}:{left:scrollLeft>1,right:scrollLeft<max-1};
}

// 1.10.5: «يمكن شراؤه معاً» (renamed in 1.10.9) inside the buy box. The current product comes first, then the owner's items;
// the visitor ticks what they want and adds them all (with this product) in one go.
// 1.10.9: picture and name open the item's page; the ✓ circle and «+ اختر» select it. Desktop gets arrows, wheel and drag scrolling.
// 1.10.11: an item with several options can be picked in more than one of them; each option is its own cart line.
export default function CompanionStrip({product,image,price,qty,available,catalog,onAddMain,onAdded}:{product:Product;image?:string;price:number;qty:number;available:boolean;catalog:Product[];onAddMain:()=>void;onAdded:()=>void}){
 const {money,language,sourceCode,t}=useStoreLanguage();
 const items=offeredCompanions(product,catalog);
 const [selected,setSelected]=useState<Map<number,Array<Variant|undefined>>>(()=>new Map()),[picking,setPicking]=useState<number|null>(null),[notice,setNotice]=useState("");
 const [edges,setEdges]=useState({left:false,right:false});
 const rowRef=useRef<HTMLDivElement|null>(null),dragRef=useRef({active:false,moved:false,startX:0,startScroll:0});
 useEffect(()=>{setSelected(new Map());setPicking(null);setNotice("")},[product.id]);
 const measure=()=>{const row=rowRef.current;if(!row)return;const next=scrollEdges(row.scrollLeft,row.scrollWidth,row.clientWidth,getComputedStyle(row).direction==="rtl");setEdges(current=>current.left===next.left&&current.right===next.right?current:next)};
 useEffect(()=>{
  const row=rowRef.current;if(!row)return;
  measure();
  const resize=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;resize?.observe(row);
  // A vertical mouse wheel moves the row sideways while it still can; at either end the page scrolls as usual.
  const wheel=(event:WheelEvent)=>{
   if(Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;
   const rtl=getComputedStyle(row).direction==="rtl",edge=scrollEdges(row.scrollLeft,row.scrollWidth,row.clientWidth,rtl);
   const towardEnd=event.deltaY>0,canMove=rtl?(towardEnd?edge.left:edge.right):(towardEnd?edge.right:edge.left);
   if(!canMove)return;
   event.preventDefault();row.scrollLeft+=rtl?-event.deltaY:event.deltaY;
  };
  row.addEventListener("wheel",wheel,{passive:false});
  return ()=>{resize?.disconnect();row.removeEventListener("wheel",wheel)};
 },[items.length]);
 if(!items.length)return null;
 const name=(item:Product)=>catalogText(item,language,"name")||item.name;
 const linesOf=(item:Product)=>selected.get(item.id)||[];
 const setLines=(item:Product,lines:Array<Variant|undefined>)=>{const next=new Map(selected);if(lines.length)next.set(item.id,lines);else next.delete(item.id);setSelected(next)};
 const priceOf=(item:Product)=>{const lines=linesOf(item);return lines.length?lines.reduce((sum,line)=>sum+(line?.price??item.price),0):item.price};
 const optionLabel=(item:Product)=>{const lines=linesOf(item).filter((line):line is Variant=>Boolean(line));return lines.length>2?t("companions.options",{count:lines.length}):lines.map(line=>variantText(line,language)).join(" + ")};
 const manyOptions=(item:Product)=>availableVariants(item).length>1;
 // The pill: plain and single-option items toggle; items with several options open the option list.
 const pick=(item:Product)=>{
  if(manyOptions(item)){setPicking(picking===item.id?null:item.id);return}
  const variants=availableVariants(item);
  setLines(item,linesOf(item).length?[]:[item.variants?.length?variants[0]:undefined]);
 };
 // The ✓ circle clears a picked item; otherwise it works like the pill.
 const check=(item:Product)=>{if(linesOf(item).length){setLines(item,[]);if(picking===item.id)setPicking(null)}else pick(item)};
 const chosenLines=items.flatMap(item=>linesOf(item).map(variant=>({item,variant})));
 const total=(available?price*qty:0)+chosenLines.reduce((sum,line)=>sum+(line.variant?.price??line.item.price),0);
 const count=chosenLines.length+(available?1:0);
 const addAll=()=>{
  if(!count)return;
  if(available)onAddMain();
  for(const line of chosenLines)addCartItem(line.item,line.variant,1);
  onAdded();setNotice(t("companions.added",{count}));setSelected(new Map());
  window.setTimeout(()=>setNotice(""),2200);
 };
 const slide=(side:"left"|"right")=>{const row=rowRef.current;if(!row)return;row.scrollBy({left:(side==="left"?-1:1)*Math.max(120,row.clientWidth*.8),behavior:"smooth"})};
 // Mouse drag scrolls the row; a drag never counts as a click on a card.
 const pointerDown=(event:ReactPointerEvent<HTMLDivElement>)=>{if(event.pointerType!=="mouse"||event.button!==0||!rowRef.current)return;dragRef.current={active:true,moved:false,startX:event.clientX,startScroll:rowRef.current.scrollLeft}};
 const pointerMove=(event:ReactPointerEvent<HTMLDivElement>)=>{const drag=dragRef.current,row=rowRef.current;if(!drag.active||!row)return;const dx=event.clientX-drag.startX;if(Math.abs(dx)>5)drag.moved=true;if(drag.moved)row.scrollLeft=drag.startScroll-dx};
 const pointerEnd=()=>{dragRef.current.active=false};
 const clickCapture=(event:ReactMouseEvent)=>{if(dragRef.current.moved){event.preventDefault();event.stopPropagation();dragRef.current.moved=false}};
 const pickingItem=items.find(item=>item.id===picking);
 return <section className="companionStrip" aria-label={t("companions.title")}>
  <div className="companionStripHead"><b>{t("companions.title")}</b><span>{t("companions.hint")}</span></div>
  <div className="companionRowWrap">
   {edges.left&&<button type="button" className="companionArrow left" aria-label={t("companions.scroll_left")} onClick={()=>slide("left")}>‹</button>}
   <div className="companionStripRow" ref={rowRef} onScroll={measure} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerLeave={pointerEnd} onClickCapture={clickCapture} onDragStart={event=>event.preventDefault()}>
    <div className="companionCard current" aria-current="true">
     <div className="companionImage">{image?<img src={productThumbnail(image,384)} alt="" loading="lazy" decoding="async"/>:<i>▧</i>}<span className="companionBadge">{t("companions.this_item")}</span></div>
     <div className="companionName">{name(product)}</div>
     <div className="companionPrice">{money(price)}</div>
    </div>
    <div className="companionPlus" aria-hidden>+</div>
    {items.map(item=>{const picked=linesOf(item).length,on=picked>0,options=optionLabel(item);return <div key={item.id} className={"companionCard"+(on?" on":"")+(picking===item.id?" picking":"")}>
     <Link className="companionLink" href={`/product/${item.id}`} aria-label={t("companions.open",{name:name(item)})} draggable={false}>
      <div className="companionImage">{item.image?<img src={productThumbnail(item.image,384)} alt="" loading="lazy" decoding="async" draggable={false}/>:<i>▧</i>}</div>
      <div className="companionName">{name(item)}{options&&<small> · {options}</small>}</div>
     </Link>
     <button type="button" className="companionCheck" aria-pressed={on} aria-label={t("companions.select",{name:name(item)})} onClick={()=>check(item)}>✓</button>
     <div className="companionPrice">{money(priceOf(item))}</div>
     <button type="button" className="companionPick" aria-pressed={on} aria-expanded={manyOptions(item)?picking===item.id:undefined} onClick={()=>pick(item)}>{!on?t("companions.pick"):picked>1?t("companions.picked_count",{count:picked}):t("companions.picked")}</button>
    </div>})}
   </div>
   {edges.right&&<button type="button" className="companionArrow right" aria-label={t("companions.scroll_right")} onClick={()=>slide("right")}>›</button>}
  </div>
  {pickingItem&&<div className="companionVariantPicker"><span>{t("companions.choose_option",{option:optionTitle(pickingItem,language,sourceCode,t("product.option_fallback")),name:name(pickingItem)})}</span><small>{t("companions.choose_many")}</small><div>{availableVariants(pickingItem).map(variant=>{const on=linesOf(pickingItem).some(line=>optionKey(line)===optionKey(variant));return <button type="button" key={variant.sku||variant.id} className={on?"on":""} aria-pressed={on} onClick={()=>setLines(pickingItem,toggleOption(linesOf(pickingItem),variant))}>{on?"✓ ":""}{variantText(variant,language)} · {money(variant.price??pickingItem.price)}</button>})}<button type="button" className="companionDone" onClick={()=>setPicking(null)}>{t("companions.done")}</button></div></div>}
  <div className="companionTotal">
   <div><span>{available?t("companions.summary",{count:chosenLines.length}):t("companions.summary_only",{count:chosenLines.length})}</span><b>{money(total)}</b></div>
   <button type="button" className="mainBtn" disabled={!count} onClick={addAll}>{t("companions.add_selected",{count})}</button>
  </div>
  {notice&&<div className="productAddedNotice" role="status">{notice}</div>}
 </section>;
}
