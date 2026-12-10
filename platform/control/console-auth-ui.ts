/* 1.10.19: the console sign-in page, and the "الدخول" page inside the console to set the username and password. */
export const loginHtml=String.raw`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>دخول · منصة المتاجر</title><style>
:root{font-family:Tahoma,Arial,sans-serif;color:#192b35;--accent:#137c73;--line:#dfe7eb}*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:#102e3b radial-gradient(circle at 20% 10%,#1d4e5f 0,#102e3b 55%)}
.box{width:min(400px,100%);background:#fff;border-radius:18px;padding:34px 28px 28px;box-shadow:0 24px 70px #0006}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:26px}.mark{width:46px;height:46px;border-radius:13px;background:#e7f2f0;color:var(--accent);display:grid;place-items:center;font-size:24px}
.brand b{display:block;font-size:19px}.brand small{display:block;color:#7a8b94;font-size:12px;margin-top:5px}
h1{font-size:17px;margin:0 0 18px}label{display:grid;gap:7px;font-size:13px;font-weight:700;color:#3b5360;margin-bottom:15px}
input{font:inherit;font-size:16px;width:100%;min-height:48px;padding:11px 13px;border:1px solid var(--line);border-radius:10px;background:#fbfcfd;direction:ltr;text-align:left}
input:focus{outline:2px solid #137c7355;border-color:var(--accent);background:#fff}
.pass{position:relative}.pass button{position:absolute;inset:0 0 0 auto;left:6px;right:auto;border:0;background:none;color:#5e7380;font:inherit;font-size:12px;cursor:pointer;padding:0 8px}
.go{width:100%;min-height:50px;border:0;border-radius:10px;background:var(--accent);color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer;margin-top:6px}.go:disabled{opacity:.6;cursor:default}
.error{background:#fdeceb;color:#a3433d;border-radius:9px;padding:10px 12px;font-size:13px;margin-bottom:14px}.hidden{display:none}
.foot{margin-top:20px;color:#8a9aa2;font-size:11px;line-height:1.8;text-align:center}
</style></head><body><main class="box"><div class="brand"><div class="mark">▦</div><div><b>منصة المتاجر</b><small>لوحة مالك المنصة</small></div></div>
<h1>تسجيل الدخول</h1><div id="error" class="error hidden" role="alert"></div>
<form id="form" novalidate><label>اسم المستخدم<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></label>
<label>كلمة السر<span class="pass"><input name="password" type="password" autocomplete="current-password" required maxlength="200"><button type="button" id="show" aria-label="إظهار كلمة السر">إظهار</button></span></label>
<button class="go" id="go">دخول</button></form>
<div class="foot">بعد 5 محاولات غلط، الدخول بيتسكّر 15 دقيقة.<br>الجلسة بتضل 12 ساعة.</div></main>
<script>(()=>{const f=document.getElementById('form'),e=document.getElementById('error'),go=document.getElementById('go'),p=f.elements.password;
document.getElementById('show').onclick=b=>{const s=p.type==='password';p.type=s?'text':'password';b.currentTarget.textContent=s?'إخفاء':'إظهار'};
f.elements.username.focus();
f.onsubmit=async ev=>{ev.preventDefault();e.classList.add('hidden');if(!f.elements.username.value.trim()||!p.value){e.textContent='اكتب اسم المستخدم وكلمة السر.';e.classList.remove('hidden');return}
go.disabled=true;go.textContent='لحظة…';try{const r=await fetch('/api/console/login',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify({username:f.elements.username.value.trim(),password:p.value})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'تعذر الدخول.');location.replace('/')}catch(x){e.textContent=x.message;e.classList.remove('hidden');p.value='';p.focus()}finally{go.disabled=false;go.textContent='دخول'}}})();</script></body></html>`;

export const accessMarkup=String.raw`<section id="accessPage" class="hidden"><div class="card"><div class="cardHead"><h2>الدخول للوحة</h2><button class="btn small" id="consoleLogout">خروج</button></div>
<div style="padding:22px;max-width:520px"><p class="muted" id="accessState">…</p>
<form id="accessForm" class="accessForm" novalidate><label>اسم المستخدم<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" required></label>
<label id="currentWrap" class="hidden">كلمة السر الحالية<input name="currentPassword" type="password" autocomplete="current-password" maxlength="200"></label>
<label>كلمة السر الجديدة<input name="password" type="password" autocomplete="new-password" maxlength="200" required></label>
<label>أعد كلمة السر<input name="confirm" type="password" autocomplete="new-password" maxlength="200" required></label>
<p class="muted">10 حروف أو أكثر، ومش لازم تحتوي اسم المستخدم. كلمة السر بتنحفظ مشفّرة وما حدا بيقدر يقرأها.</p>
<div id="accessError" class="notice error hidden" role="alert"></div><button class="btn primary" id="accessSave">حفظ</button></form></div></div></section>`;

export const accessStyle=`.accessForm label{display:grid;gap:6px;font-size:13px;font-weight:700;margin:0 0 14px}.accessForm input{border:1px solid var(--line);border-radius:8px;padding:11px 13px;background:#fbfcfd;direction:ltr;text-align:left;font-size:15px}`;

export const accessScript=String.raw`
async function refreshAccess(){try{const r=await fetch('/api/console/credentials',{credentials:'same-origin'});const d=await r.json();if(!r.ok)throw Error(d.error);
$('accessState').textContent=d.configured?('اسم المستخدم الحالي: '+d.username+'. داخل هلأ '+(d.signedInWith==='password'?'بكلمة السر.':'بحساب Cloudflare.')):'لسا ما في اسم مستخدم وكلمة سر للوحة. اختارهم هون، وبعدها بتقدر تدخل من صفحة /login.';
$('accessForm').elements.username.value=d.username||'';$('currentWrap').classList.toggle('hidden',!(d.configured&&d.signedInWith==='password'));}catch(e){$('accessState').textContent=e.message||'تعذر قراءة حالة الدخول.'}}
$('accessForm').onsubmit=async ev=>{ev.preventDefault();const f=$('accessForm'),err=$('accessError');err.classList.add('hidden');
if(f.elements.password.value!==f.elements.confirm.value){err.textContent='كلمتين السر مش متطابقات.';err.classList.remove('hidden');return}
$('accessSave').disabled=true;try{const r=await fetch('/api/console/credentials',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify({username:f.elements.username.value.trim(),password:f.elements.password.value,currentPassword:f.elements.currentPassword.value})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'تعذر الحفظ.');
f.elements.password.value='';f.elements.confirm.value='';f.elements.currentPassword.value='';if(d.signInAgain){location.replace('/login');return}message('انحفظ اسم المستخدم وكلمة السر. جرّبهم من صفحة /login.');void refreshAccess()}catch(e){err.textContent=e.message;err.classList.remove('hidden')}finally{$('accessSave').disabled=false}};
$('consoleLogout').onclick=async()=>{await fetch('/api/console/logout',{method:'POST',credentials:'same-origin'}).catch(()=>{});location.replace('/login')};
`;
