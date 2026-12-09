const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {DatabaseSync}=require("node:sqlite");

// 1.10.17: the product page shows how many pieces were sold, counted from the orders.
const index=fs.readFileSync("worker/index.ts","utf8");

test("the count leaves out cancelled and deleted orders and adds up quantities",()=>{
 const sql=index.match(/const SOLD_COUNT_SQL = "([^"]+)";/)[1];
 const db=new DatabaseSync(":memory:");
 db.exec(`CREATE TABLE orders (id INTEGER PRIMARY KEY, status TEXT, deleted_at INTEGER);
 CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, quantity INTEGER);
 INSERT INTO orders VALUES (1,'new',NULL),(2,'delivered',NULL),(3,'cancelled',NULL),(4,'delivered',5);
 INSERT INTO order_items VALUES (1,1,7,2),(2,2,7,3),(3,3,7,10),(4,4,7,10),(5,2,8,1);`);
 assert.equal(db.prepare(sql).get(7).sold,5);
 assert.equal(db.prepare(sql).get(8).sold,1);
 assert.equal(db.prepare(sql).get(9).sold,0);
});

test("only the product view gets the count, on its own product",()=>{
 assert.match(index,/case "product": \{\n?\r?\n?\s*result = productView\(data, Number\(request\.arg\)\);/);
 assert.match(index,/p\.id === main\.id \? \{ \.\.\.p, soldCount: Number\(sold\?\.sold \|\| 0\) \} : p/);
});

test("the page shows the line under the price only when something was sold, in every language",()=>{
 const page=fs.readFileSync("app/product/[id]/page.tsx","utf8");
 assert.match(page,/\{Number\(product\.soldCount\)>0&&<p className="detailSoldCount">/);
 const texts=fs.readFileSync("shared/ui-message-defaults.ts","utf8");
 assert.match(texts,/"product\.sold_count": \{AR: "انباع منه \{count\} قطعة", EN: "\{count\} sold", HE: "[^"]+\{count\}[^"]*"\}/);
 assert.match(texts,/"product\.sold_one": \{AR: "[^"]+", EN: "1 sold", HE: "[^"]+"\}/);
 assert.match(fs.readFileSync("app/product-buybox.css","utf8"),/\.detailSoldCount\{/);
});
