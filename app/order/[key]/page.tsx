"use client";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {useStoreLanguage} from "../../store-language";
import StoreHeader from "../../components/StoreHeader";
import StoreFooter from "../../components/StoreFooter";
import {cachedStoreSettings,defaultSettings,loadStorefront,type StoreSettings} from "../../storefront-types";
import {productThumbnail} from "../../image-utils";
import {ORDER_STEPS,orderStep} from "../../../shared/order-status";
import {rememberOrder} from "../../order-links";

type OrderItem={name:string;variant:string;qty:number;unitPrice:number;total:number;image:string;productId:number|null;details:Array<{label:string;value:string}>};
type Order={orderNumber:number;status:string;createdAt:number;paymentMethod:string;customerName:string;city:string;address:string;phone:string;notes:string;shortPath?:string;subtotal:number;discount:number;shipping:number;total:number;fees:Array<{label:string;amount:number}>;items:OrderItem[]};

// 1.10.6: the customer's own order page, reached only through its private link.
export default function OrderPage(){
 const {key}=useParams<{key:string}>();
 const {money,date,t}=useStoreLanguage();
 const [order,setOrder]=useState<Order|null>(null),[state,setState]=useState<"loading"|"ready"|"missing"|"error">("loading"),[store,setStore]=useState<StoreSettings>(defaultSettings),[copied,setCopied]=useState(false);
 useEffect(()=>{setStore(cachedStoreSettings());loadStorefront().then(data=>setStore(data.settings)).catch(()=>{})},[]);
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   try{
    const response=await fetch("/api/orders/view/"+encodeURIComponent(key),{cache:"no-store",credentials:"same-origin"});
    if(!active)return;
    if(response.status===404){setState("missing");return}
    if(!response.ok)throw new Error(String(response.status));
    const body=await response.json() as {order:Order};
    if(!active)return;
    setOrder(body.order);setState("ready");rememberOrder(body.order.orderNumber,key,body.order.createdAt);
   }catch{if(active)setState(current=>current==="ready"?current:"error")}
  };
  void load();
  // The status changes from the dashboard show here without a reload.
  const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void load()},60000);
  return()=>{active=false;window.clearInterval(timer)};
 },[key]);
 const style={"--green":store.primaryColor,"--gold":store.secondaryColor,"--pageBg":store.backgroundColor} as React.CSSProperties;
 if(state!=="ready"||!order)return <main style={style}><StoreHeader settings={store}/><section className="orderPage"><div className="orderCard orderState">{state==="loading"?t("order_page.loading"):state==="missing"?t("order_page.not_found"):t("order_page.load_failed")}{state!=="loading"&&<a href="/track-order">{t("track_order_2")}</a>}</div></section><StoreFooter settings={store}/></main>;
 const step=orderStep(order.status),cancelled=step<0;
 const stepLabel=(name:string)=>t("order_page.step_"+name);
 const statusLabel=cancelled?t("cancelled"):stepLabel(ORDER_STEPS[step]);
 const pageUrl=typeof window==="undefined"?"":order.shortPath?window.location.origin+order.shortPath:window.location.href;
 const whatsapp=store.whatsappEnabled&&store.whatsapp?"https://wa.me/"+store.whatsapp.replace(/\D/g,"")+"?text="+encodeURIComponent([t("order_page.whatsapp_intro",{number:order.orderNumber}),"",t("products")+":",...order.items.map(item=>"- "+item.name+(item.variant?" — "+item.variant:"")+" × "+item.qty),"",t("total")+": "+money(order.total),"",pageUrl].join("\n")):"";
 const copy=async()=>{try{await navigator.clipboard.writeText(pageUrl);setCopied(true);window.setTimeout(()=>setCopied(false),2000)}catch{}};
 return <main style={style}><StoreHeader settings={store}/><section className="orderPage">
  <div className="orderCard orderSummary">
   <div className="orderSummaryHead"><h1>{t("order_page.title",{number:order.orderNumber})}</h1><span className={"orderStatusChip"+(cancelled?" cancelled":step===ORDER_STEPS.length-1?" done":"")}>● {statusLabel}</span></div>
   <p className="orderMeta">{date(order.createdAt)} · {order.paymentMethod==="cash_on_delivery"?t("cash_on_delivery"):order.paymentMethod}</p>
   {!cancelled&&<ol className="orderSteps" aria-label={t("order_page.progress")}>{ORDER_STEPS.map((name,index)=><li key={name} className={index<step?"done":index===step?"current":""} aria-current={index===step?"step":undefined}><i aria-hidden>{index<step?"✓":""}</i><span>{stepLabel(name)}</span></li>)}</ol>}
  </div>
  <div className="orderCard orderNotice">{t("order_page.notice")}</div>
  {whatsapp&&<a className="orderWhatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">💬 {t("order_page.ask_whatsapp")}</a>}
  <div className="orderCard">
   <h2>{t("products")}</h2>
   <ul className="orderItems">{order.items.map((item,index)=><li key={index}>
    {item.image?<img src={productThumbnail(item.image,384)} alt="" loading="lazy" decoding="async"/>:<span className="orderItemEmpty" aria-hidden>▧</span>}
    <div><b>{item.productId?<a href={"/product/"+item.productId}>{item.name}</a>:item.name}</b>{item.variant&&<small>{item.variant}</small>}{item.details.map(detail=><small key={detail.label}>{detail.label}: {detail.value}</small>)}<small>{t("quantity")}: {item.qty}</small></div>
    <strong>{money(item.total)}</strong>
   </li>)}</ul>
   <dl className="orderTotals">
    <div><dt>{t("subtotal")}</dt><dd>{money(order.subtotal)}</dd></div>
    {order.discount>0&&<div><dt>{t("discount")}</dt><dd>−{money(order.discount)}</dd></div>}
    <div><dt>{t("delivery")}</dt><dd>{order.shipping>0?money(order.shipping):t("order_page.free")}</dd></div>
    {order.fees.map((fee,index)=><div key={index}><dt>{fee.label}</dt><dd>{money(fee.amount)}</dd></div>)}
    <div className="orderGrandTotal"><dt>{t("total")}</dt><dd>{money(order.total)}</dd></div>
   </dl>
  </div>
  <div className="orderCard">
   <h2>{t("order_page.details")}</h2>
   <dl className="orderDetails">
    <div><dt>{t("order_page.deliver_to")}</dt><dd>{[order.customerName,[order.city,order.address].filter(Boolean).join(" · ")].filter(Boolean).join(" — ")}</dd></div>
    {order.phone&&<div><dt>{t("phone_number")}</dt><dd dir="ltr">{order.phone}</dd></div>}
    {order.notes&&<div><dt>{t("order_page.your_notes")}</dt><dd>{order.notes}</dd></div>}
   </dl>
  </div>
  <button type="button" className="orderCopy" onClick={()=>void copy()}>🔗 {copied?t("order_page.link_copied"):t("order_page.copy_link")}</button>
 </section><StoreFooter settings={store}/></main>;
}
