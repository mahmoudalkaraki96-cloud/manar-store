// 1.11.0: licenses the stores enforce, closing and reopening, and the rebuilt console.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const license=require('../worker/store-license.ts'),stores=require('../platform/control/stores-api.ts');
const at=day=>Date.parse(day+'T10:00:00Z');
function d1(){
 const db=new DatabaseSync(':memory:');db.exec(read('platform/control/schema.sql'));
 const stmt=(sql,values=[])=>({bind:(...v)=>stmt(sql,v),first:async()=>db.prepare(sql).get(...values)||null,run:async()=>db.prepare(sql).run(...values),all:async()=>({results:db.prepare(sql).all(...values)})});
 return {db,PLATFORM_DB:{prepare:sql=>stmt(sql),batch:async list=>{const out=[];for(const s of list)out.push(await s.run());return out}}};
}
test('the store stays open until the end date, warns 7 days before, gives 3 grace days, then closes',()=>{
 const row={closed:0,expires_on:'2026-12-20'};
 assert.equal(license.licenseView(row,at('2026-12-01')).state,'open');
 assert.equal(license.licenseView(row,at('2026-12-14')).state,'warning');
 const last=license.licenseView(row,at('2026-12-20'));assert.equal(last.state,'warning');assert.equal(last.daysLeft,0);
 assert.equal(license.licenseView(row,at('2026-12-23')).state,'grace');
 const closed=license.licenseView(row,at('2026-12-24'));assert.equal(closed.state,'closed');assert.equal(closed.reason,'expired');assert.equal(closed.closesOn,'2026-12-24');
 assert.deepEqual([license.licenseView({closed:1,expires_on:'2030-01-01'},at('2026-12-01')).reason,license.licenseView(null).state,license.licenseView({expires_on:'nonsense'}).state],['manual','open','open']);
});
test('a missing table or a database error never closes a store',async()=>{
 license.resetLicenseCache();
 const view=await license.readLicense({prepare:()=>({first:async()=>{throw Error('no such table')}})});
 assert.equal(view.state,'open');license.resetLicenseCache();
});
test('the closed page escapes the store name',()=>{
 const page=license.closedStorePage('<script>x</script>');assert.equal(page.includes('<script>x'),false);assert.match(page,/مغلق مؤقتاً/);
});
test('renewal continues from the current end date, or from today once it ended',()=>{
 const now=at('2026-12-10');
 assert.deepEqual(stores.renewedLicense({starts_on:'2026-01-01',expires_on:'2027-01-31'},{months:1},now),{startsOn:'2026-01-01',expiresOn:'2027-02-28',kind:'renew_1'});
 assert.deepEqual(stores.renewedLicense({starts_on:'2025-01-01',expires_on:'2026-11-30'},{months:12},now),{startsOn:'2026-12-10',expiresOn:'2027-12-09',kind:'renew_12'});
 assert.deepEqual(stores.renewedLicense(null,{months:12},now),{startsOn:'2026-12-10',expiresOn:'2027-12-09',kind:'renew_12'});
 assert.equal(stores.renewedLicense(null,{months:5},now),null);
 assert.equal(stores.renewedLicense({starts_on:'2026-01-01',expires_on:'2027-01-01'},{expiresOn:'2025-12-31'},now),null);
 assert.equal(stores.renewedLicense(null,{expiresOn:'2026-02-30'},now),null);
 assert.equal(stores.renewedLicense(null,{expiresOn:'2027-03-01'},now).expiresOn,'2027-03-01');
});
test('installing gives running stores one year once, keeps saved licenses, and the API closes, reopens and renews',async()=>{
 const env=d1(),db=env.db;
 db.exec("INSERT INTO platform_stores(id,name_ar,status,created_at,updated_at) VALUES('manar','منار','active',0,0),('rokon','ركن','active',0,0),('new-one','جديد','queued',0,0)");
 db.exec("INSERT INTO platform_store_licenses(store_id,starts_on,expires_on,updated_at) VALUES('rokon','2026-01-01','2026-06-01',0)");
 db.exec(read('platform/control/stores-schema.sql'));db.exec(read('platform/control/stores-schema.sql'));
 const rows=db.prepare('SELECT store_id,expires_on FROM platform_store_licenses ORDER BY store_id').all();
 assert.equal(rows.length,2);assert.equal(rows.find(r=>r.store_id==='rokon').expires_on,'2026-06-01');
 assert.equal(db.prepare("SELECT COUNT(*) n FROM platform_license_history").get().n,2);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM platform_store_control").get().n,3);
 const origin='https://console.test',post=(p,body)=>new Request(origin+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await stores.storesApi(post('/api/stores/manar/close',{note:'غير مدفوع'}),env,'owner')).status,200);
 let dash=await (await stores.storesApi(new Request(origin+'/api/dashboard'),env,'owner')).json();
 let manar=dash.stores.find(s=>s.id==='manar');assert.equal(manar.view.state,'closed');assert.equal(manar.control.pending,true);
 assert.equal((await stores.storesApi(post('/api/stores/manar/open',{}),env,'owner')).status,200);
 assert.equal((await stores.storesApi(post('/api/stores/rokon/license',{months:12}),env,'owner')).status,200);
 assert.equal((await stores.storesApi(post('/api/stores/rokon/license',{months:7}),env,'owner')).status,400);
 assert.equal((await stores.storesApi(post('/api/stores/ghost/close',{}),env,'owner')).status,404);
 dash=await (await stores.storesApi(new Request(origin+'/api/dashboard'),env,'owner')).json();
 assert.equal(dash.stores.find(s=>s.id==='manar').control.closed,false);
 assert.ok(dash.stores.find(s=>s.id==='rokon').license.expiresOn>'2027-01-01');
 const history=await (await stores.storesApi(new Request(origin+'/api/stores/rokon/history'),env,'owner')).json();
 assert.equal(history.licenses[0].kind,'renew_12');assert.ok(history.events.some(e=>e.action==='store.license_saved'));
});
test('the store sync writes only changed stores into their own databases and reports failures',async()=>{
 const {syncStores,STORE_TABLE_SQL}=await import('../scripts/platform-store-control.mjs');
 const platform=new DatabaseSync(':memory:');platform.exec(read('platform/control/schema.sql'));
 platform.exec(`INSERT INTO platform_stores(id,name_ar,status,resources_json,created_at,updated_at) VALUES('manar','منار','active','{"databaseId":"${'a'.repeat(36)}"}',0,0),('broken','x','active','{}',0,0)`);
 platform.exec(read('platform/control/stores-schema.sql'));platform.exec("UPDATE platform_store_control SET closed=1 WHERE store_id='manar'");
 const storeDb=new DatabaseSync(':memory:'),dbs={['plat'.padEnd(36,'0')]:platform,['a'.repeat(36)]:storeDb};let writes=0;
 const cf={query:async(id,sql,params=[])=>{const db=dbs[id];if(/INSERT INTO store_license_state/.test(sql))writes++;if(/^\s*(SELECT|INSERT[\s\S]*RETURNING)/i.test(sql))return [{results:db.prepare(sql).all(...params)}];db.prepare(sql).run(...params);return [{results:[]}]}};
 const first=await syncStores({cf,platformDb:'plat'.padEnd(36,'0'),log:()=>{}});
 assert.deepEqual(first.stores.map(s=>s.status).sort(),['applied','failed']);
 const saved=storeDb.prepare('SELECT closed,grace_days FROM store_license_state').get();assert.equal(saved.closed,1);assert.equal(saved.grace_days,3);
 assert.equal(platform.prepare("SELECT sync_error FROM platform_store_control WHERE store_id='broken'").get().sync_error,'store_database_missing');
 await syncStores({cf,platformDb:'plat'.padEnd(36,'0'),log:()=>{}});assert.equal(writes,1);
 assert.match(STORE_TABLE_SQL,/IF NOT EXISTS/);
});
test('the rebuilt console page parses, keeps the shared pages and builds text without innerHTML',()=>{
 const {html}=require('../platform/control/ui.ts');const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.doesNotThrow(()=>new vm.Script(script));assert.equal(script.includes('innerHTML'),false);
 for(const id of ['storeGrid','details','detailBody','wizard','publishPage','accessPage','auditPage','data-page="access"','licenseMonths'])assert.ok(html.includes(id),id);
 assert.equal(html.includes('jobsPage'),false);
});
