const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{DatabaseSync}=require("node:sqlite"),{pathToFileURL}=require("node:url");

// 1.10.6: the customer's private order page.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"order-page-"));
const strip=(from,to)=>fs.writeFileSync(path.join(dir,to),stripTypeScriptTypes(fs.readFileSync(from,"utf8"),{mode:"transform"}));
strip("worker/order-page.ts","worker.mjs");strip("shared/order-status.ts","status.mjs");
const worker=import(pathToFileURL(path.join(dir,"worker.mjs")).href),status=import(pathToFileURL(path.join(dir,"status.mjs")).href);

function database(){
 const sql=new DatabaseSync(":memory:");
 sql.exec(`CREATE TABLE orders (id INTEGER PRIMARY KEY, order_number INTEGER, status TEXT, customer_name TEXT, phone TEXT, address TEXT, city TEXT, subtotal_agorot INTEGER, shipping_agorot INTEGER, discount_agorot INTEGER, total_agorot INTEGER, payment_method TEXT, notes TEXT, deleted_at INTEGER, created_at INTEGER);
 CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, variant_id INTEGER, product_name TEXT, variant_label TEXT, customization_json TEXT, quantity INTEGER, unit_price_agorot INTEGER, line_total_agorot INTEGER);
 CREATE TABLE order_extra_fees (id INTEGER PRIMARY KEY, order_id INTEGER, label TEXT, amount_agorot INTEGER);
 CREATE TABLE product_media (id INTEGER PRIMARY KEY, product_id INTEGER, variant_id INTEGER, media_type TEXT, url TEXT, sort_order INTEGER, is_primary INTEGER);
 INSERT INTO orders VALUES (1,1001,'preparing','Test Customer','0595774478','Street 1','Hebron',10200,2000,500,11700,'cash_on_delivery','after 4',NULL,1796300000000);
 INSERT INTO orders VALUES (2,1002,'new','Other','0590000000','x','y',100,0,0,100,'cash_on_delivery','',NULL,1);
 INSERT INTO orders VALUES (3,1003,'new','Deleted','0590000000','x','y',100,0,0,100,'cash_on_delivery','',5,1);
 INSERT INTO order_items VALUES (1,1,7,70,'Tray','37x25','{"الاسم":"منار","empty":""}',2,4000,8000);
 INSERT INTO order_items VALUES (2,1,8,NULL,'Burner',NULL,NULL,1,2200,2200);
 INSERT INTO order_extra_fees VALUES (1,1,'Gift wrap',500);
 INSERT INTO product_media VALUES (1,7,NULL,'image','/media/tray.webp',0,1),(2,7,70,'image','/media/tray-37.webp',0,1),(3,8,NULL,'image','/media/burner.webp',0,1);`);
 const statement=query=>({query,values:[],bind(...values){this.values=values;return this},async all(){return {results:sql.prepare(query).all(...this.values)}},async first(){return sql.prepare(query).get(...this.values)??null},async run(){return sql.prepare(query).run(...this.values)}});
 return {sql,prepare:statement,async batch(list){sql.exec("BEGIN");try{for(const s of list)sql.prepare(s.query).run(...s.values);sql.exec("COMMIT")}catch(error){sql.exec("ROLLBACK");throw error}}};
}

test("keys are long, URL-safe and different every time",async()=>{
 const {newTrackingKey,validTrackingKey}=await worker;
 const keys=new Set(Array.from({length:500},()=>newTrackingKey()));
 assert.equal(keys.size,500);
 for(const key of keys){assert.match(key,/^[A-Za-z0-9_-]{24}$/);assert.ok(validTrackingKey(key))}
 for(const bad of ["","1001","../../etc","a".repeat(19),"a b".repeat(10),null,42])assert.equal(validTrackingKey(bad),false);
});

test("the phone is partly hidden",async()=>{
 const {maskPhone}=await worker;
 assert.equal(maskPhone("0595774478"),"059•••4478");
 assert.equal(maskPhone("+972 59-577-4478"),"972•••4478");
 assert.equal(maskPhone("12345"),"•••45");
 assert.equal(maskPhone(""),"");
});

