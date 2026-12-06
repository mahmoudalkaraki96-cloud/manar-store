const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{pathToFileURL}=require("node:url");

// 1.10.12: purchase/wholesale prices and suppliers never reach the storefront; list pages get trimmed cards in batches.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"catalog-speed-"));
fs.writeFileSync(path.join(dir,"types.mjs"),stripTypeScriptTypes(fs.readFileSync("app/catalog-types.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/gm,""));
fs.writeFileSync(path.join(dir,"views.mjs"),stripTypeScriptTypes(fs.readFileSync("worker/catalog-views.ts","utf8"),{mode:"transform"}).replace(/^import[^\n]*\n/m,'import {companionGroup} from "./types.mjs";\nconst matchesLocale=()=>true;\n'));
const views=import(pathToFileURL(path.join(dir,"views.mjs")).href);

const product=(id,extra={})=>({id,itemNumber:1000+id,name:"P"+id,slug:"p-"+id,categoryId:1,price:120,purchasePrice:75,wholesale:90,suppliers:[{id:1,name:"Supplier",supplierPrice:70}],
 description:"long text",specifications:"specs",seoTitle:"t",seoDescription:"d",video:"/v.mp4",companions:[2],image:"/a.webp",images:["/a.webp","/b.webp"],
 translations:{EN:{name:"Tray",description:"long"}},createdAt:id,active:true,inStock:true,
 variants:[{id:10*id,name:"big",sku:"s",price:55,wholesale:40,image:"/v.webp",images:["/v.webp","/w.webp"],translations:{EN:{name:"Big"}}}],...extra});

test("public data has no purchase price, wholesale price or suppliers, for products and options",async()=>{
 const {publicCatalog}=await views;
 const data=publicCatalog({categories:[],products:[product(1),product(2)]});
 for(const item of data.products){
  for(const key of ["purchasePrice","wholesale","suppliers"])assert.equal(key in item,false,key);
  for(const variant of item.variants)assert.equal("wholesale" in variant,false);
 }
 assert.equal(JSON.stringify(data).includes("Supplier"),false);
 assert.equal(data.products[0].price,120,"sale price stays");
});

test("every public catalog response goes through the filter; the admin keeps the full data",()=>{
 const index=fs.readFileSync("worker/index.ts","utf8");
 // 1.10.13: both go through readPublicCatalog, which applies publicCatalog.
 assert.match(index,/url\.pathname === "\/api\/catalog"\) return publicJson\(await readPublicCatalog\(env\)\)/);
 assert.match(index,/const data = await readPublicCatalog\(env\);/);
 assert.match(index,/readCatalog\(env, false\)\.then\(\(catalog\) => publicCatalog\(catalog as unknown as CatalogResponse\)\)/);
 assert.match(index,/url\.pathname === "\/api\/admin\/catalog"\) return json\(await readCatalog\(env, true\)\)/);
});

test("list pages get trimmed cards; «كل المنتجات» uses the same view; home rows unchanged",async()=>{
 const {collectionView,categoryView,homeView,catalogViewRequest}=await views;
 const data={categories:[{id:1,slug:"c",parentId:null,name:"C"}],products:[product(1),product(2,{image:undefined})]};
 const list=collectionView(data,"newest");
 assert.deepEqual(list.products.map(p=>p.id),[1,2],"catalog order; the page sorts");
 const card=list.products[0];
 for(const key of ["description","specifications","seoTitle","seoDescription","video","companions","slug"])assert.equal(key in card,false,key);
 assert.equal(card.listOnly,true);
 assert.deepEqual(card.translations,{EN:{name:"Tray"}});
 assert.deepEqual(card.images,[],"image already shown");
 assert.deepEqual(list.products[1].images,["/a.webp"],"first picture kept when there is no main image");
 assert.deepEqual(card.variants[0].images,[]);
 assert.deepEqual(card.variants[0].translations,{EN:{name:"Big"}});
 assert.equal(collectionView(data,"all").products.length,2);
 assert.ok(catalogViewRequest("/api/catalog/collection/all",new URLSearchParams()));
 assert.equal(categoryView(data,"c").products[0].listOnly,true);
 assert.equal(homeView(data,1).products.length,2,"no extra row from «all»");
});

test("collection and category pages draw 48 cards at a time and load more near the end",()=>{
 const batches=fs.readFileSync("app/components/ProductBatches.tsx","utf8");
 assert.match(batches,/export const PRODUCT_BATCH=48;/);
 assert.match(batches,/new IntersectionObserver/);
 for(const page of ["app/products/[collection]/page.tsx","app/category/[slug]/page.tsx"]){
  const body=fs.readFileSync(page,"utf8");
  assert.match(body,/const batches=useProductBatches\(list,/,page);
  assert.match(body,/batches\.visible\.map\(product=><ProductCard/,page);
  assert.match(body,/<MoreProducts remaining=\{batches\.remaining\}/,page);
 }
 assert.doesNotMatch(fs.readFileSync("app/products/[collection]/page.tsx","utf8"),/loadCatalog\(\)/,"no full catalog download for «كل المنتجات»");
 assert.match(fs.readFileSync("app/catalog-views.ts","utf8"),/if\(!product\.listOnly\|\|!known\.get\(product\.id\)/,"a trimmed copy never replaces a full product");
});
