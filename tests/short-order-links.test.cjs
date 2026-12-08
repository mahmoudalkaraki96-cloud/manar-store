const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{DatabaseSync}=require("node:sqlite"),{pathToFileURL}=require("node:url");

// 1.10.15: a short order link (/t/<8>) for the customer, copied from the orders list and shown after checkout.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"short-links-"));
fs.writeFileSync(path.join(dir,"worker.mjs"),stripTypeScriptTypes(fs.readFileSync("worker/order-page.ts","utf8"),{mode:"transform"}));
const worker=import(pathToFileURL(path.join(dir,"worker.mjs")).href);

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

test("short codes are 8 readable characters and different every time",async()=>{
 const {newShortCode,validShortCode,shortOrderPath}=await worker;
 const codes=new Set(Array.from({length:2000},()=>newShortCode()));
 assert.equal(codes.size,2000);
 for(const code of codes){assert.match(code,/^[2-9a-km-zA-HJ-NP-Z]{8}$/);assert.doesNotMatch(code,/[01lIO]/);assert.ok(validShortCode(code))}
 for(const bad of ["","1001","abcdefg","abcdefghj","abcd0fgh","../../x1",null,42])assert.equal(validShortCode(bad),false,String(bad));
 assert.equal(shortOrderPath("Ab3dEf7h"),"/t/Ab3dEf7h");
});

test("every order gets one short code that leads to its long key; deleted orders lead nowhere",async()=>{
 const {trackingKeys,shortCodes,keyForShortCode,readOrderPage}=await worker;
 const db=database(),keys=await trackingKeys(db),codes=await shortCodes(db);
 assert.equal(codes.size,3);
 assert.deepEqual(await shortCodes(db),codes,"stable");
 assert.equal(await keyForShortCode(db,codes.get(1)),keys.get(1));
 assert.equal(await keyForShortCode(db,codes.get(3)),null,"deleted order");
 assert.equal(await keyForShortCode(db,"Zz9Zz9Zz"),null,"unknown");
 assert.equal(await keyForShortCode(db,keys.get(1)),null,"a long key is not a short code");
 const page=await readOrderPage(db,keys.get(1));
 assert.equal(page.shortPath,"/t/"+codes.get(1));
});

test("the order page of an order with no short code yet makes one",async()=>{
 const {trackingKeys,readOrderPage,shortCodes}=await worker;
 const db=database(),keys=await trackingKeys(db);
 db.sql.exec("DELETE FROM order_short_links");
 const page=await readOrderPage(db,keys.get(2));
 assert.match(page.shortPath,/^\/t\/[2-9a-km-zA-HJ-NP-Z]{8}$/);
 assert.equal((await shortCodes(db)).size,3);
});

test("worker: checkout stores the code in the same batch, /t/ redirects privately, admin sends the short link",()=>{
 const index=fs.readFileSync("worker/index.ts","utf8");
 assert.match(index,/INSERT INTO order_short_links\(order_id,short_code,created_at\) VALUES \(\$\{orderIdQuery\},\?,\?\)/);
 assert.match(index,/shortUrl:new URL\(request\.url\)\.origin\+shortOrderPath\(shortCode\)/);
 assert.ok(index.includes(String.raw`url.pathname.match(/^\/t\/([^/]{1,16})\/?$/)`),"short link route");
 assert.match(index,/location:key\?"\/order\/"\+key:"\/track-order"/);
 assert.match(index,/trackingUrl:codes\.has\(order\.id\)\?origin\+shortOrderPath/);
 const migration=fs.readFileSync("drizzle/0041_order_short_links.sql","utf8").replace(/\s+/g," ").trim();
 const baseline=fs.readFileSync("db/store-baseline.sql","utf8").replace(/\r/g,"");
 assert.ok(baseline.replace(/\s+/g," ").includes(migration));
 assert.ok(baseline.includes("INSERT INTO d1_migrations(name) VALUES('0041_order_short_links.sql');"));
 const schema=fs.readFileSync("worker/order-page.ts","utf8").match(/SHORT_SCHEMA="([^"]+)"/)[1];
 const norm=s=>s.replace(/\s+/g," ").replace(/ ?([(),]) ?/g,"$1").replace(/;$/,"").trim();
 assert.equal(norm(schema),norm(migration));
});

test("admin: copy button on each order row; the WhatsApp text has no customer name",()=>{
 const panel=fs.readFileSync("app/admin/OrdersPanel.tsx","utf8");
 assert.match(panel,/className=\{"orderRowCopyLink"/);
 assert.match(panel,/event\.stopPropagation\(\);void copyTrackingLink\(order\.trackingUrl\|\|"",order\.id\)/);
 assert.doesNotMatch(panel,/مرحبا \$\{order\.customerName/);
});

test("storefront: the success screen shows the short link with a copy button; the order page copies the short link",()=>{
 const overlay=fs.readFileSync("app/components/ShoppingOverlay.tsx","utf8");
 assert.match(overlay,/onSuccess=\{\(number,trackingKey,shortUrl\)=>\{setCompletedLink\(shortUrl\|\|""\)/);
 assert.match(overlay,/className="checkoutOrderLink"/);
 assert.match(fs.readFileSync("app/components/CheckoutModal.tsx","utf8"),/onSuccess\(body\.orderNumber,body\.trackingKey,body\.shortUrl\)/);
 assert.match(fs.readFileSync("app/order/[key]/page.tsx","utf8"),/order\.shortPath\?window\.location\.origin\+order\.shortPath/);
});
