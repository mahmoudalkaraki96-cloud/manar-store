// 1.10.14: price quotes made by the store in the admin. A quote has no customer; it is saved with a number,
// printed or saved as PDF with its prices, and the customer's details are filled in only when it becomes an order.
// A quote never touches stock; the order it becomes follows the usual manual-order rules.
import {createManualOrder,ManualOrderError,type ManualOrderDb} from "./manual-order";

type Row=Record<string,unknown>;
export type QuoteLine={productId:number|null;variantId:number|null;itemNumber:number;productName:string;variantLabel:string;imageUrl:string;quantity:number;unitPrice:number};
export type Quote={id:number;quoteNumber:number;status:"draft"|"sent"|"converted"|"expired";validUntil:number;shipping:number;discount:number;subtotal:number;total:number;notes:string;items:QuoteLine[];orderId:number|null;orderNumber:number|null;createdAt:number;updatedAt:number};
type QuoteDb=ManualOrderDb;

export const QUOTE_SCHEMA="CREATE TABLE IF NOT EXISTS price_quotes (id INTEGER PRIMARY KEY AUTOINCREMENT,quote_number INTEGER NOT NULL UNIQUE,status TEXT NOT NULL DEFAULT 'draft',valid_until INTEGER NOT NULL,shipping_agorot INTEGER NOT NULL DEFAULT 0,discount_agorot INTEGER NOT NULL DEFAULT 0,subtotal_agorot INTEGER NOT NULL DEFAULT 0,total_agorot INTEGER NOT NULL DEFAULT 0,notes TEXT NOT NULL DEFAULT '',items_json TEXT NOT NULL DEFAULT '[]',order_id INTEGER,order_number INTEGER,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,deleted_at INTEGER)";
export const QUOTE_VALID_DAYS=7;
const DAY=86_400_000;
const ready=new WeakMap<object,Promise<void>>();
export function ensureQuotesSchema(db:QuoteDb){let done=ready.get(db);if(!done){done=db.prepare(QUOTE_SCHEMA).run().then(()=>undefined).catch(error=>{ready.delete(db);throw error});ready.set(db,done)}return done}

const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
function agorot(value:unknown,label:string){const n=Number(value);if(value===""||value==null||!Number.isFinite(n)||n<0||n>10_000_000)throw new ManualOrderError(label+" غير صحيح");return Math.round(n*100)}
const optionalId=(value:unknown)=>{if(value==null||value==="")return null;const n=Number(value);if(!Number.isSafeInteger(n)||n<1)throw new ManualOrderError("رقم الصنف غير صحيح");return n};

/** Checks and normalises what the admin sends. Prices arrive in shekels and are kept in agorot. */
export function quoteInput(body:Row,now=Date.now()){
 if(!Array.isArray(body.items)||body.items.length<1||body.items.length>100)throw new ManualOrderError("العرض لازم يكون فيه من 1 لـ100 صنف");
 const items=body.items.map(raw=>{
  if(!raw||typeof raw!=="object")throw new ManualOrderError("بيانات الصنف غير صحيحة");
  const item=raw as Row,quantity=Number(item.quantity);
  if(!Number.isInteger(quantity)||quantity<1||quantity>9999)throw new ManualOrderError("الكمية لازم تكون رقم صحيح من 1 لـ9999");
  const productName=clean(item.productName,200);if(!productName)throw new ManualOrderError("اسم الصنف مطلوب");
  const productId=optionalId(item.productId);
  return {productId,variantId:productId==null?null:optionalId(item.variantId),itemNumber:Math.max(0,Math.floor(Number(item.itemNumber)||0)),productName,variantLabel:clean(item.variantLabel,200),imageUrl:clean(item.imageUrl,1000),quantity,unitPrice:agorot(item.unitPrice,"سعر القطعة")};
 });
 const subtotal=items.reduce((sum,item)=>sum+item.unitPrice*item.quantity,0),shipping=agorot(body.shipping??0,"التوصيل"),discount=agorot(body.discount??0,"الخصم"),total=subtotal+shipping-discount;
 if(!Number.isSafeInteger(total)||total<0||total>1_000_000_000)throw new ManualOrderError("الخصم أو الإجمالي غير صحيح");
 const validUntil=Number(body.validUntil)||now+QUOTE_VALID_DAYS*DAY;
 if(validUntil<now-DAY||validUntil>now+366*DAY)throw new ManualOrderError("تاريخ صلاحية العرض غير صحيح");
 const status=body.status==="sent"?"sent":"draft";
 return {items,subtotal,shipping,discount,total,validUntil,notes:clean(body.notes,1000),status};
}

function toQuote(row:Row,now=Date.now()):Quote{
 let items:QuoteLine[]=[];try{items=JSON.parse(String(row.items_json||"[]"))}catch{}
 const money=(value:unknown)=>Number(value||0)/100;
 const saved=String(row.status) as Quote["status"];
 const status=saved!=="converted"&&Number(row.valid_until)<now?"expired":saved;
 return {id:Number(row.id),quoteNumber:Number(row.quote_number),status,validUntil:Number(row.valid_until),shipping:money(row.shipping_agorot),discount:money(row.discount_agorot),subtotal:money(row.subtotal_agorot),total:money(row.total_agorot),notes:String(row.notes||""),
  items:items.map(item=>({...item,unitPrice:item.unitPrice/100})),orderId:row.order_id==null?null:Number(row.order_id),orderNumber:row.order_number==null?null:Number(row.order_number),createdAt:Number(row.created_at),updatedAt:Number(row.updated_at)};
}

