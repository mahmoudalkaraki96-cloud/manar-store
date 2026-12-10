const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const auth=require('../platform/control/console-auth.ts');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function d1(){
 const db=new DatabaseSync(':memory:');db.exec(read('platform/control/auth-schema.sql'));db.exec("CREATE TABLE platform_audit(id TEXT PRIMARY KEY,actor TEXT,action TEXT,store_id TEXT,details_json TEXT,created_at INTEGER)");
 const stmt=(sql,values=[])=>({bind:(...v)=>stmt(sql,v),first:async()=>db.prepare(sql).get(...values)||null,run:async()=>db.prepare(sql).run(...values),all:async()=>({results:db.prepare(sql).all(...values)})});
 return {db,PLATFORM_DB:{prepare:sql=>stmt(sql),batch:async list=>{const out=[];for(const s of list)out.push(await s.run());return out}}};
}
const origin='https://console.test';
const post=(p,body,headers={})=>new Request(origin+p,{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':'1.2.3.4',...headers},body:JSON.stringify(body)});
const cookieOf=r=>(r.headers.get('set-cookie')||'').split(';')[0];
test('1.10.19: owner sets a username and password, then signs in with them only',async()=>{
 const env=d1();
 let r=await auth.consoleAuthApi(post('/api/console/credentials',{username:'owner',password:'short'}),env,null);assert.equal(r.status,401,'needs to be signed in first');
 r=await auth.consoleAuthApi(post('/api/console/credentials',{username:'owner',password:'short'}),env,'me@cloudflare');assert.equal(r.status,400);
 r=await auth.consoleAuthApi(post('/api/console/credentials',{username:'owner',password:'Corner-2026-strong'}),env,'me@cloudflare');assert.equal(r.status,200);
 const row=env.db.prepare('SELECT * FROM platform_console_owner').get();assert.equal(row.username,'owner');assert.doesNotMatch(row.password_hash,/Corner/);assert.equal(row.iterations,100000);
 r=await auth.consoleAuthApi(post('/api/console/login',{username:'owner',password:'wrong-password!'}),env,null);assert.equal(r.status,401);
 r=await auth.consoleAuthApi(post('/api/console/login',{username:'Owner',password:'Corner-2026-strong'}),env,null);assert.equal(r.status,200);
 const setCookie=r.headers.get('set-cookie');assert.match(setCookie,/^__Host-console_session=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200$/);
 const req=new Request(origin+'/',{headers:{cookie:cookieOf(r)}});assert.equal(await auth.sessionIdentity(req,env),'console:owner');
 assert.equal(await auth.sessionIdentity(req,env,Date.now()+13*3600_000),null,'expires after 12 hours');
 assert.doesNotMatch(JSON.stringify(env.db.prepare('SELECT * FROM platform_console_sessions').all()),new RegExp(cookieOf(r).split('=')[1]),'only the token hash is stored');
 r=await auth.consoleAuthApi(post('/api/console/credentials',{username:'owner',password:'Another-pass-99',currentPassword:'bad'}),env,'console:owner');assert.equal(r.status,403,'changing it from a password session needs the current one');
 r=await auth.consoleAuthApi(post('/api/console/logout',{},{cookie:cookieOf(r)}),env,'console:owner');assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
});
test('1.10.19: five wrong passwords lock that address for 15 minutes, even with the right password',async()=>{
 const env=d1();await auth.consoleAuthApi(post('/api/console/credentials',{username:'owner',password:'Corner-2026-strong'}),env,'me@cloudflare');
 for(let i=0;i<5;i++)assert.equal((await auth.consoleAuthApi(post('/api/console/login',{username:'owner',password:'nope-nope-'+i}),env,null)).status,401);
 const locked=await auth.consoleAuthApi(post('/api/console/login',{username:'owner',password:'Corner-2026-strong'}),env,null);assert.equal(locked.status,429);
 const other=await auth.consoleAuthApi(post('/api/console/login',{username:'owner',password:'Corner-2026-strong'},{'cf-connecting-ip':'9.9.9.9'}),env,null);assert.equal(other.status,200,'another address is not locked');
 const later=await auth.consoleAuthApi(post('/api/console/login',{username:'owner',password:'Corner-2026-strong'}),env,null,Date.now()+16*60_000);assert.equal(later.status,200);
});
test('1.10.19: cross-site posts are refused and the worker sends visitors without a session to /login',async()=>{
 const env=d1();const r=await auth.consoleAuthApi(new Request(origin+'/api/console/login',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'}),env,null);assert.equal(r.status,403);
 const worker=read('platform/control/worker.ts');
 assert.match(worker,/url\.pathname==='\/login'/);assert.match(worker,/Response\.redirect\(url\.origin\+'\/login',302\)/);assert.match(worker,/session\|\|await previewIdentity/);
 assert.match(read('scripts/platform-provision.mjs'),/auth-schema\.sql/);
 assert.match(read('platform/control/ui.ts'),/data-page="access"/);
});
