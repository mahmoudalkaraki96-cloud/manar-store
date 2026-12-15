const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const {DatabaseSync}=require("node:sqlite");

// 1.12.2: the admin can change the customer's name, phone, city, address and notes on an order.
const modulePromise=import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(fs.readFileSync("worker/order-edit.ts","utf8"),{mode:"transform"})).toString("base64"));
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec(`CREATE TABLE orders(id INTEGER PRIMARY KEY,order_number INTEGER,status TEXT,customer_name TEXT,phone TEXT,city TEXT,address TEXT,notes TEXT,subtotal_agorot INTEGER,shipping_agorot INTEGER,discount_agorot INTEGER,total_agorot INTEGER,updated_at INTEGER,deleted_at INTEGER);
 CREATE TABLE products(id INTEGER PRIMARY KEY,item_number INTEGER,name TEXT,stock_quantity INTEGER,order_count INTEGER,updated_at INTEGER,deleted_at INTEGER);
 CREATE TABLE product_variants(id INTEGER PRIMARY KEY,product_id INTEGER,active INTEGER,stock_quantity INTEGER,updated_at INTEGER);
 CREATE TABLE order_items(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER,product_id INTEGER,variant_id INTEGER,item_number INTEGER,product_name TEXT,variant_label TEXT,customization_json TEXT,notes TEXT,quantity INTEGER,unit_price_agorot INTEGER,line_total_agorot INTEGER);
 CREATE TABLE order_extra_fees(order_id INTEGER,label TEXT,amount_agorot INTEGER,created_at INTEGER);
 CREATE TABLE admin_audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id INTEGER,actor_label TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,status INTEGER NOT NULL,details TEXT NOT NULL DEFAULT '{}',created_at INTEGER NOT NULL);
 INSERT INTO orders VALUES(1,1001,'confirmed','أحمد','0591111111','رام الله','شارع 1','بدون ملاحظات',2500,0,0,2500,1,NULL);
 INSERT INTO products VALUES(1,100,'منتج',10,2,1,NULL);
 INSERT INTO order_items VALUES(1,1,1,NULL,100,'منتج',NULL,'{}',NULL,2,1250,2500);`);
 sql.exec(fs.readFileSync("drizzle/0026_admin_order_edit.sql","utf8"));
 const db={sql,beforeBatch:null,prepare(query){return {values:[],bind(...values){this.values=values;return this},async first(){return sql.prepare(query).get(...this.values)||null},async all(){return {results:sql.prepare(query).all(...this.values)}},async run(){return sql.prepare(query).run(...this.values)},query}},async batch(statements){if(this.beforeBatch){const fn=this.beforeBatch;this.beforeBatch=null;fn()}sql.exec("BEGIN IMMEDIATE");try{for(const s of statements)sql.prepare(s.query).run(...s.values);sql.exec("COMMIT")}catch(e){sql.exec("ROLLBACK");throw e}}};
 return db;
}
const row=db=>db.sql.prepare("SELECT * FROM orders WHERE id=1").get();
const audits=db=>db.sql.prepare("SELECT * FROM admin_audit_log WHERE action='order.customer_edit'").all();
const stock=db=>db.sql.prepare("SELECT stock_quantity FROM products WHERE id=1").get().stock_quantity;
const valid={customerName:"  محمد علي ",phone:"059-222-3333",city:"نابلس",address:"شارع 2، عمارة 5",notes:"اتصل قبل الوصول"};

test("customer details are saved trimmed, logged with before and after, and money and stock stay the same",async()=>{
 const {saveOrderEdit}=await modulePromise,db=fixture();
 const result=await saveOrderEdit(db,1,{editVersion:0,customer:valid});
 const order=row(db);
 assert.equal(order.customer_name,"محمد علي");assert.equal(order.phone,"059-222-3333");assert.equal(order.city,"نابلس");
 assert.equal(order.address,"شارع 2، عمارة 5");assert.equal(order.notes,"اتصل قبل الوصول");
 assert.equal(order.total_agorot,2500);assert.equal(order.status,"confirmed");assert.equal(order.edit_version,1);assert.equal(stock(db),10);
 assert.equal(result.customerChanged,true);
 const log=audits(db);assert.equal(log.length,1);
 const details=JSON.parse(log[0].details);assert.equal(details.orderNumber,1001);
 assert.deepEqual(details.changes.customerName,{from:"أحمد",to:"محمد علي"});assert.deepEqual(details.changes.city,{from:"رام الله",to:"نابلس"});
});

test("saving the same details changes nothing and writes no log",async()=>{
 const {saveOrderEdit}=await modulePromise,db=fixture();
 const result=await saveOrderEdit(db,1,{editVersion:0,customer:{customerName:"أحمد",phone:"0591111111",city:"رام الله",address:"شارع 1",notes:"بدون ملاحظات"}});
 assert.equal(result.customerChanged,false);assert.equal(audits(db).length,0);
});

test("empty notes are stored as empty",async()=>{
 const {saveOrderEdit}=await modulePromise,db=fixture();
 await saveOrderEdit(db,1,{editVersion:0,customer:{...valid,notes:"  "}});
 assert.equal(row(db).notes,null);
});

test("bad customer details are refused with the same rules as a manual order",async()=>{
 const {saveOrderEdit}=await modulePromise;
 for(const customer of [null,"x",{...valid,customerName:" "},{...valid,customerName:"x".repeat(201)},{...valid,phone:"12345"},{...valid,phone:"1".repeat(41)},{...valid,city:""},{...valid,address:""},{...valid,address:"x".repeat(501)},{...valid,notes:"x".repeat(1001)}]){
  const db=fixture();
  await assert.rejects(saveOrderEdit(db,1,{editVersion:0,customer}),e=>e.status===400);
  assert.equal(row(db).customer_name,"أحمد");assert.equal(audits(db).length,0);
 }
});

test("customer edits need the current version and roll back if the order changed meanwhile",async()=>{
 const {saveOrderEdit}=await modulePromise;
 let db=fixture();
 await assert.rejects(saveOrderEdit(db,1,{customer:valid}),e=>e.status===409);
 db=fixture();db.beforeBatch=()=>db.sql.exec("UPDATE orders SET edit_version=1");
 await assert.rejects(saveOrderEdit(db,1,{editVersion:0,customer:valid}),e=>e.status===409);
 assert.equal(row(db).customer_name,"أحمد");assert.equal(audits(db).length,0);
});

test("the order screen sends the customer details with the normal save and offers a cancel",()=>{
 const panel=fs.readFileSync("app/admin/OrdersPanel.tsx","utf8");
 assert.match(panel,/\.\.\.\(customerEdit\?\{customer:customerEdit\}:\{\}\)/);
 assert.match(panel,/تعديل بيانات الزبون<\/button>/);
 assert.match(panel,/className="orderCustomerEdit noPrint"/);
 assert.match(panel,/إلغاء تعديل البيانات/);
 assert.match(panel,/if\(!saving&&!editingItems&&!customerEdit\)setSelected\(null\)/);
});

test("the rooms footer contact buttons are no longer white on white",()=>{
 const rooms=fs.readFileSync("app/themes/rooms.css","utf8");
 assert.match(rooms,/html\[data-theme="rooms"\] \.storeFooter \.storeFooterContact \.storeFooterWhatsapp,html\[data-theme="rooms"\] \.storeFooter \.storeFooterSocials a\{background:rgb\(255 255 255\/\.12\);border:1px solid rgb\(255 255 255\/\.45\);color:#fff\}/);
});
