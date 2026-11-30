// 1.10.4: nightly media upkeep for every store, before the thumbnail step.
// 1. Supplier images: product images still linked from a supplier site are copied into the store's bucket
//    (the supplier's larger "-IDX" version when there is one) and the product link is pointed at the copy.
// 2. Old own-address links: full links to the store's old workers.dev address become /media/... paths.
// 3. AI-edited images saved without compression are re-saved as WebP quality 90; the uncompressed file is kept
//    under archive/ai-lossless/ for 30 days, then removed.
// Every link change is backed up to backups/media-links/ in the store's bucket first. MODE=preview changes nothing.
import crypto from "node:crypto";
import fs from "node:fs";
import {createRequire} from "node:module";

const STORES=[
  {id:"manar",name:"منار بارتي",db:"4afe4c16-e513-43ac-a397-26fa4141e5c9",bucket:"manar-store-media"},
  {id:"rokon",name:"ركن هوم ستور",db:"a5c50923-c7ec-4ede-95b3-d19b93914902",bucket:"rokon-store-media"},
  {id:"red-rose",name:"أزهار الوردة الحمراء",db:"c24a8891-859f-4451-84d8-9f00b415bc00",bucket:"tenant-red-rose-media"},
];
export const SUPPLIER_HOSTS=["jabaristore.com","dofesh.ps"];
export const OWN_HOST=/^[a-z0-9-]+\.mahmoud-alkaraki96\.workers\.dev$/;
export const AI={prefix:"edited/",minBytes:600_000,quality:90,minSaving:0.2,archive:"archive/ai-lossless/",archiveDays:30};
const MAX_SIDE=2048,MAX_DOWNLOAD=15_000_000;
// 1.10.4: suppliers often send product photos as PNG of 1-3 MB; above this size they are stored as WebP q90.
export const PNG={maxBytes:300_000,quality:90,archive:"archive/supplier-png/"};
async function smallerWebp(bytes,quality){if(!sharp)return null;try{const out=await sharp(bytes,{failOn:"none"}).rotate().webp({quality,effort:5}).toBuffer();return out.length<=bytes.length*0.8?out:null}catch{return null}}

const token=process.env.CLOUDFLARE_API_TOKEN,account=process.env.CLOUDFLARE_ACCOUNT_ID;
const MODE=(process.env.MODE||"apply").trim(),APPLY=MODE==="apply";
const only=(process.env.STORE||"all").trim(),STEPS=new Set((process.env.STEPS||"links,pngs,ai").split(",").map(s=>s.trim()));
const sharp=process.env.SHARP_DIR?createRequire(process.env.SHARP_DIR.replace(/\/?$/,"/"))("sharp"):null;
const api=`https://api.cloudflare.com/client/v4/accounts/${account}`;

async function cf(path,init={}){
  for(let attempt=1;;attempt++){
    const response=await fetch(api+path,{...init,headers:{authorization:`Bearer ${token}`,"content-type":"application/json",...init.headers}});
    const body=await response.json().catch(()=>({}));
    if(response.ok&&body.success!==false)return body;
    if(attempt>=4||response.status<500&&response.status!==429)throw new Error(`${path}: ${response.status} ${JSON.stringify(body.errors||body).slice(0,300)}`);
    await new Promise(r=>setTimeout(r,attempt*2000));
  }
}
const sql=async(store,query,params=[])=>(await cf(`/d1/database/${store.db}/query`,{method:"POST",body:JSON.stringify({sql:query,params})})).result?.[0]?.results||[];
async function listObjects(store,prefix=""){
  const out=[];let cursor="";
  do{const q=new URLSearchParams({per_page:"1000"});if(prefix)q.set("prefix",prefix);if(cursor)q.set("cursor",cursor);
    const body=await cf(`/r2/buckets/${store.bucket}/objects?${q}`);out.push(...(body.result||[]));
    cursor=body.result_info?.is_truncated?body.result_info.cursor:"";}while(cursor);
  return out;
}
const objectUrl=(store,key)=>`${api}/r2/buckets/${store.bucket}/objects/${encodeURIComponent(key)}`;
async function r2Get(store,key){const r=await fetch(objectUrl(store,key),{headers:{authorization:`Bearer ${token}`}});if(!r.ok)throw new Error(`get ${key}: ${r.status}`);return Buffer.from(await r.arrayBuffer())}
async function r2Put(store,key,bytes,type){
  for(let attempt=1;;attempt++){
    const r=await fetch(objectUrl(store,key),{method:"PUT",headers:{authorization:`Bearer ${token}`,"content-type":type},body:bytes});
    if(r.ok)return;
    if(attempt>=3)throw new Error(`put ${key}: ${r.status} ${(await r.text()).slice(0,200)}`);
    await new Promise(s=>setTimeout(s,attempt*3000));
  }
}
async function r2Delete(store,key){const r=await fetch(objectUrl(store,key),{method:"DELETE",headers:{authorization:`Bearer ${token}`}});if(!r.ok&&r.status!==404)throw new Error(`delete ${key}: ${r.status}`)}
async function pool(items,worker,size){let next=0;await Promise.all(Array.from({length:Math.min(size,items.length)},async()=>{while(next<items.length)await worker(items[next++])}))}

