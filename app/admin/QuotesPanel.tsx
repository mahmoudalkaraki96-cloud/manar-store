"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {useStoreSettings} from "../use-store-settings";
import {useAdminAccess,securityFetch} from "./AdminAccess";
import OrderItemsEditor,{type EditableOrderItem} from "./OrderItemsEditor";
import {downloadOrderPdf} from "./order-pdf";
import {productThumbnail} from "../image-utils";
import type {Product} from "../catalog-types";
import "./order-editor.css";

// 1.10.14: price quotes. Made without a customer; saved with a number, printed or saved as PDF with prices,
// shared on WhatsApp, and turned into an order (customer details typed then). A quote never changes stock.
type Line={productId:number|null;variantId:number|null;itemNumber:number;productName:string;variantLabel:string;imageUrl:string;quantity:number;unitPrice:number};
export type Quote={id:number;quoteNumber:number;status:string;validUntil:number;shipping:number;discount:number;subtotal:number;total:number;notes:string;items:Line[];orderId:number|null;orderNumber:number|null;createdAt:number;updatedAt:number};
type Draft={id?:number;quoteNumber?:number;status:string;validUntil:string;shipping:number;discount:number;notes:string;items:EditableOrderItem[];orderNumber?:number|null;createdAt?:number};
const DAY=86_400_000;
export const quoteStatusLabels:Record<string,string>={draft:"مسودة",sent:"أُرسل",converted:"صار طلب",expired:"منتهي",converting:"عم يتحوّل"};
const dateInput=(time:number)=>new Date(time-new Date(time).getTimezoneOffset()*60000).toISOString().slice(0,10);
const endOfDay=(value:string)=>new Date(value+"T23:59:59").getTime();
const showDate=(time:number)=>new Date(time).toLocaleDateString("en-GB");
const cents=(value:number)=>Math.round(value*100);
const shekels=(value:number)=>Math.round(value*100)/100;
export function quoteTotals(items:{quantity:number;unitPrice:number}[],shipping:number,discount:number){
 const subtotal=items.reduce((sum,item)=>sum+cents(item.unitPrice)*item.quantity,0)/100;
 return {subtotal,total:Math.max(0,shekels(subtotal+shipping-discount))};
}
const toEditable=(line:Line,index:number):EditableOrderItem=>({id:-(index+1),productId:line.productId,variantId:line.variantId,itemNumber:line.itemNumber,productName:line.productName,variantLabel:line.variantLabel,customizations:{},imageUrl:line.imageUrl,quantity:line.quantity,unitPrice:line.unitPrice,lineTotal:cents(line.unitPrice)*line.quantity/100});
const newDraft=():Draft=>({status:"draft",validUntil:dateInput(Date.now()+7*DAY),shipping:0,discount:0,notes:"",items:[]});
const fromQuote=(quote:Quote):Draft=>({id:quote.id,quoteNumber:quote.quoteNumber,status:quote.status,validUntil:dateInput(quote.validUntil),shipping:quote.shipping,discount:quote.discount,notes:quote.notes,items:quote.items.map(toEditable),orderNumber:quote.orderNumber,createdAt:quote.createdAt});
/** The WhatsApp text for a quote; the store owner picks the chat and attaches the PDF. */
export function quoteMessage(quote:{quoteNumber?:number;items:{productName:string;variantLabel:string;quantity:number;unitPrice:number}[];shipping:number;discount:number;validUntil:string},storeName:string){
 const {total}=quoteTotals(quote.items,quote.shipping,quote.discount);
 const lines=quote.items.map(item=>`• ${item.productName}${item.variantLabel?" ("+item.variantLabel+")":""} × ${item.quantity} = ${shekels(cents(item.unitPrice)*item.quantity/100)} ₪`);
 return [`عرض سعر${quote.quoteNumber?" #"+quote.quoteNumber:""} من ${storeName}`,...lines,quote.shipping?`التوصيل: ${quote.shipping} ₪`:"",quote.discount?`الخصم: −${quote.discount} ₪`:"",`الإجمالي: ${total} ₪`,`العرض ساري لغاية ${new Date(quote.validUntil).toLocaleDateString("en-GB")}`].filter(Boolean).join("\n");
}

