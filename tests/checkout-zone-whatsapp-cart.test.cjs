const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module"),{DatabaseSync}=require("node:sqlite");
const read=file=>fs.readFileSync(file,"utf8").replace(/\r\n/g,"\n");
const load=file=>import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read(file),{mode:"transform"})).toString("base64"));
const cart=load("shared/cart-whatsapp.ts"),moneyModule=load("shared/money.ts"),defaults=load("shared/ui-message-defaults.ts"),analytics=load("worker/marketing-analytics.ts");
async function tools(language="AR",tag="ar"){
 const {uiMessageDefaults}=await defaults,{formatMoney}=await moneyModule;
 return [(key,values={})=>{assert.ok(uiMessageDefaults[key],key);return uiMessageDefaults[key][language].replace(/\{(\w+)\}/g,(_,name)=>String(values[name]))},amount=>formatMoney(amount,{currency:"ILS",digits:"latn"},tag)];
}
const sugar={name:"سكريه حجر",option:"الحجم الوسط 16.5*16.5*17 سم",itemNumber:5120,qty:1,price:35};

test("1.13.4: a one-item cart gives the agreed WhatsApp message",async()=>{
 const {cartWhatsappText}=await cart,[t,money]=await tools();
 assert.equal(cartWhatsappText({number:"1",storeName:"ركن هوم",lines:[sugar],total:35},t,money),
`مرحبا، بدي أطلب من ركن هوم:

1) سكريه حجر
الخيار: الحجم الوسط 16.5*16.5*17 سم
رقم الصنف: #5120
الكمية: 1
السعر: 35 ₪

مجموع المنتجات: 35 ₪ (بدون التوصيل)
منطقة التوصيل:`);
});

test("1.13.4: a 15-item cart, notes and a discount code all survive the link",async()=>{
 const {cartWhatsappLink,cartWhatsappText}=await cart,[t,money]=await tools();
 const lines=Array.from({length:15},(_,index)=>({...sugar,name:`صنف ${index+1} & طقم 50%`,itemNumber:5000+index,qty:2}));
 lines[3]={...lines[3],notes:"لون ذهبي\nوتغليف هدية",customizations:{"الاسم":"سارة","فارغ":" "}};
 const input={number:"HTTPS://wa.me/+972595774478",storeName:"ركن هوم",lines,code:"HOME10",discount:105,total:945},link=cartWhatsappLink(input,t,money);
 assert.ok(link.startsWith("https://wa.me/972595774478?text="));
 const text=new URL(link).searchParams.get("text");
 assert.equal(text,cartWhatsappText(input,t,money));
 for(let index=0;index<15;index++)assert.ok(text.includes(`${index+1}) صنف ${index+1} & طقم 50%`)&&text.includes(`#${5000+index}`));
 for(const part of ["ملاحظة: لون ذهبي\nوتغليف هدية","الاسم: سارة","35 ₪ × 2 = 70 ₪","كود الخصم: HOME10","105 ₪","مجموع المنتجات: 945 ₪"])assert.ok(text.includes(part),part);
 assert.ok(!text.includes("فارغ")&&!text.includes("/product/"));
});

test("1.13.4: no link for an empty cart or a store without a number, and English and Hebrew work",async()=>{
 const {cartWhatsappLink,cartWhatsappText}=await cart,[t,money]=await tools();
 assert.equal(cartWhatsappLink({number:"972",storeName:"x",lines:[],total:0},t,money),"");
 assert.equal(cartWhatsappLink({number:"",storeName:"x",lines:[sugar],total:35},t,money),"");
 for(const [language,tag,word] of [["EN","en","Item number: #5120"],["HE","he","מספר פריט: #5120"]])
  assert.ok(cartWhatsappText({number:"1",storeName:"x",lines:[sugar],total:35},...(await tools(language,tag))).includes(word));
});

test("1.13.4: a WhatsApp tap is stored as whatsapp_cart with the cart value, never as a purchase",async()=>{
 const {recordMarketingEvent}=await analytics,sql=new DatabaseSync(":memory:");sql.exec(read("drizzle/0028_internal_marketing_analytics.sql"));
 sql.exec("CREATE TABLE IF NOT EXISTS marketing_search_terms(occurred_at INTEGER)");
 const db={prepare(query){const s={v:[],bind(...v){s.v=v;return s},async first(){return sql.prepare(query).get(...s.v)??null},async all(){return {results:sql.prepare(query).all(...s.v)}},async run(){return sql.prepare(query).run(...s.v)}};return s}};
 const response=await recordMarketingEvent(new Request("https://shop.test/api/analytics/event",{method:"POST",headers:{origin:"https://shop.test"},body:JSON.stringify({visitorId:"a".repeat(20),event:"whatsapp_cart",route:"/",value:35,quantity:1,items:[]})}),db);
 assert.equal(response.status,200);
 assert.deepEqual(sql.prepare("SELECT event_name,value_agorot,quantity,order_number FROM marketing_events").all().map(row=>({...row})),[{event_name:"whatsapp_cart",value_agorot:3500,quantity:1,order_number:null}]);
 const tracker=read("app/analytics.ts").match(/export function trackWhatsappCart[^\n]*/)[0];
 assert.match(tracker,/recordInternalEvent\("whatsapp_cart"/);assert.doesNotMatch(tracker,/fbq|gtag|purchase/);
});

test("1.13.4: the cart button is a plain link that keeps the cart and creates no order",()=>{
 const overlay=read("app/components/ShoppingOverlay.tsx"),link=overlay.match(/<a className="cartWhatsapp"[^\n]*?<\/a>/)[0];
 assert.match(link,/href=\{whatsappCart\}/);assert.doesNotMatch(link,/saveCart|setCart|preventDefault|window\.open|api\/orders|target=/);
 assert.ok(overlay.indexOf('className="cartCheckoutBtn"')<overlay.indexOf('className="cartWhatsapp"'));
});

test("1.13.4: no delivery area is ever preselected and the server refuses an order without one",()=>{
 const checkout=read("app/components/CheckoutModal.tsx"),worker=read("worker/index.ts");
 assert.doesNotMatch(checkout,/west_bank/);assert.doesNotMatch(read("app/account/AddressesPanel.tsx"),/west_bank/);assert.doesNotMatch(worker,/"west_bank"/);
 assert.match(checkout,/shippingZone:"",notes:""/);assert.doesNotMatch(checkout,/shippingZone:(preferred|item|available)/);
 assert.match(checkout,/<option value="" disabled>\{t\("checkout\.zone_placeholder"\)\}<\/option>\{zones\.map/);
 const submit=checkout.slice(checkout.indexOf("const submit="));
 assert.ok(submit.indexOf("if(!zoneChosen)")>0&&submit.indexOf("if(!zoneChosen)")<submit.indexOf('fetch("/api/orders"'));
 assert.match(submit,/scrollIntoView/);
 const order=worker.slice(worker.indexOf("async function createOrder"));
 assert.ok(order.indexOf("if(!zone)return")>0&&order.indexOf("if(!zone)return")<order.indexOf("INSERT INTO orders"));
 assert.match(order,/WHERE code=\? AND active=1"\)\.bind\(zone\)[^\n]*\n\s*if\(!shippingRow\)return/);
});