/** What to do with one product image link: "own" (rewrite to its /media/ path), "supplier" (copy in), or null. */
export function classify(url){
  let parsed;try{parsed=new URL(url)}catch{return null}
  if(parsed.protocol!=="https:"&&parsed.protocol!=="http:")return null;
  if(OWN_HOST.test(parsed.hostname)&&parsed.pathname.startsWith("/media/")&&!parsed.search)return {kind:"own",path:parsed.pathname};
  if(SUPPLIER_HOSTS.some(h=>parsed.hostname===h||parsed.hostname.endsWith("."+h)))return {kind:"supplier"};
  return null;
}
/** The supplier's larger copy first ("-450px" is their small card size, "-IDX" the full one), then the link itself. */
export function supplierCandidates(url){return /-450px\.(jpe?g|png|webp)$/i.test(url)?[url.replace(/-450px\.(jpe?g|png|webp)$/i,"-IDX.$1"),url]:[url]}
export const supplierKey=(url,ext)=>`imports/supplier/${crypto.createHash("sha256").update(url).digest("hex").slice(0,40)}.${ext}`;
function imageType(b){
  if(b[0]===0xFF&&b[1]===0xD8)return {ext:"jpg",mime:"image/jpeg"};
  if(b[0]===0x89&&b[1]===0x50)return {ext:"png",mime:"image/png"};
  if(b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP")return {ext:"webp",mime:"image/webp"};
  if(b.toString("ascii",0,3)==="GIF")return {ext:"gif",mime:"image/gif"};
  return null;
}
async function download(url){
  const r=await fetch(url,{headers:{"user-agent":"StoreMediaCopy/1.0",accept:"image/*"},signal:AbortSignal.timeout(40000)});
  if(!r.ok)return {status:r.status};
  const bytes=Buffer.from(await r.arrayBuffer());
  if(bytes.length>MAX_DOWNLOAD)return {status:"too-large"};
  const type=imageType(bytes);return type?{status:200,bytes,type}:{status:"not-image"};
}

async function updateLinks(store,changes){
  // D1 allows 100 bound values per statement: 33 pairs per UPDATE.
  for(let i=0;i<changes.length;i+=33){
    const part=changes.slice(i,i+33);
    await sql(store,`UPDATE product_media SET url=CASE url ${part.map(()=>"WHEN ? THEN ?").join(" ")} END WHERE url IN (${part.map(()=>"?").join(",")})`,[...part.flatMap(c=>[c.from,c.to]),...part.map(c=>c.from)]);
  }
}

async function fixLinks(store,keys,report){
  const rows=await sql(store,"SELECT DISTINCT url FROM product_media WHERE url LIKE 'http%'");
  const own=[],supplier=[],other=new Map();
  for(const {url} of rows){const c=classify(url);if(c?.kind==="own")own.push({url,path:c.path});else if(c?.kind==="supplier")supplier.push(url);else{const h=(()=>{try{return new URL(url).hostname}catch{return "?"}})();other.set(h,(other.get(h)||0)+1)}}
  const changes=[];let ownMissing=0;
  for(const o of own){let key;try{key=decodeURIComponent(o.path.slice(7))}catch{continue}if(keys.has(key))changes.push({from:o.url,to:o.path,kind:"own"});else ownMissing++}
  const failed={};let copied=0,larger=0,reused=0;
  await pool(supplier,async url=>{
    for(const [index,candidate] of supplierCandidates(url).entries()){
      let got;try{got=await download(candidate)}catch(e){got={status:"error"}}
      if(got.status!==200){if(index===supplierCandidates(url).length-1)failed[got.status]=(failed[got.status]||0)+1;continue}
      let {bytes,type}=got;
      if(sharp){const meta=await sharp(bytes,{failOn:"none"}).metadata().catch(()=>null);if(meta&&Math.max(meta.width||0,meta.height||0)>MAX_SIDE){bytes=await sharp(bytes,{failOn:"none"}).rotate().resize({width:MAX_SIDE,height:MAX_SIDE,fit:"inside"}).webp({quality:90}).toBuffer();type={ext:"webp",mime:"image/webp"}}}
      if(type.ext==="png"&&bytes.length>PNG.maxBytes){const webp=await smallerWebp(bytes,PNG.quality);if(webp){bytes=webp;type={ext:"webp",mime:"image/webp"}}}
      const key=supplierKey(url,type.ext);
      if(keys.has(key))reused++;else{if(APPLY)await r2Put(store,key,bytes,type.mime);keys.add(key);copied++}
      if(index===0&&candidate!==url)larger++;
      changes.push({from:url,to:"/media/"+key,kind:"supplier"});
      break;
    }
  },4);
  if(changes.length&&APPLY){
    await r2Put(store,`backups/media-links/${new Date().toISOString().replace(/[:.]/g,"-")}.json`,Buffer.from(JSON.stringify(changes)),"application/json");
    await updateLinks(store,changes);
  }
  Object.assign(report,{ownFixed:changes.filter(c=>c.kind==="own").length,ownMissing,supplierLinks:supplier.length,supplierCopied:copied,supplierReused:reused,supplierLarger:larger,supplierFailed:Object.values(failed).reduce((s,v)=>s+v,0),failedBy:failed,otherHosts:Object.fromEntries(other)});
}

/** Supplier PNGs copied before the PNG rule: re-saved as WebP, links moved (backup first), PNG kept 30 days in the archive. */
async function convertSupplierPngs(store,objects,keys,report){
  const jobs=objects.filter(o=>o.key.startsWith("imports/supplier/")&&o.key.endsWith(".png")&&Number(o.size)>PNG.maxBytes);
  const changes=[];let before=0,after=0,kept=0,failed=0;
  await pool(jobs,async o=>{
    try{
      const original=await r2Get(store,o.key),webp=await smallerWebp(original,PNG.quality);
      if(!webp){kept++;return}
      const key=o.key.replace(/\.png$/,".webp");
      if(APPLY&&!keys.has(key))await r2Put(store,key,webp,"image/webp");
      keys.add(key);changes.push({from:"/media/"+o.key,to:"/media/"+key,kind:"png",pngKey:o.key,original});
      before+=original.length;after+=webp.length;
    }catch(e){failed++;if(failed<=5)console.log(`  PNG convert failed ${o.key}: ${e instanceof Error?e.message:e}`)}
  },4);
  if(changes.length&&APPLY){
    await r2Put(store,`backups/media-links/${new Date().toISOString().replace(/[:.]/g,"-")}-png.json`,Buffer.from(JSON.stringify(changes.map(({from,to,kind})=>({from,to,kind})))),"application/json");
    await updateLinks(store,changes);
    // Only after the links point at the WebP: the PNG moves to the archive (thumbnails share the same key without extension).
    await pool(changes,async c=>{await r2Put(store,PNG.archive+c.pngKey,c.original,"image/png");await r2Delete(store,c.pngKey)},4);
  }
  Object.assign(report,{pngConverted:changes.length,pngMbBefore:Math.round(before/1e6),pngMbAfter:Math.round(after/1e6),pngKept:kept,pngFailed:failed});
}

function isLossless(head){return head.toString("ascii",0,4)==="RIFF"&&(head.toString("ascii",12,16)==="VP8L"||head.toString("ascii",12,16)==="VP8X"&&head.indexOf("VP8L")>0)}
async function compressAi(store,objects,report){
  const skipKey="maintenance/ai-compress-skip.json";
  const skip=new Set(objects.some(o=>o.key===skipKey)?JSON.parse((await r2Get(store,skipKey)).toString()):[]);
  const jobs=objects.filter(o=>o.key.startsWith(AI.prefix)&&o.key.endsWith(".webp")&&Number(o.size)>=AI.minBytes&&!skip.has(o.key));
  if(process.env.AI_LIMIT)jobs.splice(Number(process.env.AI_LIMIT));
  let done=0,before=0,after=0,kept=0,failed=0;
  if(sharp)await pool(jobs,async o=>{
    try{
      const original=await r2Get(store,o.key);
      if(!isLossless(original.subarray(0,200))){skip.add(o.key);kept++;return}
      const output=await sharp(original,{failOn:"none"}).webp({quality:AI.quality,effort:5}).toBuffer();
      if(output.length>original.length*(1-AI.minSaving)){skip.add(o.key);kept++;return}
      if(APPLY){await r2Put(store,AI.archive+o.key,original,"image/webp");await r2Put(store,o.key,output,"image/webp")}
      done++;before+=original.length;after+=output.length;
      if(done%250===0)console.log(`  ${store.id}: ${done}/${jobs.length} AI images compressed`);
    }catch(e){failed++;if(failed<=5)console.log(`  AI compress failed ${o.key}: ${e instanceof Error?e.message:e}`)}
  },4);
  if(APPLY&&skip.size)await r2Put(store,skipKey,Buffer.from(JSON.stringify([...skip])),"application/json");
  Object.assign(report,{aiCandidates:jobs.length,aiCompressed:done,aiMbBefore:Math.round(before/1e6),aiMbAfter:Math.round(after/1e6),aiKept:kept,aiFailed:failed});
}
// Uncompressed AI images and replaced supplier PNGs are kept for 30 days in case one needs to be put back.
async function expireArchive(store,objects,report){
  const cutoff=Date.now()-AI.archiveDays*86400000;let expired=0;
  for(const o of objects)if(o.key.startsWith("archive/")&&Date.parse(o.last_modified)<cutoff){if(APPLY)await r2Delete(store,o.key);expired++}
  report.archiveExpired=expired;
}

const reports=[];
for(const store of STORES.filter(s=>only==="all"||s.id===only)){
  const started=Date.now(),report={store:store.name};
  const objects=await listObjects(store);const keys=new Set(objects.map(o=>o.key));
  if(STEPS.has("links"))await fixLinks(store,keys,report);
  if(STEPS.has("pngs"))await convertSupplierPngs(store,objects,keys,report);
  if(STEPS.has("ai"))await compressAi(store,objects,report);
  await expireArchive(store,objects,report);
  report.minutes=Math.round((Date.now()-started)/600)/100;
  reports.push(report);console.log(JSON.stringify(report));
}
const lines=[`## صيانة الصور (${APPLY?"تنفيذ":"معاينة بدون تغيير"})`,"",
  "| المتجر | روابط العنوان القديم صُلّحت | صور موردين انتقلت | منها بالنسخة الأكبر | فشلت عند المورد | PNG موردين صارت WebP | قبل → بعد (MB) | صور ذكاء اصطناعي انضغطت | قبل → بعد (MB) | أرشيف انمسح بعد 30 يوم |","|---|---|---|---|---|---|---|---|---|---|",
  ...reports.map(r=>`| ${r.store} | ${r.ownFixed??"—"} | ${r.supplierLinks==null?"—":r.supplierCopied+r.supplierReused} | ${r.supplierLarger??"—"} | ${r.supplierFailed??"—"} | ${r.pngConverted??"—"} | ${r.pngConverted==null?"—":r.pngMbBefore+" → "+r.pngMbAfter} | ${r.aiCompressed??"—"} | ${r.aiCompressed==null?"—":r.aiMbBefore+" → "+r.aiMbAfter} | ${r.archiveExpired??"—"} |`)];
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join("\n")+"\n\n");
console.log(lines.join("\n"));
