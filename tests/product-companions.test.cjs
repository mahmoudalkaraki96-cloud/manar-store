const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{DatabaseSync}=require("node:sqlite"),{pathToFileURL}=require("node:url");

// 1.10.5: «يُطلب معه عادةً» — saving, both-ways links, and what the storefront is allowed to show.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"companions-"));
fs.writeFileSync(path.join(dir,"worker.mjs"),stripTypeScriptTypes(fs.readFileSync("worker/product-companions.ts","utf8"),{mode:"transform"}));
const worker=import(pathToFileURL(path.join(dir,"worker.mjs")).href);

function database({migrated=true}={}){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE products (id INTEGER PRIMARY KEY, deleted_at INTEGER)");
 for(let id=1;id<=6;id++)sql.prepare("INSERT INTO products(id,deleted_at) VALUES (?,?)").run(id,id===6?1:null);
 if(migrated)sql.exec(fs.readFileSync("drizzle/0039_product_companions.sql","utf8"));
 const statement=query=>({query,values:[],bind(...values){this.values=values;return this},async all(){return {results:sql.prepare(query).all(...this.values)}},async run(){return sql.prepare(query).run(...this.values)}});
 return {sql,prepare:statement,async batch(list){sql.exec("BEGIN");try{for(const s of list)sql.prepare(s.query).run(...s.values);sql.exec("COMMIT")}catch(error){sql.exec("ROLLBACK");throw error}}};
}
const listOf=async(db,id)=>(await (await worker).loadCompanions(db)).get(id)||[];

test("the table creates itself on a store that never ran the migration",async()=>{
 const {loadCompanions}=await worker,db=database({migrated:false});
 assert.equal((await loadCompanions(db)).size,0);
 assert.ok(db.sql.prepare("SELECT name FROM sqlite_master WHERE name='product_companions'").get());
});

test("saves in the owner's order, without duplicates, the product itself or deleted products",async()=>{
 const {saveCompanions}=await worker,db=database();
 const saved=await saveCompanions(db,1,[4,"2",4,1,6,99,3,-1,"x"],false);
 assert.deepEqual(saved,[4,2,3]);
 assert.deepEqual(await listOf(db,1),[4,2,3]);
 assert.deepEqual(await listOf(db,4),[],"one way only");
 await saveCompanions(db,1,[3,4],false);
 assert.deepEqual(await listOf(db,1),[3,4],"reordered and 2 removed");
});

test("no limit on how many items a product can have",async()=>{
 const {saveCompanions}=await worker,db=database();
 for(let id=7;id<=160;id++)db.sql.prepare("INSERT INTO products(id) VALUES (?)").run(id);
 const ids=Array.from({length:154},(_,i)=>i+7);
 assert.equal((await saveCompanions(db,1,ids,true)).length,154);
 assert.equal((await listOf(db,1)).length,154);
 assert.deepEqual(await listOf(db,100),[1]);
});

test("both ways: added items list this product at the end; removed items drop it; others untouched",async()=>{
 const {saveCompanions}=await worker,db=database();
 await saveCompanions(db,2,[5],false);
 await saveCompanions(db,1,[2,3],true);
 assert.deepEqual(await listOf(db,2),[5,1],"appended after the item's own list");
 assert.deepEqual(await listOf(db,3),[1]);
 await saveCompanions(db,1,[3],true);
 assert.deepEqual(await listOf(db,2),[5],"link removed on the other side");
 assert.deepEqual(await listOf(db,3),[1],"kept item untouched");
 await saveCompanions(db,1,[3],true);
 assert.deepEqual(await listOf(db,3),[1],"saving again adds nothing twice");
 await saveCompanions(db,1,[],false);
 assert.deepEqual(await listOf(db,3),[1],"one-way save leaves the other side alone");
});

test("the storefront offers only available companions without customer text fields",async()=>{
 const dir2=fs.mkdtempSync(path.join(os.tmpdir(),"companion-strip-"));
 const types=stripTypeScriptTypes(fs.readFileSync("app/catalog-types.ts","utf8"),{mode:"transform"});
 const body=fs.readFileSync("app/components/CompanionStrip.tsx","utf8");
 const offered=body.match(/export function offeredCompanions[\s\S]*?\r?\n}\r?\n/)[0];
 fs.writeFileSync(path.join(dir2,"types.mjs"),types.replace(/^import[^\n]*\n/gm,""));
 fs.writeFileSync(path.join(dir2,"strip.mjs"),'import {productAvailable,companionGroup} from "./types.mjs";\n'+stripTypeScriptTypes(offered,{mode:"transform"}));
 const {offeredCompanions}=await import(pathToFileURL(path.join(dir2,"strip.mjs")).href);
 const item=(id,extra={})=>({id,active:true,inStock:true,stock:5,variants:[],...extra});
 const product=item(1,{companions:[2,3,4,5,9,1,6]});
 const catalog=[product,item(2),item(3,{inStock:false,stock:0}),item(4,{customFields:[{label:"name"}]}),item(5,{variants:[{id:1,stock:0},{id:2,stock:3}]}),item(6,{variants:[{id:3,stock:0}]})];
 assert.deepEqual(offeredCompanions(product,catalog).map(p=>p.id),[2,5]);
 assert.deepEqual(offeredCompanions(item(7),catalog),[]);
});

