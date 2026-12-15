const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const ts=require("typescript");

// 1.12.1: a product page tries again before showing an error, keeps a product already shown from search,
// offers a "try again" button and reports why it failed; the chosen option stands out; the footer credits the developer.
const views=fs.readFileSync("app/catalog-views.ts","utf8"),page=fs.readFileSync("app/product/[id]/page.tsx","utf8");

function retryFunction(){
 const start=views.indexOf("export async function loadWithRetry"),end=start+views.slice(start).search(/\r?\n\}\r?\n/)+3;
 const source=ts.transpileModule(views.slice(start,end).replace("export ",""),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
 return new Function(source+";return loadWithRetry;")();
}

test("a load that fails twice and then works gives the data",async()=>{
 const loadWithRetry=retryFunction();let calls=0;
 const data=await loadWithRetry(async()=>{calls++;if(calls<3)throw new Error("Load failed");return "ok"},[1,1]);
 assert.equal(data,"ok");assert.equal(calls,3);
});

test("a load that keeps failing gives up after the last wait with the last error",async()=>{
 const loadWithRetry=retryFunction();let calls=0;
 await assert.rejects(loadWithRetry(async()=>{calls++;throw new Error("fail "+calls)},[1,1]),/fail 3/);
 assert.equal(calls,3);
});

test("the product page retries, keeps a known product, reports and offers try again",()=>{
 assert.match(page,/loadWithRetry\(\(\)=>loadProductCatalog\(productId\)\)/);
 assert.match(page,/reportLoadFailure\("product",error,3\);if\(!productPreview\(productId\)\)setFailed\(true\)/);
 assert.match(page,/t\("product\.try_again"\)/);
 assert.match(page,/addEventListener\("online",again\)/);
 assert.match(page,/\[productId,storeDataVersion,attempt\]/);
});

test("the worker logs a failed load without personal data",()=>{
 const index=fs.readFileSync("worker/index.ts","utf8");
 const start=index.indexOf('url.pathname === "/api/client-error"'),block=index.slice(start,index.indexOf("return new Response(null, {status: 204",start));
 assert.ok(start>0);
 assert.match(block,/client_load_failed/);
 assert.doesNotMatch(block,/cf-connecting-ip|DB\.prepare/);
});

test("the chosen option is filled and checked in every theme, loaded last",()=>{
 const css=fs.readFileSync("app/selected-choice.css","utf8"),layout=fs.readFileSync("app/layout.tsx","utf8");
 assert.match(css,/\.detailTextChoice\.active\.active[\s\S]*background:var\(--green\)!important/);
 assert.match(css,/\.variantColorChoice\.active\.active[\s\S]*0 0 0 4px var\(--green\)!important/);
 const imports=[...layout.matchAll(/^import "\.\/([^"]+\.css)";/gm)].map(match=>match[1]);
 assert.equal(imports.at(-1),"selected-choice.css");
});

test("the footer credits the developer and opens the introduction site",()=>{
 const footer=fs.readFileSync("app/components/StoreFooter.tsx","utf8"),texts=fs.readFileSync("shared/ui-message-defaults.ts","utf8");
 assert.match(footer,/DEVELOPER_SITE="https:\/\/store-platform-site\.mahmoud-alkaraki96\.workers\.dev\/"/);
 assert.match(footer,/target="_blank" rel="noopener">\{t\("footer\.developed_by"\)\}/);
 assert.ok(texts.includes('"footer.developed_by": {AR: "تطوير: محمود الكركي"'));
 assert.ok(texts.includes('"product.try_again": {AR: "حاول مرة ثانية"'));
});
