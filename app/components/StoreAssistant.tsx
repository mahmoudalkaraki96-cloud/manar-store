"use client";
/* 1.14.0: «ساعدني أختار». Three skippable button questions, or a sentence in the shopper's own words, then
   up to four real products at a time. Shown only when the store turned it on in Settings. */
import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {ASSISTANT_PAGE,ASSISTANT_TEXT_MAX,ASSISTANT_WHO,type AssistantFilters,type AssistantReason,type AssistantWho} from "../../shared/assistant";
import {catalogText,type CatalogTranslations,type Product} from "../catalog-types";
import {addCartItem,cartCount,loadCart} from "../cart-storage";
import {trackAssistant} from "../analytics";
import {productThumbnail} from "../image-utils";
import {lockPageScroll} from "../page-scroll";
import {useStoreLanguage} from "../store-language";
import {useStoreSettings} from "../use-store-settings";

type Item={product:Product;price:number;reason:AssistantReason;note?:string};
type Start={who:Array<{key:AssistantWho;image:string}>;categories:Array<{id:number;name:string;translations?:CatalogTranslations;image:string}>};
type Answer={understood:boolean;filters:AssistantFilters;items:Item[]};
type Budget={min?:number;max?:number};
type Step="who"|"type"|"budget"|"results";
const budgets:Budget[]=[{max:50},{min:50,max:100},{min:100,max:200},{min:200}];
const none:AssistantFilters={categoryIds:[],terms:[]};

function Photo({src}:{src:string}){
 const [plain,setPlain]=useState(false);
 if(!src)return <span className="assistantPhoto" aria-hidden="true"/>;
 return <img className="assistantPhoto" src={plain?src:productThumbnail(src,384)} alt="" loading="lazy" decoding="async" onError={()=>setPlain(true)}/>;
}

