// 1.10.6: a private page per order (/order/<key>). The key is long and random, so the link is the only way in;
// the page shows the customer their status, items, totals and delivery details with the phone partly hidden.
type Statement={bind(...values:unknown[]):Statement;all<T=Record<string,unknown>>():Promise<{results:T[]}>;first<T=Record<string,unknown>>():Promise<T|null>;run():Promise<unknown>};
type Database={prepare(query:string):Statement;batch(statements:Statement[]):Promise<unknown>};

export const TRACKING_SCHEMA="CREATE TABLE IF NOT EXISTS order_tracking_keys (order_id INTEGER PRIMARY KEY, tracking_key TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)";
const KEY_PATTERN=/^[A-Za-z0-9_-]{20,64}$/;
// 1.10.15: a short link (/t/<8 characters>) for sending to the customer. It only points at the long key, so
// links sent before keep working. No look-alike characters (0/O, 1/l/I), so it can be read over the phone.
export const SHORT_SCHEMA="CREATE TABLE IF NOT EXISTS order_short_links (order_id INTEGER PRIMARY KEY, short_code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)";
const SHORT_ALPHABET="23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ",SHORT_LENGTH=8;
export const SHORT_PATTERN=/^[2-9a-hjkmnp-zA-HJ-NP-Z]{8}$/;
export const validShortCode=(code:unknown):code is string=>typeof code==="string"&&SHORT_PATTERN.test(code);
/** 8 characters from 55 (about 46 bits); bytes over 220 are dropped so every character is equally likely. */
export function newShortCode(){
 let code="";
 while(code.length<SHORT_LENGTH){for(const byte of crypto.getRandomValues(new Uint8Array(16))){if(byte<220&&code.length<SHORT_LENGTH)code+=SHORT_ALPHABET[byte%55]}}
 return code;
}
export const shortOrderPath=(code:string)=>"/t/"+code;