export async function listQuotes(db:QuoteDb){
 await ensureQuotesSchema(db);
 const rows=await db.prepare("SELECT * FROM price_quotes WHERE deleted_at IS NULL ORDER BY quote_number DESC LIMIT 500").all<Row>();
 return rows.results.map(row=>toQuote(row));
}

async function readQuote(db:QuoteDb,id:number){const row=await db.prepare("SELECT * FROM price_quotes WHERE id=? AND deleted_at IS NULL").bind(id).first<Row>();if(!row)throw new ManualOrderError("العرض مش موجود",404);return row}

export async function saveQuote(db:QuoteDb,body:Row,id?:number){
 await ensureQuotesSchema(db);
 const input=quoteInput(body),now=Date.now(),itemsJson=JSON.stringify(input.items);
 if(id){
  const row=await readQuote(db,id);if(String(row.status)==="converted")throw new ManualOrderError("العرض صار طلب، ما بينفع يتعدّل",409);
  await db.prepare("UPDATE price_quotes SET status=?,valid_until=?,shipping_agorot=?,discount_agorot=?,subtotal_agorot=?,total_agorot=?,notes=?,items_json=?,updated_at=? WHERE id=? AND status!='converted'").bind(input.status,input.validUntil,input.shipping,input.discount,input.subtotal,input.total,input.notes,itemsJson,now,id).run();
  return toQuote(await readQuote(db,id));
 }
 // The number is taken inside the insert, so two quotes saved at the same moment never share one.
 for(let attempt=0;attempt<3;attempt++){
  try{
   const result=await db.prepare("INSERT INTO price_quotes (quote_number,status,valid_until,shipping_agorot,discount_agorot,subtotal_agorot,total_agorot,notes,items_json,created_at,updated_at) SELECT COALESCE(MAX(quote_number),0)+1,?,?,?,?,?,?,?,?,?,? FROM price_quotes").bind(input.status,input.validUntil,input.shipping,input.discount,input.subtotal,input.total,input.notes,itemsJson,now,now).run();
   return toQuote(await readQuote(db,Number(result.meta?.last_row_id)));
  }catch(error){if(attempt===2||!/UNIQUE/i.test(String(error)))throw error}
 }
 throw new Error("unreachable");
}

export async function deleteQuote(db:QuoteDb,id:number){await ensureQuotesSchema(db);await readQuote(db,id);await db.prepare("UPDATE price_quotes SET deleted_at=?,updated_at=? WHERE id=?").bind(Date.now(),Date.now(),id).run();return {ok:true}}

/** Turns a quote into a manual order with the customer details typed now. A second click returns the same order. */
export async function convertQuote(db:QuoteDb,id:number,customer:Row,inventoryEnabled=true){
 await ensureQuotesSchema(db);
 const row=await readQuote(db,id);
 if(row.order_id!=null)return {ok:true,quote:toQuote(row),orderId:Number(row.order_id),orderNumber:Number(row.order_number),duplicate:true};
 const quote=toQuote(row);
 // Claim the quote first so a double click cannot make two orders; the claim is released if the order fails.
 const claim=await db.prepare("UPDATE price_quotes SET status='converting',updated_at=? WHERE id=? AND order_id IS NULL AND status!='converting'").bind(Date.now(),id).run() as {meta?:{changes?:number}};
 if(claim.meta?.changes===0)throw new ManualOrderError("العرض عم يتحوّل لطلب هلأ؛ حدّث الصفحة بعد لحظة",409);
 const release=()=>db.prepare("UPDATE price_quotes SET status=? WHERE id=? AND status='converting'").bind(String(row.status),id).run();
 let order:{id:number;orderNumber:number};
 try{order=await createManualOrder(db,{
  customerName:customer.customerName,phone:customer.phone,city:customer.city,address:customer.address,channel:customer.channel||"whatsapp",
  notes:[`من عرض السعر #${quote.quoteNumber}`,quote.notes,clean(customer.notes,500)].filter(Boolean).join(" — "),
  shipping:quote.shipping,discount:quote.discount,
  items:quote.items.map(item=>({productId:item.productId,variantId:item.variantId,productName:item.productName,quantity:item.quantity,unitPrice:item.unitPrice,customizations:{}})),
 },inventoryEnabled) as {id:number;orderNumber:number}}catch(error){await release();throw error}
 await db.prepare("UPDATE price_quotes SET status='converted',order_id=?,order_number=?,updated_at=? WHERE id=? AND order_id IS NULL").bind(order.id,order.orderNumber,Date.now(),id).run();
 return {ok:true,quote:toQuote(await readQuote(db,id)),orderId:order.id,orderNumber:order.orderNumber};
}
