const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{pathToFileURL}=require("node:url"),{DatabaseSync}=require("node:sqlite");
// 1.10.14: price quotes made in the admin, without a customer; the customer is typed only when the quote becomes an order.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"quotes-"));
const strip=file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"transform"});
fs.writeFileSync(path.join(dir,"manual-order.mjs"),strip("worker/manual-order.ts"));
fs.writeFileSync(path.join(dir,"quotes.mjs"),strip("worker/quotes.ts").replace('from "./manual-order"','from "./manual-order.mjs"'));
const quotes=import(pathToFileURL(path.join(dir,"quotes.mjs")).href);
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec(`CREATE TABLE orders(id INTEGER PRIMARY KEY AUTOINCREMENT,order_number INTEGER UNIQUE,status TEXT,customer_name TEXT,phone TEXT,address TEXT,city TEXT,subtotal_agorot INTEGER,shipping_agorot INTEGER,discount_agorot INTEGER,total_agorot INTEGER,payment_method TEXT,payment_status TEXT,notes TEXT,created_at INTEGER,updated_at INTEGER,order_source TEXT,order_source_channel TEXT,inventory_committed INTEGER,customer_account_id INTEGER);
 CREATE TABLE order_items(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER,product_id INTEGER,variant_id INTEGER,item_number INTEGER,product_name TEXT,variant_label TEXT,customization_json TEXT,quantity INTEGER,unit_price_agorot INTEGER,line_total_agorot INTEGER);
 CREATE TABLE products(id INTEGER PRIMARY KEY,item_number INTEGER,name TEXT,active INTEGER,deleted_at INTEGER,stock_quantity INTEGER);
 CREATE TABLE product_variants(id INTEGER PRIMARY KEY,product_id INTEGER,active INTEGER);
 CREATE TABLE variant_option_values(variant_id INTEGER,option_value_id INTEGER);
 CREATE TABLE product_option_values(id INTEGER PRIMARY KEY,value TEXT);
 CREATE TABLE product_custom_fields(product_id INTEGER,label TEXT,max_length INTEGER,required INTEGER,sort_order INTEGER,id INTEGER);
 INSERT INTO products VALUES(1,120,'صينية',1,NULL,5);`);
 const db={
  prepare(query){let values=[];const statement={query,get values(){return values},bind(...args){values=args;return statement},async first(){return sql.prepare(query).get(...values)||null},async all(){return{results:sql.prepare(query).all(...values)}},async run(){const result=sql.prepare(query).run(...values);return{meta:{last_row_id:Number(result.lastInsertRowid),changes:Number(result.changes)}}}};return statement},
  async batch(statements){sql.exec("BEGIN IMMEDIATE");try{for(const statement of statements)sql.prepare(statement.query).run(...statement.values);sql.exec("COMMIT")}catch(error){sql.exec("ROLLBACK");throw error}}
 };
 return {sql,db};
}
const body={items:[{productId:1,itemNumber:120,productName:"صينية",variantLabel:"",imageUrl:"/a.webp",quantity:3,unitPrice:12.5},{productId:null,productName:"تغليف هدية",quantity:1,unitPrice:4}],shipping:20,discount:1.5,notes:"شامل التغليف"};
const customer={customerName:"زبون",phone:"0591234567",city:"الخليل",address:"وسط البلد",channel:"phone"};

test("saving numbers quotes 1, 2… and keeps prices and a 7-day validity; no customer needed",async()=>{
 const {saveQuote,listQuotes}=await quotes,{db}=fixture();
 const first=await saveQuote(db,body),second=await saveQuote(db,{...body,items:[body.items[0]]});
 assert.deepEqual([first.quoteNumber,second.quoteNumber],[1,2]);
 assert.equal(first.subtotal,41.5);assert.equal(first.total,60);assert.equal(first.items[0].unitPrice,12.5);
 assert.ok(Math.abs(first.validUntil-Date.now()-7*86_400_000)<5000);
 assert.equal(first.status,"draft");
 assert.deepEqual((await listQuotes(db)).map(q=>q.quoteNumber),[2,1]);
 await assert.rejects(saveQuote(db,{...body,items:[]}),/من 1/);
 await assert.rejects(saveQuote(db,{...body,discount:999}),/الإجمالي/);
});

test("a quote never touches stock; converting makes one manual order with the typed customer",async()=>{
 const {saveQuote,convertQuote}=await quotes,{db,sql}=fixture();
 const quote=await saveQuote(db,body);
 assert.equal(sql.prepare("SELECT stock_quantity FROM products WHERE id=1").get().stock_quantity,5);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM orders").get().n,0);
 await assert.rejects(convertQuote(db,quote.id,{...customer,address:""}),/العنوان/);
 assert.equal((await quotes).listQuotes&&sql.prepare("SELECT status FROM price_quotes").get().status,"draft","a failed conversion releases the quote");
 const result=await convertQuote(db,quote.id,customer);
 const order=sql.prepare("SELECT * FROM orders").get(),lines=sql.prepare("SELECT * FROM order_items ORDER BY id").all();
 assert.equal(order.customer_name,"زبون");assert.equal(order.order_source,"manual");assert.equal(order.order_source_channel,"phone");
 assert.equal(order.total_agorot,6000);assert.equal(order.inventory_committed,0);
 assert.match(order.notes,/من عرض السعر #1/);
 assert.deepEqual(lines.map(l=>[l.product_name,l.quantity,l.unit_price_agorot]),[["صينية",3,1250],["تغليف هدية",1,400]]);
 assert.equal(result.quote.status,"converted");assert.equal(result.quote.orderNumber,order.order_number);
 const again=await convertQuote(db,quote.id,customer);
 assert.equal(again.duplicate,true);assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM orders").get().n,1,"second click: same order");
 await assert.rejects(saveQuote(db,body,quote.id),/صار طلب/);
});

test("expired quotes show as expired; deleted quotes leave the list",async()=>{
 const {saveQuote,listQuotes,deleteQuote}=await quotes,{db,sql}=fixture();
 const quote=await saveQuote(db,body);
 sql.prepare("UPDATE price_quotes SET valid_until=? WHERE id=?").run(Date.now()-1000,quote.id);
 assert.equal((await listQuotes(db))[0].status,"expired");
 await deleteQuote(db,quote.id);
 assert.equal((await listQuotes(db)).length,0);
});

test("admin: tab, menu, permissions, routes, PDF and WhatsApp",()=>{
 const read=f=>fs.readFileSync(f,"utf8");
 assert.match(read("app/admin/AdminNav.tsx"),/items:\["نظرة عامة","الطلبات","عروض الأسعار","الزبائن"\]/);
 assert.match(read("shared/admin-permissions.ts"),/'عروض الأسعار':'orders\.read'/);
 assert.match(read("app/admin/page.tsx"),/\{tab==="عروض الأسعار"&&<QuotesPanel products=\{data\.products\}\/>\}/);
 const index=read("worker/index.ts");
 assert.match(index,/url\.pathname==="\/api\/admin\/orders\/quotes"/);
 assert.ok(index.indexOf('"/api/admin/orders/quotes"')<index.indexOf('request.method==="POST"&&url.pathname==="/api/admin/orders"'));
 const panel=read("app/admin/QuotesPanel.tsx");
 assert.match(panel,/downloadOrderPdf\(sheetRef\.current,saved\.quoteNumber,false,`quote-\$\{saved\.quoteNumber\}\.pdf`\)/);
 assert.match(panel,/https:\/\/wa\.me\/\?text=/);
 assert.match(read("app/admin/order-pdf.ts"),/link\.download=fileName\|\|/);
});
