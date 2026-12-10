// 1.11.0: copies each store's license end date and open/closed choice from the platform database into the
// store's own database (table store_license_state). The store enforces it by itself, including the expiry date.
// Runs every few minutes from .github/workflows/platform-store-control.yml. It also says whether a new store waits to be prepared.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {cloudflareClient} from './platform-cloudflare.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const GRACE_DAYS=3;
export const STORE_TABLE_SQL='CREATE TABLE IF NOT EXISTS store_license_state (id INTEGER PRIMARY KEY CHECK(id=1), closed INTEGER NOT NULL DEFAULT 0, expires_on TEXT, grace_days INTEGER NOT NULL DEFAULT 3, updated_at INTEGER NOT NULL)';
const rows=result=>result.flatMap(r=>r.results||[]);
export function desiredState(row){return {closed:Number(row.closed)===1?1:0,expires_on:/^\d{4}-\d{2}-\d{2}$/.test(row.expires_on||'')?row.expires_on:null,grace_days:GRACE_DAYS}}
export const stateHash=state=>JSON.stringify([state.closed,state.expires_on,state.grace_days]);
const DAY=86400000;
export async function syncStores({cf,platformDb,now=Date.now(),log=console.log}){
 const q=async(db,sql,params=[])=>rows(await cf.query(db,sql,params));
 const stores=await q(platformDb,`SELECT s.id,json_extract(s.resources_json,'$.databaseId') AS database_id,l.expires_on,COALESCE(c.closed,0) AS closed,c.synced_hash,c.synced_at
  FROM platform_stores s LEFT JOIN platform_store_licenses l ON l.store_id=s.id LEFT JOIN platform_store_control c ON c.store_id=s.id WHERE s.status='active'`);
 const results=[];
 for(const store of stores){
  const state=desiredState(store),hash=stateHash(state);
  // Rewrite once a day even without a change, so a store database restored from a backup gets its state back.
  if(store.synced_hash===hash&&now-Number(store.synced_at||0)<DAY){results.push({id:store.id,status:'current'});continue}
  try{
   if(!/^[a-f0-9-]{36}$/.test(store.database_id||''))throw Object.assign(Error('store_database_missing'),{code:'store_database_missing'});
   await q(store.database_id,STORE_TABLE_SQL);
   await q(store.database_id,'INSERT INTO store_license_state(id,closed,expires_on,grace_days,updated_at) VALUES(1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET closed=excluded.closed,expires_on=excluded.expires_on,grace_days=excluded.grace_days,updated_at=excluded.updated_at',[state.closed,state.expires_on,state.grace_days,now]);
   const saved=(await q(store.database_id,'SELECT closed,expires_on,grace_days FROM store_license_state WHERE id=1'))[0];
   if(stateHash(desiredState(saved||{}))!==hash)throw Object.assign(Error('store_state_not_verified'),{code:'store_state_not_verified'});
   await q(platformDb,'INSERT INTO platform_store_control(store_id,changed_at,synced_hash,synced_at,sync_error) VALUES(?,?,?,?,NULL) ON CONFLICT(store_id) DO UPDATE SET synced_hash=excluded.synced_hash,synced_at=excluded.synced_at,sync_error=NULL',[store.id,now,hash,now]);
   if(store.synced_hash!==hash)await q(platformDb,"INSERT INTO platform_audit(id,actor,action,store_id,details_json,created_at) VALUES(?,'platform-runner','store.control_applied',?,?,?)",[crypto.randomUUID(),store.id,JSON.stringify(state),now]);
   results.push({id:store.id,status:'applied',closed:state.closed,expiresOn:state.expires_on});
  }catch(error){
   const code=String(error.code||'store_sync_failed').replace(/[^a-z0-9_]/gi,'_').slice(0,80);
   await q(platformDb,'UPDATE platform_store_control SET sync_error=? WHERE store_id=?',[code,store.id]).catch(()=>{});
   results.push({id:store.id,status:'failed',code});
  }
 }
 const queued=await q(platformDb,"SELECT COUNT(*) AS n FROM platform_jobs WHERE status='queued' AND operation='prepare'");
 const summary={stores:results,queuedPreparations:Number(queued[0]?.n||0)};log(JSON.stringify(summary));return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const settings=JSON.parse(fs.readFileSync(path.join(ROOT,'platform/control/settings.json'),'utf8')),resources=JSON.parse(fs.readFileSync(path.join(ROOT,'platform/control/resources.json'),'utf8'));
 if(resources.databaseName!==settings.databaseName){console.error('platform_database_mismatch');process.exit(1)}
 const cf=cloudflareClient(settings.accountId,process.env.CLOUDFLARE_API_TOKEN);
 syncStores({cf,platformDb:resources.databaseId}).then(summary=>{
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'prepare='+(summary.queuedPreparations?'true':'false')+'\n');
  if(summary.stores.some(s=>s.status==='failed'))process.exitCode=1;
 }).catch(error=>{console.error(String(error.code||error.message||'store_control_failed'));process.exitCode=1});
}
