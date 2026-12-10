/* 1.10.19: the console's own sign-in with a username and a password.
   Passwords are kept only as PBKDF2-SHA256 hashes. Sessions are random tokens kept as SHA-256 hashes,
   in an HttpOnly, Secure, SameSite=Strict cookie for 12 hours. Wrong passwords lock sign-in for 15 minutes. */
interface Statement{bind(...values:unknown[]):Statement;first<T=Record<string,unknown>>():Promise<T|null>;run():Promise<unknown>}
export interface ConsoleAuthEnv{PLATFORM_DB:{prepare(sql:string):Statement;batch(statements:Statement[]):Promise<unknown[]>}}

export const SESSION_COOKIE='__Host-console_session';
export const SESSION_MS=12*3600_000;
export const LOCK_MS=15*60_000;
export const IP_FAILURES=5;
export const GLOBAL_FAILURES=20;
export const ITERATIONS=100_000;
const USERNAME=/^[a-zA-Z0-9._-]{3,40}$/;

const hex=(bytes:ArrayBuffer|Uint8Array)=>Array.from(bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const fromHex=(value:string):Uint8Array<ArrayBuffer>=>new Uint8Array((value.match(/../g)||[]).map(h=>parseInt(h,16)));
const json=(body:unknown,status=200,headers:Record<string,string>={})=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',...headers}});

export async function hashPassword(password:string,salt:Uint8Array<ArrayBuffer>,iterations=ITERATIONS){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256));
}
export async function sha256(value:string){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))}
function sameText(a:string,b:string){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0}
export function passwordProblem(password:string,username:string){
 if(password.length<10)return 'كلمة السر لازم تكون 10 حروف أو أكثر.';
 if(password.length>200)return 'كلمة السر طويلة كثير.';
 if(password.toLowerCase().includes(username.toLowerCase()))return 'كلمة السر ما لازم تحتوي اسم المستخدم.';
 if(new Set(password).size<5)return 'كلمة السر سهلة كثير. استعمل حروف وأرقام مختلفة.';
 return '';
}
function cookieValue(request:Request){return (request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+'='))?.slice(SESSION_COOKIE.length+1)||''}
export const sessionCookie=(token:string,maxAge:number)=>`${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

export async function sessionIdentity(request:Request,env:ConsoleAuthEnv,now=Date.now()){
 const token=cookieValue(request);if(!/^[a-f0-9]{64}$/.test(token))return null;
 try{
  const row=await env.PLATFORM_DB.prepare('SELECT username,expires_at FROM platform_console_sessions WHERE token_hash=?').bind(await sha256(token)).first<{username:string;expires_at:number}>();
  if(!row||Number(row.expires_at)<=now)return null;
  return 'console:'+row.username;
 }catch{return null}
}
async function body(request:Request){const raw=await request.text();if(raw.length>2000)throw Error('too_large');const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('bad');return value as Record<string,unknown>}
const audit=(env:ConsoleAuthEnv,actor:string,action:string,details:unknown={})=>env.PLATFORM_DB.prepare('INSERT INTO platform_audit(id,actor,action,store_id,details_json,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,action,null,JSON.stringify(details),Date.now());

async function locked(env:ConsoleAuthEnv,keys:string[],now:number){
 for(const key of keys){const row=await env.PLATFORM_DB.prepare('SELECT locked_until FROM platform_console_attempts WHERE key=?').bind(key).first<{locked_until:number}>();if(row&&Number(row.locked_until)>now)return Number(row.locked_until)}
 return 0;
}
async function fail(env:ConsoleAuthEnv,key:string,limit:number,now:number){
 await env.PLATFORM_DB.prepare(`INSERT INTO platform_console_attempts(key,failures,locked_until,updated_at) VALUES(?,1,0,?)
  ON CONFLICT(key) DO UPDATE SET failures=CASE WHEN platform_console_attempts.locked_until>0 AND platform_console_attempts.locked_until<=excluded.updated_at THEN 1 ELSE platform_console_attempts.failures+1 END,
  locked_until=CASE WHEN platform_console_attempts.locked_until>0 AND platform_console_attempts.locked_until<=excluded.updated_at THEN 0 WHEN platform_console_attempts.failures+1>=? THEN ? ELSE platform_console_attempts.locked_until END,
  updated_at=excluded.updated_at`).bind(key,now,limit,now+LOCK_MS).run();
}

/* Routes that work without being signed in: the login page itself, login and logout. */
export async function consoleAuthApi(request:Request,env:ConsoleAuthEnv,actor:string|null,now=Date.now()):Promise<Response|null>{
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/api/console/'))return null;
 if(request.method!=='GET'&&(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return json({error:'مصدر الطلب غير مسموح.'},403);
 try{
  if(request.method==='POST'&&url.pathname==='/api/console/login'){
   const input=await body(request),username=String(input.username||'').trim(),password=String(input.password||'');
   const ip=(request.headers.get('cf-connecting-ip')||'unknown').slice(0,64),keys=['ip:'+ip,'all'];
   const until=await locked(env,keys,now);
   if(until)return json({error:'محاولات كثيرة غلط. جرّب بعد '+Math.ceil((until-now)/60000)+' دقيقة.'},429);
   const owner=await env.PLATFORM_DB.prepare('SELECT username,password_hash,salt,iterations FROM platform_console_owner WHERE id=1').first<{username:string;password_hash:string;salt:string;iterations:number}>();
   const salt=owner?fromHex(owner.salt):new Uint8Array(16),candidate=await hashPassword(password,salt,owner?Number(owner.iterations):ITERATIONS);
   const ok=Boolean(owner&&USERNAME.test(username)&&sameText(username.toLowerCase(),owner.username.toLowerCase())&&sameText(candidate,owner.password_hash));
   if(!ok){
    await fail(env,'ip:'+ip,IP_FAILURES,now);await fail(env,'all',GLOBAL_FAILURES,now);
    await audit(env,'console:?','console.login_failed',{ip}).run();
    return json({error:owner?'اسم المستخدم أو كلمة السر غلط.':'لسا ما انعمل حساب دخول للوحة.'},401);
   }
   const token=hex(crypto.getRandomValues(new Uint8Array(32)));
   await env.PLATFORM_DB.batch([
    env.PLATFORM_DB.prepare('DELETE FROM platform_console_sessions WHERE expires_at<=?').bind(now),
    env.PLATFORM_DB.prepare('INSERT INTO platform_console_sessions(token_hash,username,created_at,expires_at) VALUES(?,?,?,?)').bind(await sha256(token),owner!.username,now,now+SESSION_MS),
    env.PLATFORM_DB.prepare("DELETE FROM platform_console_attempts WHERE key=?").bind('ip:'+ip),
    audit(env,'console:'+owner!.username,'console.login',{ip}),
   ]);
   return json({ok:true},200,{'set-cookie':sessionCookie(token,SESSION_MS/1000)});
  }
  if(request.method==='POST'&&url.pathname==='/api/console/logout'){
   const token=cookieValue(request);
   if(/^[a-f0-9]{64}$/.test(token))await env.PLATFORM_DB.prepare('DELETE FROM platform_console_sessions WHERE token_hash=?').bind(await sha256(token)).run();
   return json({ok:true},200,{'set-cookie':sessionCookie('',0)});
  }
  if(!actor)return json({error:'سجّل الدخول أولاً.'},401);
  if(request.method==='GET'&&url.pathname==='/api/console/credentials'){
   const owner=await env.PLATFORM_DB.prepare('SELECT username,updated_at FROM platform_console_owner WHERE id=1').first<{username:string;updated_at:number}>();
   return json({configured:Boolean(owner),username:owner?.username||'',updatedAt:owner?.updated_at||null,signedInWith:actor.startsWith('console:')?'password':'cloudflare'});
  }
  if(request.method==='POST'&&url.pathname==='/api/console/credentials'){
   const input=await body(request),username=String(input.username||'').trim(),password=String(input.password||''),current=String(input.currentPassword||'');
   if(!USERNAME.test(username))return json({error:'اسم المستخدم من 3 لـ40 حرف إنجليزي أو رقم (ومسموح . _ -).'},400);
   const problem=passwordProblem(password,username);if(problem)return json({error:problem},400);
   const owner=await env.PLATFORM_DB.prepare('SELECT password_hash,salt,iterations FROM platform_console_owner WHERE id=1').first<{password_hash:string;salt:string;iterations:number}>();
   if(owner&&actor.startsWith('console:')&&!sameText(await hashPassword(current,fromHex(owner.salt),Number(owner.iterations)),owner.password_hash))return json({error:'كلمة السر الحالية غلط.'},403);
   const salt=crypto.getRandomValues(new Uint8Array(16)),hash=await hashPassword(password,salt);
   await env.PLATFORM_DB.batch([
    env.PLATFORM_DB.prepare(`INSERT INTO platform_console_owner(id,username,password_hash,salt,iterations,created_at,updated_at) VALUES(1,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET username=excluded.username,password_hash=excluded.password_hash,salt=excluded.salt,iterations=excluded.iterations,updated_at=excluded.updated_at`).bind(username,hash,hex(salt),ITERATIONS,now,now),
    env.PLATFORM_DB.prepare('DELETE FROM platform_console_sessions').bind(),
    audit(env,actor,'console.credentials_saved',{username}),
   ]);
   return json({ok:true,signInAgain:actor.startsWith('console:')},200,actor.startsWith('console:')?{'set-cookie':sessionCookie('',0)}:{});
  }
  return json({error:'مسار غير موجود.'},404);
 }catch{return json({error:'تعذر تنفيذ الطلب.'},400)}
}
