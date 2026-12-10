// 1.10.19: publish the ready release from GitHub, without opening the console.
// Same plan and checks as the console's «نشر» button (publishing-model.ts), recorded with actor github:<user>,
// then the release runner is started through its deploy hook and the script waits for every store's result.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {ROOT,PUBLISHING,client,query,ReleaseFailure,safeError} from './platform-publish-common.mjs';

export async function loadModel(){
 const source=fs.readFileSync(path.join(ROOT,'platform/control/publishing-model.ts'),'utf8');
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'publish-model-')),'publishing-model.mjs');
 fs.writeFileSync(file,out);return import(pathToFileURL(file).href);
}

export function parseStores(value){
 const text=String(value||'all').trim().toLowerCase();
 if(text==='all'||!text)return {selector:'all',storeIds:[]};
 const storeIds=[...new Set(text.split(/[\s,]+/).filter(Boolean))].sort();
 if(!storeIds.length||storeIds.some(id=>!/^[a-z][a-z0-9-]{2,30}$/.test(id)))throw new ReleaseFailure('invalid_store_list');
 return {selector:'selected',storeIds};
}

export async function publishRelease({cf,model,stores='all',actor='github',fetcher=fetch,wait=true,now=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=console.log}){
 const release=(await query(cf,"SELECT * FROM platform_releases WHERE status='ready' ORDER BY created_at DESC LIMIT 1"))[0];
 if(!release)throw new ReleaseFailure('no_ready_release');
 const chosen=model.selection({releaseId:release.id,...parseStores(stores)});
 const storeRows=await query(cf,'SELECT * FROM platform_stores ORDER BY id');
 const plan=model.buildReleasePlan(release,storeRows,chosen),hash=await model.planHash(plan,String(release.manifest_json));
 for(const t of plan.targets)log(JSON.stringify({store:t.storeId,current:t.currentVersion,next:t.version,willDeploy:t.willDeploy,blocked:t.blockedReason||undefined}));
 if(plan.blocked)throw new ReleaseFailure('plan_blocked');
 if(!plan.deployCount){log(JSON.stringify({releaseId:release.id,status:'already_current'}));return {status:'already_current',targets:[]}}
 const hooks=await cf.call('/builds/workers/'+PUBLISHING.runnerWorker+'/deploy_hooks'),list=Array.isArray(hooks)?hooks:hooks?.deploy_hooks||[];
 const hook=list.find(h=>h.deploy_hook_name==='platform-owner-publish'&&h.branch===PUBLISHING.runnerBranch);
 if(!/^[a-f0-9-]{36}$/.test(hook?.deploy_hook_uuid||''))throw new ReleaseFailure('runner_hook_missing');
 const id=randomUUID(),at=now();
 await query(cf,"INSERT INTO platform_release_batches(id,release_id,selector,actor,plan_hash,request_key,manifest_snapshot_json,force_redeploy,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",[id,chosen.releaseId,chosen.selector,actor,hash,randomUUID(),String(release.manifest_json),0,at,at]);
 try{
  for(const t of plan.targets)await query(cf,'INSERT INTO platform_release_targets(id,batch_id,store_id,track,version,revision,snapshot_json,status,stage,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[randomUUID(),id,t.storeId,t.track,t.version,t.revision,JSON.stringify(t.snapshot),t.willDeploy?'queued':'skipped',t.willDeploy?'queued':'already_current',at,at]);
 }catch(error){
  await query(cf,"UPDATE platform_release_targets SET status='cancelled',stage='cancelled',updated_at=? WHERE batch_id=? AND status='queued'",[now(),id]);
  await query(cf,"UPDATE platform_release_batches SET status='cancelled',error_code='target_busy',updated_at=? WHERE id=?",[now(),id]);
  throw new ReleaseFailure('store_release_in_progress');
 }
 await query(cf,'INSERT INTO platform_audit(id,actor,action,store_id,details_json,created_at) VALUES(?,?,?,?,?,?)',[randomUUID(),actor,'release.requested',null,JSON.stringify({batchId:id,releaseId:chosen.releaseId,stores:plan.targets.map(t=>t.storeId),force:false,source:'github'}),now()]);
 const response=await fetcher('https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/'+hook.deploy_hook_uuid,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.success!==true||!/^[a-f0-9-]{36}$/.test(data.result?.build_uuid||'')){
  await query(cf,"UPDATE platform_release_batches SET status='dispatch_failed',error_code='build_trigger_failed',updated_at=? WHERE id=? AND status='queued'",[now(),id]);
  throw new ReleaseFailure('runner_start_failed');
 }
 await query(cf,"UPDATE platform_release_batches SET build_id=?,error_code=NULL,updated_at=? WHERE id=? AND status IN ('queued','dispatch_failed')",[data.result.build_uuid,now(),id]);
 log(JSON.stringify({batchId:id,releaseId:chosen.releaseId,runner:'started'}));
 if(!wait)return {status:'started',batchId:id};
 const deadline=now()+25*60_000;
 for(;;){
  const targets=await query(cf,'SELECT store_id,version,status,stage,error_code FROM platform_release_targets WHERE batch_id=? ORDER BY store_id',[id]);
  if(targets.every(t=>!['queued','running'].includes(t.status))){
   for(const t of targets)log(JSON.stringify(t));
   if(targets.some(t=>t.status==='failed'||t.status==='cancelled'))throw new ReleaseFailure('some_stores_failed');
   return {status:'succeeded',batchId:id,targets};
  }
  if(now()>deadline){for(const t of targets)log(JSON.stringify(t));throw new ReleaseFailure('release_wait_timeout')}
  await sleep(20000);
 }
}

if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const actor='github:'+String(process.env.GITHUB_ACTOR||'actions').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,40);
 publishRelease({cf:client(),model:await loadModel(),stores:process.env.PUBLISH_STORES||'all',actor}).catch(error=>{console.error(JSON.stringify({code:safeError(error)}));process.exitCode=1});
}