export default function StoreAssistant(){
 const {t,money,language}=useStoreLanguage(),settings=useStoreSettings(),pathname=usePathname();
 const [open,setOpen]=useState(false),[step,setStep]=useState<Step>("who"),[filters,setFilters]=useState<AssistantFilters>(none),[start,setStart]=useState<Start|null>(null);
 const [items,setItems]=useState<Item[]>([]),[queue,setQueue]=useState<Item[]>([]),[shown,setShown]=useState<number[]>([]),[ended,setEnded]=useState(false);
 const [text,setText]=useState(""),[asked,setAsked]=useState(""),[understood,setUnderstood]=useState(true),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[added,setAdded]=useState<number[]>([]);
 const launcher=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDialogElement>(null),body=useRef<HTMLDivElement>(null),turn=useRef(0),counted=useRef(false);
 const hidden=!settings.assistantEnabled||pathname.startsWith("/admin")||pathname.startsWith("/order/");

 useEffect(()=>{
  const element=dialog.current;if(!open||!element)return;
  if(!element.open)element.showModal();
  const unlock=lockPageScroll(),button=launcher.current;
  return()=>{unlock();if(element.open)element.close();button?.focus({preventScroll:true})};
 },[open]);
 useEffect(()=>{setOpen(false)},[pathname]);
 useEffect(()=>{body.current?.scrollTo({top:0})},[step,items]);

 if(hidden)return null;

 const categoryName=(id:number)=>{const found=start?.categories.find(c=>c.id===id);return found?catalogText(found,language,"name")||found.name:""};
 const budgetName=({min,max}:Budget)=>min!=null&&max!=null?t("assistant.budget_between",{min:money(min),max:money(max)}):max!=null?t("assistant.budget_upto",{max:money(max)}):t("assistant.budget_over",{min:money(min||0)});
 const launch=()=>{
  setOpen(true);
  if(!counted.current){counted.current=true;trackAssistant("assistant_open")}
  if(!start)fetch("/api/assistant").then(r=>r.ok?r.json() as Promise<Start>:Promise.reject(new Error("assistant_start"))).then(setStart).catch(()=>setStart({who:ASSISTANT_WHO.map(key=>({key,image:""})),categories:[]}));
 };
 const request=async(payload:Record<string,unknown>)=>{
  const response=await fetch("/api/assistant",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...payload,lang:language})});
  if(!response.ok)throw new Error("assistant_"+response.status);
  return await response.json() as Answer;
 };
 const show=(answer:Answer,before:number[])=>{
  const next=answer.items.slice(0,ASSISTANT_PAGE),rest=answer.items.slice(ASSISTANT_PAGE);
  setItems(next);setQueue(rest);setShown([...before,...next.map(item=>item.product.id)]);setUnderstood(answer.understood);setFilters(answer.filters);
 };
 // Only the newest request may change the screen, so a slow answer never replaces a later one.
 const run=async(payload:Record<string,unknown>,before:number[],fromText:boolean)=>{
  const mine=++turn.current;setStep("results");setBusy(true);setFailed(false);setEnded(false);if(!before.length)setItems([]);
  try{
   const answer=await request(payload);if(mine!==turn.current)return;
   if(before.length&&!answer.items.length){setEnded(true);return}
   show(answer,before);
   // A button answer carries one extra item; without it there is nothing left to show. After a written question the same filters can still find more.
   if(!fromText&&answer.items.length<=ASSISTANT_PAGE)setEnded(true);
  }catch{if(mine===turn.current)setFailed(true)}finally{if(mine===turn.current)setBusy(false)}
 };
 const byButtons=(next:AssistantFilters)=>{setFilters(next);setAsked("");void run({filters:next},[],false)};
 const go=(next:AssistantFilters,to:Step)=>{setFilters(next);if(to==="results")byButtons(next);else setStep(to)};
 const more=()=>{
  if(asked&&queue.length){setItems(queue.slice(0,ASSISTANT_PAGE));setShown([...shown,...queue.slice(0,ASSISTANT_PAGE).map(item=>item.product.id)]);setQueue(queue.slice(ASSISTANT_PAGE));return}
  void run({filters,exclude:shown},shown,false);
 };
 const ask=(event:FormEvent)=>{event.preventDefault();const value=text.trim();if(value.length<2||busy)return;setAsked(value);setFilters(none);void run({text:value},[],true)};
 const restart=()=>{turn.current++;setBusy(false);setFailed(false);setFilters(none);setItems([]);setQueue([]);setShown([]);setAsked("");setText("");setUnderstood(true);setEnded(false);setStep("who")};
 // A product with required custom fields opens its own form instead, so it only counts once the cart really grew.
 const add=(item:Item)=>{
  if(added.includes(item.product.id)){setOpen(false);window.dispatchEvent(new Event("manar:open-cart"));return}
  const before=cartCount(loadCart());if(cartCount(addCartItem(item.product))<=before)return;
  trackAssistant("assistant_add_to_cart",{item_id:String(item.product.id),item_category:item.product.category,price:item.price,quantity:1});setAdded(list=>[...list,item.product.id]);
 };

 const hasBudget=filters.min!=null||filters.max!=null,chips:Array<{key:string;label:string;edit:()=>void}>=[];
 if(filters.who)chips.push({key:"who",label:t("assistant.who_"+filters.who),edit:()=>{setFilters({...filters,who:undefined});setStep("who")}});
 if(filters.categoryIds.length===1&&categoryName(filters.categoryIds[0]))chips.push({key:"type",label:categoryName(filters.categoryIds[0]),edit:()=>{setFilters({...filters,categoryIds:[],terms:[]});setStep("type")}});
 if(hasBudget)chips.push({key:"budget",label:budgetName(filters),edit:()=>{setFilters({...filters,min:undefined,max:undefined});setStep("budget")}});
 const need=asked||chips.map(chip=>chip.label).join(" - "),number=settings.whatsappEnabled?(settings.whatsapp||"").replace(/\D/g,""):"";
 const whatsapp=number?`https://wa.me/${number}?text=${encodeURIComponent(need?t("assistant.wa_text",{need}):t("assistant.wa_text_plain"))}`:"";
 // After editing one answer, the questions already answered are not asked again.
 const afterWho=(next:AssistantFilters)=>go(next,next.categoryIds.length?(next.min!=null||next.max!=null?"results":"budget"):"type");
 const afterType=(next:AssistantFilters)=>go(next,next.min!=null||next.max!=null?"results":"budget");

 return <>
  <button ref={launcher} type="button" className="assistantLaunch" aria-haspopup="dialog" onClick={launch}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12Z"/><path d="M10.7 9.6A2.3 2.3 0 1 1 13.9 11.7c-.7.3-.9.7-.9 1.4"/><path d="M13 15.9v.1"/></svg>{t("assistant.open")}</button>
  {open&&<dialog ref={dialog} className="assistantDialog" aria-labelledby="assistant-title" onClose={()=>setOpen(false)} onClick={event=>{if(event.target===event.currentTarget)setOpen(false)}}>
   <div className="assistantPanel">
    <div className="assistantHead"><h2 id="assistant-title">{t("assistant.open")}</h2>{step!=="who"&&<button type="button" className="assistantRestart" onClick={restart}>{t("assistant.restart")}</button>}<button type="button" className="assistantClose" aria-label={t("close")} onClick={()=>setOpen(false)}>×</button></div>
    <div className="assistantBody" ref={body}>
     {chips.length>0&&<div className="assistantChips">{chips.map(chip=><button type="button" key={chip.key} aria-label={t("assistant.change",{name:chip.label})} onClick={chip.edit}>{chip.label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>)}</div>}
     {step==="who"&&<><div><h3>{t("assistant.who_title")}</h3><p>{t("assistant.intro")}</p></div><div className="assistantWho">{(start?.who||ASSISTANT_WHO.map(key=>({key,image:""}))).map(item=><button type="button" key={item.key} onClick={()=>afterWho({...filters,who:item.key})}><Photo key={item.image} src={item.image}/><span>{t("assistant.who_"+item.key)}</span></button>)}</div><button type="button" className="assistantSkip" onClick={()=>afterWho({...filters,who:undefined})}>{t("assistant.skip")}</button></>}
     {step==="type"&&<><h3>{t("assistant.type_title")}</h3><div className="assistantTypes">{start?.categories.map(item=><button type="button" key={item.id} onClick={()=>afterType({...filters,categoryIds:[item.id],terms:[]})}><Photo src={item.image}/><span>{catalogText(item,language,"name")||item.name}</span></button>)}</div><button type="button" className="assistantSkip" onClick={()=>afterType({...filters,categoryIds:[]})}>{t("assistant.skip")}</button></>}
     {step==="budget"&&<><h3>{t("assistant.budget_title")}</h3><div className="assistantBudgets">{budgets.map(item=><button type="button" key={`${item.min}-${item.max}`} onClick={()=>go({...filters,min:item.min,max:item.max},"results")}>{budgetName(item)}</button>)}</div><button type="button" className="assistantSkip" onClick={()=>go({...filters,min:undefined,max:undefined},"results")}>{t("assistant.skip")}</button></>}
     {step==="results"&&<>
      <h3 aria-live="polite">{busy?t("assistant.working"):failed?t("assistant.error"):!understood?t("assistant.not_understood"):!items.length?t("assistant.empty"):asked?t("assistant.results_text"):t("assistant.results_title")}</h3>
      {busy&&!items.length&&<div className="assistantWaiting" aria-hidden="true"><i/><i/><i/></div>}
      {!failed&&items.map(item=>{const name=catalogText(item.product,language,"name")||item.product.name,href=`/product/${item.product.id}`,inCart=added.includes(item.product.id);return <article className="assistantItem" key={item.product.id}>
       <Link href={href} tabIndex={-1} aria-hidden="true"><Photo src={item.product.image||item.product.images?.[0]||item.product.variants?.find(v=>v.image)?.image||""}/></Link>
       <div><Link href={href}>{name}</Link><small>{item.note||t("assistant.reason_"+item.reason)}</small><div className="assistantBuy"><b>{money(item.price)}</b>{item.product.variants?.length?<Link className="assistantOption" href={href}>{t("assistant.choose_option")}</Link>:<button type="button" className={inCart?"added":""} aria-label={`${inCart?t("assistant.added"):t("add_to_cart")}: ${name}`} onClick={()=>add(item)}>{inCart?t("assistant.added"):t("add_to_cart")}</button>}</div></div>
      </article>})}
      {!busy&&!failed&&items.length>0&&(ended&&!queue.length?<p className="assistantEnd">{t("assistant.no_more")}</p>:<button type="button" className="assistantMore" onClick={more}>{t("assistant.more")}</button>)}
      {!busy&&whatsapp&&<a className="assistantWhatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">{t("assistant.wa_button")}</a>}
     </>}
    </div>
    {settings.assistantText&&<form className="assistantAsk" onSubmit={ask}><label htmlFor="assistant-text">{t("assistant.ask_label")}</label><div><input id="assistant-text" value={text} maxLength={ASSISTANT_TEXT_MAX} autoComplete="off" enterKeyHint="send" placeholder={t("assistant.ask_placeholder")} onChange={event=>setText(event.target.value)}/><button type="submit" disabled={busy||text.trim().length<2}>{t("assistant.ask_button")}</button></div><small>{t("assistant.ask_note")}</small></form>}
   </div>
  </dialog>}
 </>;
}
