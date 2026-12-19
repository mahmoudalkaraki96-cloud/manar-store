import {MONITOR_LIMITS,monitorAlerts,monitorLevel} from './monitor-model';
type Statement={bind(...values:unknown[]):Statement;first<T=Record<string,unknown>>():Promise<T|null>};
type Env={PLATFORM_DB:{prepare(sql:string):Statement}};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
// 1.13.0: GET /api/monitor returns the newest snapshot, the plan limits and the alerts computed now.
export async function monitorApi(request:Request,env:Env):Promise<Response|null>{
 const url=new URL(request.url);if(url.pathname!=='/api/monitor')return null;
 if(request.method!=='GET')return json({error:'الطريقة غير مسموحة.'},405);
 let snapshot:Record<string,unknown>|null=null;
 try{const row=await env.PLATFORM_DB.prepare("SELECT snapshot_json FROM platform_monitor WHERE id='latest'").first<{snapshot_json:string}>();if(row)snapshot=JSON.parse(row.snapshot_json)}catch(error){if(!/no such table/i.test(String((error as Error)?.message)))throw error}
 const alerts=monitorAlerts(snapshot);
 return json({snapshot,limits:MONITOR_LIMITS,alerts,level:monitorLevel(alerts),now:Date.now()});
}
