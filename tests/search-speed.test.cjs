const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const load=(file,deps={})=>{const m={exports:{}};new Function("module","exports","require",ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports,n=>n in deps?deps[n]:require(n));return m.exports};
const catalog=load("app/catalog-types.ts"),views=load("worker/catalog-views.ts",{"../app/catalog-types":catalog});
const read=f=>fs.readFileSync(f,"utf8");

// 1.10.13: the search page asks for the matching products only, as light cards, and never loads forever.
test("results view: every match (not just 60), trimmed cards, no private prices",()=>{
 const products=Array.from({length:150},(_,i)=>({id:i+1,itemNumber:2000+i,name:"صينية "+i,description:"وصف طويل",categoryId:1,price:10,createdAt:i,active:true,inStock:true,variants:[],translations:{}}));
 const data={categories:[],products:[...products,{id:999,itemNumber:9,name:"كاسة",categoryId:1,price:5,createdAt:1,active:true,variants:[],translations:{}}]};
 const out=views.resultsView(data,"صينية","AR");
 assert.equal(out.products.length,150);
 assert.ok(out.products.every(p=>p.listOnly&&!("description" in p)));
 assert.equal(views.searchView(data,"صينية","AR").products.length,60,"header dropdown stays capped");
 assert.deepEqual(views.resultsView(data,"  ","AR").products,[]);
 assert.deepEqual(views.catalogViewRequest("/api/catalog/results",new URLSearchParams("q= صينية &lang=ar")),{view:"results",arg:"صينية",lang:"AR"});
});

test("worker answers results and caches the public catalog for 20 seconds only",()=>{
 const index=read("worker/index.ts");
 assert.match(index,/case "results": result = resultsView\(data, request\.arg, request\.lang \|\| ""\); break;/);
 assert.match(index,/const PUBLIC_CATALOG_TTL_MS = 20_000;/);
 assert.match(index,/url\.pathname === "\/api\/admin\/catalog"\) return json\(await readCatalog\(env, true\)\)/,"admin always fresh");
});

test("search page: server results, batches, a timeout with retry; header search can be retried too",()=>{
 const page=read("app/search/SearchResultsClient.tsx");
 assert.match(page,/searchResultsCatalog\(term,language,controller\.signal\)/);
 assert.doesNotMatch(page,/loadCatalog\(/);
 assert.match(page,/export const SEARCH_TIMEOUT_MS=12_000;/);
 assert.match(page,/onClick=\{\(\)=>setAttempt\(count=>count\+1\)\}>\{t\("retry"\)\}/);
 assert.match(page,/batches\.visible\.map\(product=><ProductCard/);
 const header=read("app/components/StoreHeader.tsx");
 assert.match(header,/searchCatalog\(term,language,controller\.signal\)/);
 assert.match(header,/setSearchAttempt\(count=>count\+1\)/);
});
