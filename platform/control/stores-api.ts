// 1.11.0: the company view of the stores: one dashboard, licenses, closing and reopening.
// The choices are saved here; scripts/platform-store-control.mjs copies them into each store's own database.
import {licenseView,hebronDay,validDay,addDays,LICENSE_GRACE_DAYS,LICENSE_WARNING_DAYS} from '../../worker/store-license';
import {publicRecord} from './model';
interface Statement{bind(...values:unknown[]):Statement;all<T=Record<string,unknown>>():Promise<{results:T[]}>;first<T=Record<string,unknown>>():Promise<T|null>;run():Promise<unknown>}
export interface StoresEnv{PLATFORM_DB:{prepare(sql:string):Statement;batch(statements:Statement[]):Promise<unknown[]>}}
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
export const LICENSE_PERIODS=[1,3,6,12,24];
export function addMonths(day:string,months:number){
 const [y,m,d]=day.split('-').map(Number),target=new Date(Date.UTC(y,m-1+months,1)),last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
 target.setUTCDate(Math.min(d,last));return target.toISOString().slice(0,10);
}
/** A renewal continues from the current end date while the license is still valid, otherwise from today. */
export function renewedLicense(current:{starts_on:string;expires_on:string}|null,input:Record<string,unknown>,now=Date.now()){
 const today=hebronDay(now),startsOn=current?.starts_on||today;
 if(input.expiresOn!==undefined){
  if(!validDay(input.expiresOn)||input.expiresOn<startsOn||input.expiresOn>addMonths(today,120))return null;
  return {startsOn,expiresOn:input.expiresOn,kind:'custom'};
 }
 const months=Number(input.months);if(!LICENSE_PERIODS.includes(months))return null;
 const from=current&&current.expires_on>=today?addDays(current.expires_on,1):today;
 return {startsOn:current&&current.expires_on>=today?startsOn:today,expiresOn:addDays(addMonths(from,months),-1),kind:'renew_'+months};
}
const audit=(env:StoresEnv,actor:string,action:string,id:string,details:unknown={})=>env.PLATFORM_DB.prepare('INSERT INTO platform_audit(id,actor,action,store_id,details_json,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,action,id,JSON.stringify(details),Date.now());
async function body(request:Request){const raw=await request.text();if(raw.length>4000)throw new SyntaxError('too_large');const value=raw?JSON.parse(raw):{};if(!value||Array.isArray(value)||typeof value!=='object')throw new SyntaxError('invalid');return value as Record<string,unknown>}
export function controlState(control:Record<string,unknown>|null){
 const changed=Number(control?.changed_at||0),synced=Number(control?.synced_at||0);
 return {closed:Number(control?.closed)===1,note:control?.closed_note||null,closedAt:control?.closed_at||null,pending:!synced||synced<changed,syncedAt:synced||null,syncError:control?.sync_error||null};
}
export async function storesApi(request:Request,env:StoresEnv,actor:string):Promise<Response|null>{
 const url=new URL(request.url),db=env.PLATFORM_DB;
 if(request.method==='GET'&&url.pathname==='/api/dashboard'){
  const [stores,licenses,controls,sizes,jobs]=await Promise.all([
   db.prepare('SELECT * FROM platform_stores ORDER BY created_at,id').all(),
   db.prepare('SELECT store_id,starts_on,expires_on,renewed_at FROM platform_store_licenses').all(),
   db.prepare('SELECT * FROM platform_store_control').all(),
   db.prepare(`SELECT d.store_id,d.bytes,d.sampled_at FROM platform_database_samples d JOIN (SELECT store_id,MAX(sampled_at) at FROM platform_database_samples GROUP BY store_id) l ON l.store_id=d.store_id AND l.at=d.sampled_at`).all(),
   db.prepare(`SELECT j.store_id,j.status,j.stage,j.error_code,j.updated_at FROM platform_jobs j JOIN (SELECT store_id,MAX(created_at) at FROM platform_jobs GROUP BY store_id) l ON l.store_id=j.store_id AND l.at=j.created_at`).all(),
  ]);
  const by=(rows:{results:Record<string,unknown>[]})=>new Map(rows.results.map(r=>[String(r.store_id),r]));
  const lic=by(licenses),ctl=by(controls),size=by(sizes),job=by(jobs),now=Date.now();
  return json({today:hebronDay(now),graceDays:LICENSE_GRACE_DAYS,warningDays:LICENSE_WARNING_DAYS,ceilingBytes:10_000_000_000,stores:stores.results.map(row=>{
   const id=String(row.id),license=lic.get(id)||null,control=ctl.get(id)||null,view=licenseView(license?{closed:Number(control?.closed)===1,expires_on:String(license.expires_on)}:{closed:Number(control?.closed)===1},now);
   return {...publicRecord(row),license:license?{startsOn:license.starts_on,expiresOn:license.expires_on,renewedAt:license.renewed_at}:null,view,control:controlState(control),dbBytes:size.get(id)?.bytes??null,job:job.get(id)||null};
  })});
 }
 const match=url.pathname.match(/^\/api\/stores\/([a-z0-9-]+)\/(license|close|open|history)$/);
 if(!match)return null;
 const id=match[1],action=match[2];
 const store=await db.prepare('SELECT id,status FROM platform_stores WHERE id=?').bind(id).first();
 if(!store)return json({error:'المتجر غير موجود.'},404);
 if(request.method==='GET'&&action==='history'){
  const [licenses,events]=await Promise.all([
   db.prepare('SELECT starts_on,expires_on,kind,actor,created_at FROM platform_license_history WHERE store_id=? ORDER BY created_at DESC LIMIT 30').bind(id).all(),
   db.prepare('SELECT actor,action,details_json,created_at FROM platform_audit WHERE store_id=? ORDER BY created_at DESC LIMIT 40').bind(id).all(),
  ]);
  return json({licenses:licenses.results,events:events.results});
 }
 if(request.method!=='POST')return json({error:'المسار غير موجود.'},404);
 const input=await body(request),now=Date.now();
 const touch=db.prepare('INSERT INTO platform_store_control(store_id,changed_at) VALUES(?,?) ON CONFLICT(store_id) DO UPDATE SET changed_at=excluded.changed_at').bind(id,now);
 if(action==='license'){
  const current=await db.prepare('SELECT starts_on,expires_on FROM platform_store_licenses WHERE store_id=?').bind(id).first<{starts_on:string;expires_on:string}>();
  const next=renewedLicense(current,input,now);
  if(!next)return json({error:'اختر مدة صالحة، أو تاريخ انتهاء صالح خلال 10 سنوات.'},400);
  await db.batch([
   db.prepare(`INSERT INTO platform_store_licenses(store_id,starts_on,expires_on,renewed_at,updated_at) VALUES(?,?,?,?,?)
    ON CONFLICT(store_id) DO UPDATE SET starts_on=excluded.starts_on,expires_on=excluded.expires_on,renewed_at=excluded.renewed_at,updated_at=excluded.updated_at`).bind(id,next.startsOn,next.expiresOn,now,now),
   db.prepare('INSERT INTO platform_license_history(id,store_id,starts_on,expires_on,kind,actor,created_at) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,next.startsOn,next.expiresOn,next.kind,actor,now),
   touch,audit(env,actor,'store.license_saved',id,next),
  ]);
  return json({ok:true,license:next});
 }
 const note=typeof input.note==='string'?input.note.trim().slice(0,200):'';
 if(action==='close'){
  await db.batch([db.prepare(`INSERT INTO platform_store_control(store_id,closed,closed_note,closed_at,closed_by,changed_at) VALUES(?,1,?,?,?,?)
   ON CONFLICT(store_id) DO UPDATE SET closed=1,closed_note=excluded.closed_note,closed_at=excluded.closed_at,closed_by=excluded.closed_by,changed_at=excluded.changed_at`).bind(id,note||null,now,actor,now),audit(env,actor,'store.closed',id,{note})]);
  return json({ok:true});
 }
 await db.batch([db.prepare(`INSERT INTO platform_store_control(store_id,closed,changed_at) VALUES(?,0,?)
  ON CONFLICT(store_id) DO UPDATE SET closed=0,closed_note=NULL,closed_at=NULL,closed_by=NULL,changed_at=excluded.changed_at`).bind(id,now),audit(env,actor,'store.reopened',id)]);
 return json({ok:true});
}