export default function QuotesPanel({products=[],onOrderCreated}:{products?:Product[];onOrderCreated?:(orderNumber:number)=>void}){
 const {can}=useAdminAccess();
 const store=useStoreSettings(),storeName=store.siteNameAr||store.storeName;
 const [quotes,setQuotes]=useState<Quote[]>([]),[loading,setLoading]=useState(true),[message,setMessage]=useState(""),[query,setQuery]=useState("");
 const [draft,setDraft]=useState<Draft|null>(null),[saving,setSaving]=useState(false),[pdfBusy,setPdfBusy]=useState(false);
 const [converting,setConverting]=useState<{customerName:string;phone:string;city:string;address:string;channel:string}|null>(null);
 const sheetRef=useRef<HTMLElement|null>(null);
 const refresh=async()=>{setLoading(true);try{const data=await securityFetch("/api/admin/orders/quotes") as {quotes:Quote[]};setQuotes(data.quotes)}catch(error){setMessage(error instanceof Error?error.message:"تعذر تحميل العروض")}finally{setLoading(false)}};
 useEffect(()=>{void refresh()},[]);
 const shown=useMemo(()=>{const term=query.trim().replace(/^#/,"");return term?quotes.filter(quote=>String(quote.quoteNumber)===term||quote.items.some(item=>item.productName.includes(term)||String(item.itemNumber)===term)||quote.notes.includes(term)):quotes},[quotes,query]);
 const totals=draft?quoteTotals(draft.items,draft.shipping,draft.discount):{subtotal:0,total:0};
 const locked=draft?.status==="converted"||draft?.status==="converting";
 const payload=(d:Draft,status=d.status)=>({status:status==="sent"?"sent":"draft",validUntil:endOfDay(d.validUntil),shipping:d.shipping,discount:d.discount,notes:d.notes,items:d.items.map(item=>({productId:item.productId,variantId:item.variantId,itemNumber:item.itemNumber,productName:item.productName,variantLabel:item.variantLabel,imageUrl:item.imageUrl,quantity:item.quantity,unitPrice:item.unitPrice}))});
 /** Saves the quote (creating its number the first time) and returns it. */
 const save=async(status?:string):Promise<Draft|null>=>{
  if(!draft||locked)return draft;if(!draft.items.length){setMessage("أضف صنف واحد على الأقل");return null}
  setSaving(true);setMessage("");
  try{const data=await securityFetch(draft.id?`/api/admin/orders/quotes/${draft.id}`:"/api/admin/orders/quotes",draft.id?"PUT":"POST",payload(draft,status)) as {quote:Quote};const next=fromQuote(data.quote);setDraft(next);setQuotes(old=>[data.quote,...old.filter(quote=>quote.id!==data.quote.id)].sort((a,b)=>b.quoteNumber-a.quoteNumber));setMessage("انحفظ العرض #"+data.quote.quoteNumber);return next}
  catch(error){setMessage(error instanceof Error?error.message:"تعذر حفظ العرض");return null}finally{setSaving(false)}
 };
 const savePdf=async()=>{if(!draft||pdfBusy)return;const saved=locked?draft:await save();if(!saved?.quoteNumber)return;setPdfBusy(true);try{await new Promise(resolve=>setTimeout(resolve,50));if(sheetRef.current)await downloadOrderPdf(sheetRef.current,saved.quoteNumber,false,`quote-${saved.quoteNumber}.pdf`)}catch(error){setMessage(error instanceof Error?error.message:"تعذر حفظ PDF")}finally{setPdfBusy(false)}};
 const print=async()=>{const saved=locked?draft:await save();if(saved?.quoteNumber)window.setTimeout(()=>window.print(),50)};
 const whatsapp=async()=>{if(!draft)return;const saved=locked?draft:await save("sent");if(!saved?.quoteNumber)return;window.open("https://wa.me/?text="+encodeURIComponent(quoteMessage(saved,storeName)),"_blank","noopener,noreferrer")};
 const convert=async()=>{
  if(!draft?.id||!converting)return;setSaving(true);setMessage("");
  try{const data=await securityFetch(`/api/admin/orders/quotes/${draft.id}/order`,"POST",converting) as {quote:Quote;orderNumber:number};setDraft(fromQuote(data.quote));setQuotes(old=>old.map(quote=>quote.id===data.quote.id?data.quote:quote));setConverting(null);setMessage(`صار طلب #${data.orderNumber}. تلاقيه بتبويب الطلبات.`);onOrderCreated?.(data.orderNumber)}
  catch(error){setMessage(error instanceof Error?error.message:"تعذر تحويل العرض لطلب")}finally{setSaving(false)}
 };
 const remove=async(quote:{id?:number;quoteNumber?:number})=>{if(!quote.id||!window.confirm(`حذف عرض السعر #${quote.quoteNumber}؟`))return;try{await securityFetch(`/api/admin/orders/quotes/${quote.id}`,"DELETE");setQuotes(old=>old.filter(item=>item.id!==quote.id));setDraft(null);setMessage("انحذف العرض")}catch(error){setMessage(error instanceof Error?error.message:"تعذر حذف العرض")}};
 const startConvert=async()=>{const saved=await save();if(saved?.id)setConverting({customerName:"",phone:"",city:"",address:"",channel:"whatsapp"})};
 return <div className="dataPanel ordersPanel quotesPanel">
  <div className="panelHead ordersPageHead"><div className="ordersTitle"><h3>عروض الأسعار ({quotes.length})</h3><p>اعمل عرض سعر بالأصناف والأسعار، احفظه PDF أو ابعته، وحوّله لطلب لما الزبون يوافق.</p></div><div className="ordersHeadActions"><button type="button" className="secondaryAction" onClick={()=>void refresh()}>تحديث</button> <button type="button" className="saveOrderChanges" disabled={!can("orders.write")} onClick={()=>{setDraft(newDraft());setConverting(null);setMessage("")}}>＋ عرض سعر جديد</button></div></div>
  <div className="orderFilters"><label className="orderSearch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z"/><path d="m20 20-4-4"/></svg><input type="search" aria-label="بحث في عروض الأسعار" value={query} onChange={event=>setQuery(event.target.value)} placeholder="ابحث برقم العرض أو اسم صنف أو رقمه"/></label></div>
  {message&&!draft&&<div className="adminMessage" onClick={()=>setMessage("")}>{message}</div>}
  {loading?<div className="emptyCategory">جاري تحميل العروض…</div>:!shown.length?<div className="emptyCategory"><b>{quotes.length?"ما في عروض بهالبحث":"ما في عروض أسعار لسا"}</b><small>اكبس «＋ عرض سعر جديد» لتبلّش.</small></div>:
  <div className="ordersTableWrap"><table className="ordersTable quotesTable"><thead><tr><th>رقم العرض</th><th>التاريخ</th><th>الأصناف</th><th>الإجمالي</th><th>ساري لغاية</th><th>الحالة</th></tr></thead><tbody>{shown.map(quote=><tr key={quote.id} onClick={()=>{setDraft(fromQuote(quote));setConverting(null);setMessage("")}}>
   <td data-label="رقم العرض"><button type="button" className="orderNumberLink" onClick={event=>{event.stopPropagation();setDraft(fromQuote(quote));setConverting(null);setMessage("")}}>#{quote.quoteNumber}</button></td>
   <td data-label="التاريخ"><small>{showDate(quote.createdAt)}</small></td>
   <td data-label="الأصناف">{quote.items.reduce((sum,item)=>sum+item.quantity,0)}</td>
   <td data-label="الإجمالي"><b>{quote.total} ₪</b></td>
   <td data-label="ساري لغاية"><small>{showDate(quote.validUntil)}</small></td>
   <td data-label="الحالة"><span className={"quoteStatus "+quote.status}>{quoteStatusLabels[quote.status]||quote.status}</span>{quote.orderNumber&&<small> · طلب #{quote.orderNumber}</small>}</td>
  </tr>)}</tbody></table></div>}
  {draft&&<div className="orderDetailBackdrop" onMouseDown={()=>{if(!saving&&!pdfBusy)setDraft(null)}}><section ref={sheetRef} className="orderDetail quoteDetail" onMouseDown={event=>event.stopPropagation()}>
   <div className="orderDetailActions noPrint">
    <button type="button" className="orderDetailClose" aria-label="إغلاق عرض السعر" disabled={saving} onClick={()=>setDraft(null)}>×</button>
    {!locked&&<button type="button" className="saveOrderChanges" disabled={saving||!can("orders.write")} onClick={()=>void save()}>{saving?"جاري الحفظ…":"حفظ العرض"}</button>}
    <button type="button" className="secondaryAction" disabled={pdfBusy||saving||!draft.items.length} onClick={()=>void savePdf()}>{pdfBusy?"جاري تجهيز PDF…":"حفظ PDF"}</button>
    <button type="button" className="printOrder" disabled={saving||!draft.items.length} onClick={()=>void print()}>طباعة</button>
    <button type="button" className="secondaryAction" disabled={saving||!draft.items.length} onClick={()=>void whatsapp()}>إرسال واتساب</button>
    {!locked&&<button type="button" className="secondaryAction" disabled={saving||!draft.items.length||!can("orders.write")} onClick={()=>void startConvert()}>تحويل لطلب</button>}
    {draft.id&&can("orders.delete")&&<button type="button" className="deleteBtn orderDeleteAction" disabled={saving} onClick={()=>void remove(draft)}>حذف العرض</button>}
   </div>
   {message&&<div className="orderEditorMessage noPrint" role="status">{message}</div>}
   {converting&&<fieldset disabled={saving} className="orderEditFields quoteConvert noPrint"><h3>بيانات الزبون للطلب</h3><div className="manualOrderFields">
    <label>اسم الزبون<input value={converting.customerName} maxLength={200} onChange={event=>setConverting({...converting,customerName:event.target.value})}/></label>
    <label>رقم الهاتف<input value={converting.phone} maxLength={40} dir="ltr" onChange={event=>setConverting({...converting,phone:event.target.value})}/></label>
    <label>المدينة<input value={converting.city} maxLength={120} onChange={event=>setConverting({...converting,city:event.target.value})}/></label>
    <label>العنوان بالتفصيل<input value={converting.address} maxLength={500} onChange={event=>setConverting({...converting,address:event.target.value})}/></label>
    <label>وصل الطلب من<select value={converting.channel} onChange={event=>setConverting({...converting,channel:event.target.value})}><option value="whatsapp">واتساب</option><option value="message">رسالة</option><option value="phone">اتصال هاتفي</option><option value="other">أخرى</option></select></label>
   </div><p>الطلب بياخد نفس الأصناف والأسعار والتوصيل والخصم. المخزون بينقص حسب حالة الطلب زي أي طلب يدوي.</p><div className="manualOrderActions"><button type="button" onClick={()=>setConverting(null)}>إلغاء</button><button type="button" className="saveOrderChanges" disabled={saving||!converting.customerName.trim()||!converting.phone.trim()||!converting.city.trim()||!converting.address.trim()} onClick={()=>void convert()}>{saving?"جاري التحويل…":"إنشاء الطلب"}</button></div></fieldset>}
   {!locked&&<fieldset disabled={saving} className="orderEditFields noPrint"><div className="orderDetailControls">
    <label>ساري لغاية<input type="date" value={draft.validUntil} onChange={event=>setDraft({...draft,validUntil:event.target.value})}/></label>
    <label>التوصيل<input type="number" min="0" step="0.01" value={draft.shipping} onChange={event=>setDraft({...draft,shipping:Number(event.target.value)})}/> ₪</label>
    <label>الخصم<input type="number" min="0" step="0.01" value={draft.discount} onChange={event=>setDraft({...draft,discount:Number(event.target.value)})}/> ₪</label>
    <label className="quoteNotesField">ملاحظات تطلع بالعرض<textarea value={draft.notes} maxLength={1000} onChange={event=>setDraft({...draft,notes:event.target.value})}/></label>
   </div><OrderItemsEditor items={draft.items} products={products} onChange={items=>setDraft({...draft,items})}/></fieldset>}
   <header className="orderPrintHead quotePrintHead"><div>{store.logoUrl&&<img className="quoteLogo" src={store.logoUrl} alt=""/>}<b>{storeName}</b>{store.whatsapp&&<small dir="ltr">{store.whatsapp}</small>}</div><div><h1>عرض سعر{draft.quoteNumber?" #"+draft.quoteNumber:""}</h1><p>التاريخ: {showDate(draft.createdAt||Date.now())}</p><p>ساري لغاية: {draft.validUntil?new Date(draft.validUntil).toLocaleDateString("en-GB"):"—"}</p>{draft.orderNumber&&<p className="noPrint">صار طلب #{draft.orderNumber}</p>}</div></header>
   <div className="adminTableScroll" role="region" aria-label="أصناف عرض السعر" tabIndex={0}><table className="orderPrintTable quotePrintTable"><thead><tr><th>#</th><th>الصورة</th><th>رقم الصنف</th><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>{draft.items.map((item,index)=><tr key={item.id}><td>{index+1}</td><td>{item.imageUrl?<img className="orderItemImage" src={productThumbnail(item.imageUrl,240)} alt=""/>:"—"}</td><td>{item.itemNumber?"#"+item.itemNumber:"—"}</td><td><b>{item.productName}</b>{item.variantLabel&&<small>{item.variantLabel}</small>}</td><td>{item.quantity}</td><td>{item.unitPrice} ₪</td><td>{shekels(cents(item.unitPrice)*item.quantity/100)} ₪</td></tr>)}</tbody></table></div>
   <div className="orderTotals"><span>المنتجات <b>{totals.subtotal} ₪</b></span>{Boolean(draft.shipping)&&<span>التوصيل <b>{draft.shipping} ₪</b></span>}{Boolean(draft.discount)&&<span>الخصم <b>−{draft.discount} ₪</b></span>}<strong>الإجمالي <b>{totals.total} ₪</b></strong></div>
   {draft.notes&&<div className="printedNotes"><small>ملاحظات</small><p>{draft.notes}</p></div>}
   <footer className="orderPrintFooter quotePrintFooter"><span>الأسعار بالشيكل. العرض ساري لغاية {draft.validUntil?new Date(draft.validUntil).toLocaleDateString("en-GB"):"—"} وحسب توفر الكميات.</span></footer>
  </section></div>}
 </div>;
}
