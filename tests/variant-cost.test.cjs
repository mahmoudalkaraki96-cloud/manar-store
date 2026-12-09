const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {DatabaseSync}=require("node:sqlite");

// 1.10.16: every variant has its own purchase price; saving a product keeps its variants (ids, costs, order links).
const index=fs.readFileSync("worker/index.ts","utf8");
const sqlOf=pattern=>{const match=index.match(pattern);assert.ok(match,String(pattern));return match[1]};

test("the admin catalog reads each variant's cost; the storefront never gets it",()=>{
 assert.match(index,/SELECT id, product_id, sku, price_agorot, wholesale_price_agorot, purchase_price_agorot, stock_quantity, active FROM product_variants/);
 assert.match(index,/\.\.\.\(includeInactive\?\{purchasePrice: amount\(variant\.purchase_price_agorot as number \| null\)\}:\{\}\)/);
 assert.match(fs.readFileSync("worker/catalog-views.ts","utf8"),/delete item\.wholesale;delete item\.purchasePrice;/);
});

test("saving no longer deletes all variants; ids are reused only for the product's own variants",()=>{
 const save=index.slice(index.indexOf("async function saveProduct("),index.indexOf("async function readOperations("));
 assert.doesNotMatch(save,/DELETE FROM product_variants WHERE product_id=\?/);
 assert.match(save,/ownVariantIds\.has\(existingId\) && !keptVariantIds\.has\(existingId\)/);
 assert.match(save,/purchase_price_agorot=\?/);
 assert.match(save,/INSERT INTO product_variants \(product_id,sku,price_agorot,wholesale_price_agorot,purchase_price_agorot,/);
 assert.match(save,/nullableAgorot\(variant\.purchasePrice\)/);
});

test("the save statements keep variant rows and order links in a real SQLite database",()=>{
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 // The tables and foreign keys that matter here, as in db/store-baseline.sql.
 db.exec(`CREATE TABLE products (id INTEGER PRIMARY KEY);
 CREATE TABLE product_options (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE);
 CREATE TABLE product_option_values (id INTEGER PRIMARY KEY, option_id INTEGER NOT NULL REFERENCES product_options(id) ON DELETE CASCADE);
 CREATE TABLE product_variants (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, sku TEXT, price_agorot INTEGER, wholesale_price_agorot INTEGER, purchase_price_agorot INTEGER, stock_quantity INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, updated_at INTEGER);
 CREATE TABLE variant_option_values (variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE, option_value_id INTEGER NOT NULL REFERENCES product_option_values(id) ON DELETE CASCADE);
 CREATE TABLE order_items (id INTEGER PRIMARY KEY, variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL);`);
 const now=1;
 db.prepare("INSERT INTO products (id) VALUES (1)").run();
 db.prepare("INSERT INTO product_options (id,product_id) VALUES (1,1)").run();
 for(const [vid,cost] of [[10,2000],[11,3000],[12,null]]){
  db.prepare("INSERT INTO product_option_values (id,option_id) VALUES (?,1)").run(vid);
  db.prepare("INSERT INTO product_variants (id,product_id,price_agorot,purchase_price_agorot,stock_quantity) VALUES (?,1,5000,?,5)").run(vid,cost);
  db.prepare("INSERT INTO variant_option_values (variant_id,option_value_id) VALUES (?,?)").run(vid,vid);
 }
 db.prepare("INSERT INTO order_items (id,variant_id) VALUES (1,10)").run();
 // The same statements saveProduct runs for an existing product: clear links and options, update kept variants, drop removed ones.
 db.prepare(sqlOf(/"(DELETE FROM variant_option_values WHERE variant_id IN \(SELECT id FROM product_variants WHERE product_id=\?\))"/)).run(1);
 db.prepare("DELETE FROM product_options WHERE product_id=?").run(1);
 db.prepare(sqlOf(/"(UPDATE product_variants SET sku=\?,price_agorot=\?,wholesale_price_agorot=\?,purchase_price_agorot=\?,stock_quantity=\?,active=1,updated_at=\? WHERE id=\? AND product_id=\?)"/)).run(null,5500,null,2100,4,now,10,1);
 db.prepare(sqlOf(/"(DELETE FROM product_variants WHERE id=\? AND product_id=\?)"/)).run(11,1);
 assert.deepEqual(db.prepare("SELECT id,price_agorot,purchase_price_agorot FROM product_variants ORDER BY id").all().map(r=>({...r})),[{id:10,price_agorot:5500,purchase_price_agorot:2100},{id:12,price_agorot:5000,purchase_price_agorot:null}]);
 assert.equal(db.prepare("SELECT variant_id FROM order_items").get().variant_id,10,"order line still points at its variant");
});

test("editor: cost field and profit per variant, falling back to the product cost",()=>{
 const page=fs.readFileSync("app/admin/page.tsx","utf8");
 assert.match(page,/aria-label="تكلفة المتغير"/);
 assert.match(page,/updateVariant\(index,\{purchasePrice:event\.target\.value===""\?undefined:Number\(event\.target\.value\)\}\)/);
 assert.match(page,/const variantProfit=\(variant:Variant\)=>\{const price=variant\.price\?\?editingProduct\?\.price\?\?0,cost=variant\.purchasePrice\?\?editingProduct\?\.purchasePrice;/);
});

test("CSV: variant rows carry their cost; importing an existing product leaves its variants and pictures alone",()=>{
 const ops=fs.readFileSync("app/admin/OperationsPanel.tsx","utf8");
 assert.match(ops,/description,variant_id,variant_name/);
 assert.match(ops,/v\.purchasePrice\?\?"",v\.stock,"","",v\.id,v\.name/);
 assert.match(ops,/variantId:Number\(get\("variant_id","رقم المتغير"\)\)\|\|undefined/);
 const imp=index.slice(index.indexOf("async function importProducts("),index.indexOf("async function importProducts(")+4000);
 assert.match(imp,/WHERE v\.id=\? AND p\.item_number=\? AND p\.deleted_at IS NULL/,"a variant row must belong to the item number");
 assert.match(imp,/UPDATE products SET name=\?,category_id=\?,price_agorot=\?/);
 assert.match(imp,/await saveProduct\(payload,env\);created\+\+/,"saveProduct only for new products");
 assert.doesNotMatch(imp,/saveProduct\(payload,env,existing/);
});
