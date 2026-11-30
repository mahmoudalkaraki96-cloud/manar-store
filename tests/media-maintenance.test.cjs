const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('1.10.4: supplier images are copied in, larger copy first, with a backup before links change',()=>{
 const s=read('scripts/media-maintenance.mjs');
 assert.ok(s.includes('export const SUPPLIER_HOSTS=["jabaristore.com","dofesh.ps"];'));
 assert.ok(s.includes('"-IDX.$1"),url]:[url]'),'IDX first, then the original link');
 assert.ok(s.includes('imports/supplier/'));
 assert.ok(s.indexOf('backups/media-links/')<s.indexOf('await updateLinks(store,changes)'),'backup is written before the update');
 assert.ok(s.includes('WHERE url IN ('),'only the exact old links are updated');
 assert.match(s,/for\(let i=0;i<changes\.length;i\+=33\)/,'stays under the 100 bound values limit');
 assert.ok(s.includes('if(keys.has(key))changes.push'),'old-address links change only when the file is in the bucket');
 assert.ok(s.includes('const MODE=(process.env.MODE||"apply").trim(),APPLY=MODE==="apply";'));
});
test('1.10.4: AI images are compressed at 90 with a 30-day archive',()=>{
 const s=read('scripts/media-maintenance.mjs');
 assert.ok(s.includes('export const AI={prefix:"edited/",minBytes:600_000,quality:90,minSaving:0.2,archive:"archive/ai-lossless/",archiveDays:30};'));
 assert.ok(s.indexOf('await r2Put(store,AI.archive+o.key,original')<s.indexOf('await r2Put(store,o.key,output'),'archive copy before replacing');
 assert.ok(s.includes('if(!isLossless('),'only uncompressed images are touched');
});
test('1.10.4: the nightly workflow runs the upkeep before thumbnails; Rokon imports write store paths',()=>{
 const y=read('.github/workflows/warm-thumbnails.yml');
 assert.ok(y.indexOf('run: node scripts/media-maintenance.mjs')>0&&y.indexOf('run: node scripts/media-maintenance.mjs')<y.indexOf('run: node scripts/warm-thumbnails.mjs'));
 assert.ok(y.includes("options: [apply, preview, skip]"));
 const r=read('tools/rokon_import/rokon_import.py');
 assert.ok(r.includes("mapping[url]='/media/imports/'+digest+'.webp'"));
 assert.ok(!r.includes("public_origin.rstrip('/')+'/media/"));
});