/** 24 URL-safe characters from 18 random bytes (144 bits). */
export function newTrackingKey(){
 const bytes=crypto.getRandomValues(new Uint8Array(18));
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
export const validTrackingKey=(key:unknown):key is string=>typeof key==="string"&&KEY_PATTERN.test(key);

const schemaReady=new WeakMap<object,Promise<unknown>>();
export async function ensureTrackingSchema(db:Database){
 let ready=schemaReady.get(db);
 if(!ready){ready=db.batch([db.prepare(TRACKING_SCHEMA),db.prepare(SHORT_SCHEMA)]).catch(error=>{schemaReady.delete(db);throw error});schemaReady.set(db,ready)}
 await ready;
}

/** Keys for every order, making the missing ones (orders from before 1.10.6) on the way. */
export async function trackingKeys(db:Database,now=Date.now()):Promise<Map<number,string>>{
 await ensureTrackingSchema(db);
 const missing=(await db.prepare("SELECT o.id FROM orders o LEFT JOIN order_tracking_keys k ON k.order_id=o.id WHERE k.order_id IS NULL").all<{id:number}>()).results;
 for(let i=0;i<missing.length;i+=50)await db.batch(missing.slice(i,i+50).map(row=>db.prepare("INSERT OR IGNORE INTO order_tracking_keys(order_id,tracking_key,created_at) VALUES (?,?,?)").bind(Number(row.id),newTrackingKey(),now)));
 const rows=(await db.prepare("SELECT order_id,tracking_key FROM order_tracking_keys").all<{order_id:number;tracking_key:string}>()).results;
 return new Map(rows.map(row=>[Number(row.order_id),String(row.tracking_key)]));
}

/** Short codes for every order, making the missing ones on the way (a rare clash is simply made again next time). */
export async function shortCodes(db:Database,now=Date.now()):Promise<Map<number,string>>{
 await ensureTrackingSchema(db);
 const missing=(await db.prepare("SELECT o.id FROM orders o LEFT JOIN order_short_links s ON s.order_id=o.id WHERE s.order_id IS NULL").all<{id:number}>()).results;
 for(let i=0;i<missing.length;i+=50)await db.batch(missing.slice(i,i+50).map(row=>db.prepare("INSERT OR IGNORE INTO order_short_links(order_id,short_code,created_at) VALUES (?,?,?)").bind(Number(row.id),newShortCode(),now)));
 const rows=(await db.prepare("SELECT order_id,short_code FROM order_short_links").all<{order_id:number;short_code:string}>()).results;
 return new Map(rows.map(row=>[Number(row.order_id),String(row.short_code)]));
}

/** The long key behind a short code, or null when it is unknown or the order was deleted. */
export async function keyForShortCode(db:Database,code:unknown):Promise<string|null>{
 if(!validShortCode(code))return null;
 await ensureTrackingSchema(db);
 const row=await db.prepare("SELECT k.tracking_key FROM order_short_links s JOIN order_tracking_keys k ON k.order_id=s.order_id JOIN orders o ON o.id=s.order_id WHERE s.short_code=? AND o.deleted_at IS NULL").bind(code).first<{tracking_key:string}>();
 return row?String(row.tracking_key):null;
}

/** 0595774478 → 059•••4478; short numbers keep only the last two digits. */
export function maskPhone(value:unknown){
 const digits=String(value||"").replace(/\D/g,"");
 if(!digits)return "";
 if(digits.length<7)return "•".repeat(Math.max(0,digits.length-2))+digits.slice(-2);
 return digits.slice(0,3)+"•••"+digits.slice(-4);
}

export type OrderPage={
 orderNumber:number;status:string;createdAt:number;paymentMethod:string;
 customerName:string;city:string;address:string;phone:string;notes:string;shortPath:string;
 subtotal:number;discount:number;shipping:number;total:number;
 fees:Array<{label:string;amount:number}>;
 items:Array<{name:string;variant:string;qty:number;unitPrice:number;total:number;image:string;productId:number|null;details:Array<{label:string;value:string}>}>;
};

const money=(agorot:unknown)=>Number(agorot||0)/100;
function details(json:unknown){
 try{const value=JSON.parse(String(json||"{}"));if(!value||typeof value!=="object"||Array.isArray(value))return [];
  return Object.entries(value as Record<string,unknown>).map(([label,text])=>({label:String(label).slice(0,80),value:String(text??"").slice(0,500)})).filter(item=>item.value.trim())}
 catch{return []}
}

/** The customer-facing view of one order, or null when the key is unknown or the order was deleted. */
export async function readOrderPage(db:Database,key:unknown):Promise<OrderPage|null>{
 if(!validTrackingKey(key))return null;
 await ensureTrackingSchema(db);
 const order=await db.prepare("SELECT o.* FROM order_tracking_keys k JOIN orders o ON o.id=k.order_id WHERE k.tracking_key=? AND o.deleted_at IS NULL").bind(key).first<Record<string,unknown>>();
 if(!order)return null;
 const id=Number(order.id);
 // 1.10.15: the page shares its short link; an order from before gets one the first time it is opened.
 await db.prepare("INSERT OR IGNORE INTO order_short_links(order_id,short_code,created_at) VALUES (?,?,?)").bind(id,newShortCode(),Date.now()).run();
 const short=await db.prepare("SELECT short_code FROM order_short_links WHERE order_id=?").bind(id).first<{short_code:string}>();
 const items=(await db.prepare("SELECT product_id,variant_id,product_name,variant_label,customization_json,quantity,unit_price_agorot,line_total_agorot FROM order_items WHERE order_id=? ORDER BY id").bind(id).all()).results;
 let fees:Array<Record<string,unknown>>=[];
 try{fees=(await db.prepare("SELECT label,amount_agorot FROM order_extra_fees WHERE order_id=? ORDER BY id").bind(id).all()).results}catch{fees=[]}
 const productIds=[...new Set(items.map(item=>Number(item.product_id)).filter(Boolean))];
 const media=productIds.length?(await db.prepare("SELECT product_id,variant_id,url FROM product_media WHERE media_type='image' AND product_id IN (SELECT value FROM json_each(?)) ORDER BY is_primary DESC,sort_order,id").bind(JSON.stringify(productIds)).all()).results:[];
 const imageFor=(productId:number,variantId:number|null)=>String((variantId!=null&&media.find(row=>Number(row.product_id)===productId&&Number(row.variant_id)===variantId)?.url)||media.find(row=>Number(row.product_id)===productId&&row.variant_id==null)?.url||media.find(row=>Number(row.product_id)===productId)?.url||"");
 return {
  orderNumber:Number(order.order_number),status:String(order.status||"new"),createdAt:Number(order.created_at||0),paymentMethod:String(order.payment_method||"cash_on_delivery"),
  customerName:String(order.customer_name||""),city:String(order.city||""),address:String(order.address||""),phone:maskPhone(order.phone),notes:String(order.notes||""),shortPath:short?shortOrderPath(String(short.short_code)):"",
  subtotal:money(order.subtotal_agorot),discount:money(order.discount_agorot),shipping:money(order.shipping_agorot),total:money(order.total_agorot),
  fees:fees.map(fee=>({label:String(fee.label||""),amount:money(fee.amount_agorot)})),
  items:items.map(item=>{const productId=item.product_id==null?null:Number(item.product_id),variantId=item.variant_id==null?null:Number(item.variant_id);return {name:String(item.product_name||""),variant:String(item.variant_label||""),qty:Number(item.quantity||1),unitPrice:money(item.unit_price_agorot),total:money(item.line_total_agorot),image:productId?imageFor(productId,variantId):"",productId,details:details(item.customization_json)}}),
 };
}