test("the product view sends companions from any category with the product",async()=>{
 const dir3=fs.mkdtempSync(path.join(os.tmpdir(),"companion-view-"));
 fs.writeFileSync(path.join(dir3,"types.mjs"),stripTypeScriptTypes(fs.readFileSync("app/catalog-types.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/gm,""));
 const views=stripTypeScriptTypes(fs.readFileSync("worker/catalog-views.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/m,'import {companionGroup} from "./types.mjs";\nconst matchesLocale=()=>true;\n');
 fs.writeFileSync(path.join(dir3,"views.mjs"),views);
 const {productView}=await import(pathToFileURL(path.join(dir3,"views.mjs")).href);
 const p=(id,categoryId,companions=[])=>({id,itemNumber:1000+id,categoryId,companions});
 const data={categories:[],products:[p(1,10,[30,20]),p(2,10),p(20,20),p(30,30),p(40,40)]};
 assert.deepEqual(productView(data,1).products.map(x=>x.id),[1,2,20,30]);
});

test("migration, baseline and the self-created table agree",()=>{
 const migration=fs.readFileSync("drizzle/0039_product_companions.sql","utf8").replace(/\s+/g," ").trim();
 const baseline=fs.readFileSync("db/store-baseline.sql","utf8").replace(/\r/g,"");
 assert.ok(baseline.replace(/\s+/g," ").includes(migration));
 assert.ok(baseline.includes("INSERT INTO d1_migrations(name) VALUES('0039_product_companions.sql');"));
 const schema=fs.readFileSync("worker/product-companions.ts","utf8").match(/const SCHEMA="([^"]+)"/)[1];
 const norm=s=>s.replace(/\s+/g," ").replace(/ ?([(),]) ?/g,"$1").replace(/;$/,"").trim();
 assert.equal(norm(schema),norm(migration));
});

test("1.10.9: arrows show only on sides with hidden cards, in both directions",async()=>{
 const body=fs.readFileSync("app/components/CompanionStrip.tsx","utf8");
 const fn=body.match(/export function scrollEdges[\s\S]*?\r?\n}\r?\n/)[0];
 const dir4=fs.mkdtempSync(path.join(os.tmpdir(),"companion-edges-"));
 fs.writeFileSync(path.join(dir4,"edges.mjs"),stripTypeScriptTypes(fn,{mode:"transform"}));
 const {scrollEdges}=await import(pathToFileURL(path.join(dir4,"edges.mjs")).href);
 assert.deepEqual(scrollEdges(0,300,300,true),{left:false,right:false},"nothing hidden");
 assert.deepEqual(scrollEdges(0,600,300,true),{left:true,right:false},"RTL start: more cards to the left");
 assert.deepEqual(scrollEdges(-150,600,300,true),{left:true,right:true});
 assert.deepEqual(scrollEdges(-300,600,300,true),{left:false,right:true},"RTL end");
 assert.deepEqual(scrollEdges(0,600,300,false),{left:false,right:true},"LTR start");
 assert.deepEqual(scrollEdges(300,600,300,false),{left:true,right:false},"LTR end");
});

test("1.10.9: new title, picture and name open the product page, selection has its own buttons",()=>{
 const body=fs.readFileSync("app/components/CompanionStrip.tsx","utf8"),texts=fs.readFileSync("shared/ui-message-defaults.ts","utf8");
 assert.match(texts,/"companions\.title": \{AR: "يمكن شراؤه معاً"/);
 assert.match(fs.readFileSync("app/admin/CompanionPicker.tsx","utf8"),/<h3>يمكن شراؤه معاً<\/h3>/);
 assert.match(body,/<Link className="companionLink" href=\{`\/product\/\$\{item\.id\}`\}/);
 assert.match(body,/className="companionCheck"[^>]*onClick=\{\(\)=>check\(item\)\}/,"✓ circle");
 assert.match(body,/className="companionPick"[^>]*onClick=\{\(\)=>pick\(item\)\}/,"the pick pill");
 assert.match(body,/addEventListener\("wheel",wheel,\{passive:false\}\)/);
 for(const key of ["open","pick","picked","scroll_left","scroll_right"])assert.match(texts,new RegExp(`"companions\.${key}": \{AR: "[^"]+", EN: "[^"]+", HE: "[^"]+"\}`));
});

test("1.10.10: any linked item shows its whole group, own list first, then the hub's order",async()=>{
 const types=stripTypeScriptTypes(fs.readFileSync("app/catalog-types.ts","utf8"),{mode:"transform"});
 const dir5=fs.mkdtempSync(path.join(os.tmpdir(),"companion-group-"));
 fs.writeFileSync(path.join(dir5,"types.mjs"),types.replace(/^import[^\n]*\n/gm,""));
 const {companionGroup}=await import(pathToFileURL(path.join(dir5,"types.mjs")).href);
 const p=(id,companions=[])=>({id,companions});
 const hub=[p(1,[2,3,4,5]),p(2,[1]),p(3,[1]),p(4,[1,9]),p(5),p(9),p(20,[21]),p(21)];
 assert.deepEqual(companionGroup(1,hub),[2,3,4,5,9],"hub: own list, then what its items add");
 assert.deepEqual(companionGroup(3,hub),[1,2,4,5,9],"a member shows every other member");
 assert.deepEqual(companionGroup(5,hub),[1,2,3,4,9],"one-way link still joins the group");
 assert.deepEqual(companionGroup(20,hub),[21],"other groups stay apart");
 assert.deepEqual(companionGroup(30,hub),[]);
 assert.deepEqual(companionGroup(1,[p(1,[1,2,77]),p(2,[1])]),[2],"self and unknown ids ignored");
});

test("1.10.10: product page data and the admin picker use the group",async()=>{
 const dir6=fs.mkdtempSync(path.join(os.tmpdir(),"companion-view2-"));
 const types=stripTypeScriptTypes(fs.readFileSync("app/catalog-types.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/gm,"");
 fs.writeFileSync(path.join(dir6,"types.mjs"),types);
 const views=stripTypeScriptTypes(fs.readFileSync("worker/catalog-views.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/m,'import {companionGroup} from "./types.mjs";\nconst matchesLocale=()=>true;\n');
 fs.writeFileSync(path.join(dir6,"views.mjs"),views);
 const {productView}=await import(pathToFileURL(path.join(dir6,"views.mjs")).href);
 const p=(id,categoryId,companions=[])=>({id,itemNumber:1000+id,categoryId,companions});
 const data={categories:[],products:[p(1,10,[20,30]),p(20,20,[1]),p(30,30,[1]),p(40,40)]};
 assert.deepEqual(productView(data,20).products.map(x=>x.id).sort((a,b)=>a-b),[1,20,30]);
 const picker=fs.readFileSync("app/admin/CompanionPicker.tsx","utf8");
 assert.match(picker,/companionGroup\(productId,/);
 assert.match(picker,/ضمن مجموعة فيها \{groupSize\+1\} صنف/);
});

test("1.10.11: several options of one item can be picked, each becomes its own cart line",async()=>{
 const body=fs.readFileSync("app/components/CompanionStrip.tsx","utf8");
 const fn=body.match(/export const optionKey[\s\S]*?\r?\n}\r?\n/)[0];
 const dir7=fs.mkdtempSync(path.join(os.tmpdir(),"companion-options-"));
 fs.writeFileSync(path.join(dir7,"options.mjs"),stripTypeScriptTypes(fn,{mode:"transform"}));
 const {toggleOption}=await import(pathToFileURL(path.join(dir7,"options.mjs")).href);
 const big={id:1,name:"big"},small={id:2,name:"small"};
 let lines=toggleOption([],big);lines=toggleOption(lines,small);
 assert.deepEqual(lines.map(v=>v.id),[1,2],"both options kept");
 assert.deepEqual(toggleOption(lines,{id:1,name:"big"}).map(v=>v.id),[2],"ticking again removes only that option");
 assert.deepEqual(toggleOption([],undefined),[undefined],"plain item");
 assert.match(body,/for\(const line of chosenLines\)addCartItem\(line\.item,line\.variant,1\)/);
 assert.match(body,/onClick=\{\(\)=>setLines\(pickingItem,toggleOption\(linesOf\(pickingItem\),variant\)\)\}/,"option buttons toggle instead of replacing");
 const texts=fs.readFileSync("shared/ui-message-defaults.ts","utf8");
 for(const key of ["choose_many","done","options","picked_count"])assert.match(texts,new RegExp(`"companions\.${key}": \{AR: "[^"]+", EN: "[^"]+", HE: "[^"]+"\}`));
});
