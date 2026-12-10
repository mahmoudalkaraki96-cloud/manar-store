import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {publishRelease,loadModel,parseStores} from '../scripts/platform-publish-release.mjs';
const HOOK='11111111-1111-4111-8111-111111111111',BUILD='22222222-2222-4222-8222-222222222222';
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync('platform/control/schema.sql','utf8'));sql.exec(fs.readFileSync('platform/control/publishing-schema.sql','utf8'));
 const manifest={schemaVersion:1,variants:{shared:{version:'1.10.19',revision:'a'.repeat(40),artifactKey:'releases/r1/shared.tar.gz',sha256:'b'.repeat(64),surfaces:['storefront']}},certifications:{}};
 for(const id of ['manar','rokon']){const r={storefrontWorker:id+'-store',databaseId:'db-'+id,databaseName:id+'-db',mediaBucket:id+'-media',storefrontUrl:'https://'+id+'.example'};sql.prepare("INSERT INTO platform_stores(id,name_ar,status,resources_json,app_version,app_revision,created_at,updated_at) VALUES(?,?,'active',?,'1.10.17',?,0,0)").run(id,id,JSON.stringify(r),'0'.repeat(40));manifest.certifications[id]={track:'shared',worker:r.storefrontWorker,databaseId:r.databaseId,mediaBucket:r.mediaBucket}}
 sql.prepare("INSERT INTO platform_releases(id,title,notes,manifest_json,status,created_at) VALUES('release-1','t','',?,'ready',1)").run(JSON.stringify(manifest));
 const calls=[];
 const cf={async query(_db,q,params=[]){const st=sql.prepare(q);return [{results:/^\s*select/i.test(q)?st.all(...params):(st.run(...params),[])}]},async call(route){calls.push(route);return [{deploy_hook_name:'platform-owner-publish',branch:'platform/release-runner',deploy_hook_uuid:HOOK}]}};
 const fetcher=async(url,init)=>{calls.push(url);assert.equal(init.method,'POST');return new Response(JSON.stringify({success:true,result:{build_uuid:BUILD}}))};
 return {sql,cf,calls,fetcher};
}
test('1.10.19: GitHub publish queues the same plan as the console, starts the runner and waits for the stores',async()=>{
 const {sql,cf,calls,fetcher}=fixture(),model=await loadModel();const logs=[];
 const result=await publishRelease({cf,model,fetcher,actor:'github:owner',log:l=>logs.push(l),sleep:async()=>{sql.prepare("UPDATE platform_release_targets SET status='succeeded',stage='complete'").run()}});
 assert.equal(result.status,'succeeded');assert.equal(result.targets.length,2);
 const batch=sql.prepare('SELECT * FROM platform_release_batches').get();assert.equal(batch.actor,'github:owner');assert.equal(batch.build_id,BUILD);assert.equal(batch.release_id,'release-1');
 assert.ok(calls.some(c=>String(c).endsWith('/deploy_hooks/'+HOOK)));
 assert.equal(sql.prepare("SELECT action FROM platform_audit").get().action,'release.requested');
});
test('1.10.19: one store only, nothing when already current, and a busy store is refused',async()=>{
 assert.deepEqual(parseStores('rokon'),{selector:'selected',storeIds:['rokon']});assert.deepEqual(parseStores(''),{selector:'all',storeIds:[]});assert.throws(()=>parseStores('ROKON;drop'));
 let f=fixture();const model=await loadModel();
 const r=await publishRelease({cf:f.cf,model,fetcher:f.fetcher,stores:'rokon',wait:false,log:()=>{}});assert.equal(r.status,'started');
 assert.deepEqual(f.sql.prepare('SELECT store_id FROM platform_release_targets').all().map(t=>t.store_id),['rokon']);
 await assert.rejects(publishRelease({cf:f.cf,model,fetcher:f.fetcher,stores:'rokon',wait:false,log:()=>{}}),/store_release_in_progress/);
 f=fixture();f.sql.prepare("UPDATE platform_stores SET app_version='1.10.19',app_revision=?").run('a'.repeat(40));
 assert.equal((await publishRelease({cf:f.cf,model,fetcher:f.fetcher,log:()=>{}})).status,'already_current');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM platform_release_batches').get().n,0);
});