test("old orders get keys once; keys never change afterwards",async()=>{
 const {trackingKeys}=await worker,db=database();
 const first=await trackingKeys(db),second=await trackingKeys(db);
 assert.equal(first.size,3);
 assert.deepEqual([...second],[...first]);
});

test("the page shows the order with images, totals and a hidden phone; unknown, invalid and deleted keys show nothing",async()=>{
 const {trackingKeys,readOrderPage}=await worker,db=database();
 const keys=await trackingKeys(db);
 const page=await readOrderPage(db,keys.get(1));
 assert.equal(page.orderNumber,1001);
 assert.equal(page.status,"preparing");
 assert.equal(page.phone,"059•••4478");
 assert.equal(JSON.stringify(page).includes("0595774478"),false,"full phone never leaves the server");
 assert.deepEqual([page.subtotal,page.shipping,page.discount,page.total],[102,20,5,117]);
 assert.deepEqual(page.fees,[{label:"Gift wrap",amount:5}]);
 assert.deepEqual(page.items.map(item=>[item.name,item.variant,item.qty,item.total,item.image]),[["Tray","37x25",2,80,"/media/tray-37.webp"],["Burner","",1,22,"/media/burner.webp"]]);
 assert.deepEqual(page.items[0].details,[{label:"الاسم",value:"منار"}]);
 assert.equal(await readOrderPage(db,keys.get(3)),null,"deleted order");
 assert.equal(await readOrderPage(db,"A".repeat(24)),null,"unknown key");
 assert.equal(await readOrderPage(db,"1001"),null,"order number is not a key");
});

test("status steps",async()=>{
 const {ORDER_STEPS,orderStep}=await status;
 assert.deepEqual([...ORDER_STEPS],["new","confirmed","preparing","shipped","delivered"]);
 assert.deepEqual(["new","confirmed","processing","preparing","shipped","delivered","completed","cancelled","unknown"].map(orderStep),[0,1,2,2,3,4,4,-1,0]);
});

test("new orders get a key in the same batch, and the page stays private",()=>{
 const index=fs.readFileSync("worker/index.ts","utf8");
 assert.match(index,/INSERT INTO order_tracking_keys\(order_id,tracking_key,created_at\) VALUES \(\$\{orderIdQuery\},\?,\?\)/);
 assert.match(index,/orderNumber:number,trackingKey,/);
 assert.match(index,/privateOrderPage\?"":await readTrackingHead/,"no analytics or pixel scripts on order pages");
 assert.match(index,/"referrer-policy","no-referrer"/);
 assert.match(index,/url\.pathname\.startsWith\("\/order\/"\)\)\{robots="noindex,nofollow"/);
 const analytics=fs.readFileSync("app/analytics.ts","utf8");
 assert.match(analytics,/startsWith\("\/order\/"\)\?"\/order"/,"internal analytics records /order without the key");
 assert.match(analytics,/if \(pathname\.startsWith\("\/order\/"\)\) \{ recordInternalEvent\("page_view",\{route:"\/order"\}\); return; \}/);
});

test("baseline and migration create the keys table like the worker does",()=>{
 const migration=fs.readFileSync("drizzle/0040_order_tracking_keys.sql","utf8").replace(/\s+/g," ").trim();
 const baseline=fs.readFileSync("db/store-baseline.sql","utf8").replace(/\r/g,"");
 assert.ok(baseline.replace(/\s+/g," ").includes(migration));
 assert.ok(baseline.includes("INSERT INTO d1_migrations(name) VALUES('0040_order_tracking_keys.sql');"));
 const schema=fs.readFileSync("worker/order-page.ts","utf8").match(/TRACKING_SCHEMA="([^"]+)"/)[1];
 const norm=s=>s.replace(/\s+/g," ").replace(/ ?([(),]) ?/g,"$1").replace(/;$/,"").trim();
 assert.equal(norm(schema),norm(migration));
});
