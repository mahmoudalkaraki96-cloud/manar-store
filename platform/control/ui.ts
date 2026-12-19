import {accountsScript,accountsStyle} from './accounts-ui';
import {themesScript,themesStyle} from './themes-ui';
import {publishingCss,publishingMarkup,publishingScript} from "./publishing-ui";
import {accessMarkup,accessScript,accessStyle} from "./console-auth-ui";
import {monitorCss,monitorMarkup,monitorScript} from "./monitor-ui";
// 1.11.0: the console rebuilt as the company's store tool: a card per store with its license and state,
// a store page (license, closing, accounts, theme, history) and a wizard that opens a new store in one step.
export const html=String.raw`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>منصة المتاجر</title><style>
:root{font-family:Tahoma,Arial,sans-serif;color:#18303b;background:#f2f5f7;--ink:#112a36;--accent:#0f766e;--accent-soft:#e3f2f0;--line:#e2e8ec;--muted:#6f818b;--warn:#9a6400;--warn-soft:#fff4d9;--bad:#a3322c;--bad-soft:#fdecea;--blue:#2f5f9e;--blue-soft:#e8f0fb}
*{box-sizing:border-box}body{margin:0}button,input,select{font:inherit}button,a{touch-action:manipulation}button{cursor:pointer}button:disabled{cursor:default;opacity:.45}a{color:inherit;text-decoration:none}.hidden{display:none!important}
.shell{display:grid;grid-template-columns:240px minmax(0,1fr);min-height:100vh}
.sidebar{background:#0f2733;color:#d6e4ea;padding:28px 18px;display:flex;flex-direction:column;gap:26px;position:sticky;top:0;height:100vh}
.brand{display:flex;align-items:center;gap:12px;color:#fff}.mark{width:44px;height:44px;border-radius:13px;background:linear-gradient(135deg,#14b8a6,#0f766e);display:grid;place-items:center;font-size:22px}.brand b{font-size:17px}.brand small{display:block;font-size:11px;color:#93afbb;margin-top:5px}
.nav{display:grid;gap:6px}.nav button{border:0;background:none;text-align:right;color:#a9c0ca;padding:13px 14px;border-radius:10px;display:flex;gap:10px;align-items:center}.nav button:hover{background:#18394a}.nav button.on{background:#1d4557;color:#fff}
.sideFoot{margin-top:auto;font-size:11px;color:#86a3af;line-height:1.9;border-top:1px solid #2a4654;padding-top:16px;overflow-wrap:anywhere}.sideFoot button{margin-top:10px;width:100%;border:1px solid #33515f;background:none;color:#c8dbe3;border-radius:8px;padding:8px}
.main{padding:30px 36px 40px;min-width:0}
.top{display:flex;justify-content:space-between;gap:18px;align-items:flex-end;flex-wrap:wrap}.top h1{font-size:26px;margin:6px 0 4px;color:var(--ink)}.eyebrow{color:var(--accent);font-size:12px;font-weight:bold}.muted{color:var(--muted);font-size:13px;line-height:1.8}
.btn{border:1px solid var(--line);background:#fff;border-radius:10px;padding:10px 15px;color:#21404c;display:inline-flex;align-items:center;gap:6px;justify-content:center;white-space:nowrap}.btn:hover{border-color:#c5d3da}.btn.primary{color:#fff;background:var(--accent);border-color:var(--accent)}.btn.danger{color:var(--bad);border-color:#f0c9c5;background:#fff}.btn.good{color:#fff;background:#15803d;border-color:#15803d}.btn.small{padding:7px 11px;font-size:12px;border-radius:8px}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:24px 0 18px}.kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 18px;text-align:right;cursor:pointer;color:inherit}.kpi span{font-size:12px;color:var(--muted)}.kpi strong{display:block;font-size:30px;font-weight:600;margin-top:6px;color:var(--ink)}.kpi.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft)}.kpi.warn strong{color:var(--warn)}.kpi.bad strong{color:var(--bad)}.kpi.blue strong{color:var(--blue)}
.toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:16px}.search{flex:1;min-width:200px;border:1px solid var(--line);border-radius:10px;padding:11px 14px;background:#fff}.chips{display:flex;gap:6px;flex-wrap:wrap}.chip{border:1px solid var(--line);background:#fff;border-radius:30px;padding:7px 13px;font-size:12px;color:#4a626d}.chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:16px}
.store{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:14px;min-width:0;position:relative}.store.closed{background:#fffafa;border-color:#f1d3d0}.store.setup{background:#fbfcff}
.storeHead{display:flex;gap:12px;align-items:flex-start}.tile{width:46px;height:46px;flex:none;border-radius:13px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:bold;font-size:16px;font-family:Arial,sans-serif}.store.closed .tile{background:var(--bad-soft);color:var(--bad)}.storeHead b{display:block;font-size:16px;line-height:1.5}.domain{font-family:Arial,sans-serif;direction:ltr;text-align:right;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;max-width:220px}
.badges{display:flex;gap:6px;flex-wrap:wrap}.badge{display:inline-flex;align-items:center;gap:5px;border-radius:30px;padding:5px 10px;font-size:11px;background:var(--accent-soft);color:#11655d;white-space:nowrap}.badge::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}.badge.warn{background:var(--warn-soft);color:var(--warn)}.badge.bad{background:var(--bad-soft);color:var(--bad)}.badge.blue{background:var(--blue-soft);color:var(--blue)}.badge.gray{background:#eef1f3;color:#5e717b}
.lic{display:grid;gap:7px}.licTop{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#4f6670}.licTop b{color:var(--ink);font-weight:600}.bar{height:7px;border-radius:9px;background:#e8eef1;overflow:hidden}.bar i{display:block;height:100%;background:var(--accent);border-radius:9px}.bar.warn i{background:#d18b00}.bar.bad i{background:#c2413a}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;font-size:11px;color:var(--muted)}.facts div{background:#f6f8f9;border-radius:9px;padding:8px 9px;min-width:0}.facts b{display:block;color:var(--ink);font-size:13px;margin-top:3px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.storeActions{display:flex;gap:7px;flex-wrap:wrap;margin-top:auto}.storeActions .btn.primary{flex:1}
.empty{padding:50px 20px;text-align:center;color:var(--muted);background:#fff;border:1px dashed #cfdbe1;border-radius:16px}
.notice{background:var(--accent-soft);color:#245f59;border:1px solid #cbe6e1;padding:12px 16px;border-radius:11px;font-size:13px;line-height:1.9;margin:10px 0}.notice.error,.error{background:var(--bad-soft);color:var(--bad);border-color:#f2cfcb}.notice.warn{background:var(--warn-soft);color:var(--warn);border-color:#f1dca6}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:18px 0}.cardHead{padding:18px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);flex-wrap:wrap}.cardHead h2{font-size:16px;margin:0}
.stepsList{padding:6px 20px 18px;display:grid}.stepRow{display:flex;justify-content:space-between;gap:12px;font-size:13px;border-bottom:1px solid #edf1f3;padding:13px 0}.stepRow:last-child{border-bottom:0}
.drawer{border:0;padding:0;margin:0 0 0 auto;width:min(640px,100vw);height:100dvh;max-height:100dvh;box-shadow:0 0 60px #0b223040;background:#f6f8f9}.drawer::backdrop{background:#0b223070}.drawerHead{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid var(--line);padding:18px 22px;display:flex;gap:12px;align-items:center}.drawerHead h2{margin:0;font-size:19px}.x{border:0;background:#f0f3f5;border-radius:10px;width:38px;height:38px;font-size:20px;color:#5c6f79;margin-inline-start:auto;flex:none}
#detailBody{padding:18px 22px 40px}.section{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:14px}.section h3{margin:0 0 10px;font-size:15px}.section .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.periods{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin:12px 0}.periods button{border:1px solid var(--line);background:#fafcfc;border-radius:10px;padding:10px 4px;font-size:12px}.periods button:hover{border-color:var(--accent);color:var(--accent)}.custom{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted)}.custom input,.field input,.field select,.noteInput{padding:10px 12px;border:1px solid #d8e2e7;border-radius:9px;background:#fff;min-width:0;font-size:15px}
dl.info{display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;margin:0;font-size:13px}dl.info dt{color:var(--muted)}dl.info dd{margin:0;overflow-wrap:anywhere}.ltr{direction:ltr;text-align:right;font-family:Arial,sans-serif}
.stages{display:grid;gap:6px;margin-top:10px}.stage{display:flex;gap:9px;align-items:center;font-size:13px;color:#8a9aa2}.stage i{width:20px;height:20px;border-radius:50%;border:2px solid #d5dfe4;flex:none;display:grid;place-items:center;font-style:normal;font-size:11px}.stage.done{color:#2b5f58}.stage.done i{background:var(--accent);border-color:var(--accent);color:#fff}.stage.now{color:var(--blue);font-weight:bold}.stage.now i{border-color:var(--blue)}.stage.fail{color:var(--bad)}.stage.fail i{border-color:var(--bad);color:var(--bad)}
.timeline{display:grid;gap:0;font-size:12px}.timeline div{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #eef2f4}.timeline div:last-child{border:0}
.modal{border:0;border-radius:18px;padding:0;width:min(600px,94vw);box-shadow:0 22px 100px #102d3c40}.modal::backdrop{background:#0c273d85}.modalHeader{padding:20px 24px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;gap:14px;align-items:flex-start}.modalHeader h2{margin:0;font-size:19px}.modalBody{padding:20px 24px}.modalFoot{padding:16px 24px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:10px;background:#fbfcfc}
.progress{display:flex;gap:6px;margin-bottom:18px}.progress span{flex:1;border-top:3px solid #e5ecef;padding-top:8px;color:#9aa8b0;font-size:11px}.progress span.current{border-color:var(--accent);color:var(--accent)}
.field{display:grid;gap:7px;margin:14px 0;font-size:13px}.field input,.field select{width:100%}.field small{color:var(--muted);font-size:11px;line-height:1.8}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.review{border:1px solid var(--line);border-radius:12px;padding:16px}.review h3{margin:0 0 12px}.checkLine{font-size:12px;line-height:1.8;color:#557480;margin:6px 0}
.toast{position:fixed;bottom:22px;left:22px;z-index:100;background:#123d43;color:#fff;padding:13px 20px;border-radius:11px;font-size:13px;max-width:calc(100vw - 44px)}
.footer{font-size:11px;color:#8b99a2;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:26px}
.mobileBar{display:none}
@media(max-width:900px){.shell{display:block}.sidebar{position:static;height:auto;padding:14px 14px 10px;gap:12px}.sideFoot{display:none}.brand small{display:none}.nav{display:flex;overflow:auto;gap:4px}.nav button{white-space:nowrap;padding:9px 12px;font-size:13px}.main{padding:20px 14px 30px}.top h1{font-size:22px}.kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0 14px}.kpi{padding:13px}.kpi strong{font-size:24px}.grid{grid-template-columns:minmax(0,1fr)}.periods{grid-template-columns:repeat(3,minmax(0,1fr))}.two{grid-template-columns:1fr;gap:0}dl.info{grid-template-columns:100px minmax(0,1fr)}#detailBody{padding:14px 12px 40px}.drawerHead{padding:14px}.modalBody{padding:16px}.modalHeader,.modalFoot{padding:16px}.modal{max-height:94dvh;overflow:auto}}
${publishingCss}${monitorCss}${accountsStyle}${themesStyle}${accessStyle}</style></head><body><div class="shell">
<aside class="sidebar"><div class="brand"><div class="mark">▦</div><div><b>منصة المتاجر</b><small>إدارة الشركة للمتاجر والتراخيص</small></div></div>
<nav class="nav"><button class="on" data-page="stores">▦ المتاجر</button><button data-page="monitor">◉ المتابعة</button><button data-page="publish">↑ التحديثات</button><button data-page="audit">≡ سجل الحركات</button><button data-page="access">🔒 الدخول</button></nav>
<div class="sideFoot"><span id="owner">جارٍ التحقق من الجلسة…</span><br><span id="version"></span></div></aside>
<main class="main">
<div id="message" class="notice hidden" role="status"></div>
<section id="storesPage"><header class="top"><div><span class="eyebrow">المتاجر</span><h1 id="pageTitle">متاجرك وتراخيصها</h1><div class="muted">افتح متجر، جدّد ترخيصه، أو سكّره وافتحه من مكان واحد.</div></div><button class="btn primary" id="newStore">＋ متجر جديد</button></header>
<div class="kpis"><button class="kpi" data-filter="live"><span>متاجر شغّالة</span><strong id="kLive">—</strong></button><button class="kpi warn" data-filter="expiring"><span>تراخيص تنتهي خلال 30 يوم</span><strong id="kExpiring">—</strong></button><button class="kpi bad" data-filter="closed"><span>متاجر مسكّرة</span><strong id="kClosed">—</strong></button><button class="kpi blue" data-filter="setup"><span>قيد التجهيز</span><strong id="kSetup">—</strong></button></div>
<div class="toolbar"><input class="search" id="search" placeholder="ابحث باسم المتجر أو الرابط أو الدومين…" aria-label="البحث في المتاجر"><div class="chips"><button class="chip on" data-filter="all">الكل</button><button class="chip" data-filter="live">شغّالة</button><button class="chip" data-filter="expiring">قريبة الانتهاء</button><button class="chip" data-filter="closed">مسكّرة</button><button class="chip" data-filter="setup">تجهيز</button></div><button class="btn small" id="refresh">تحديث ↻</button></div>
<div class="grid" id="storeGrid"></div><div class="empty hidden" id="emptyStores">ما في متاجر مطابقة.</div>
<div class="notice">قرار الإغلاق أو التجديد بيوصل المتجر خلال دقائق. لما يخلص الترخيص، المتجر بيضل شغّال <b id="graceDays">3</b> أيام مهلة وبعدها بيتسكّر لحاله. الإغلاق ما بيمسح ولا إشي من بيانات المتجر.</div>
</section>
<section class="hidden" id="auditPage"><header class="top"><div><span class="eyebrow">المنصة</span><h1>سجل الحركات</h1></div></header><div class="card"><div id="auditRows" class="stepsList"></div></div></section>
${monitorMarkup}${publishingMarkup}${accessMarkup}
<footer class="footer"><span>كل متجر بقاعدة بيانات وصور مستقلة. هاي اللوحة ما بتعرض بيانات زبائن المتاجر.</span></footer>
</main></div>
<dialog class="drawer" id="details"><div class="drawerHead"><div class="tile" id="detailTile"></div><div><h2 id="detailName"></h2><div class="muted ltr" id="detailSub"></div></div><button type="button" class="x" data-close="details" aria-label="إغلاق">×</button></div><div id="detailBody"></div></dialog>
<dialog class="modal" id="wizard"><form id="storeForm"><div class="modalHeader"><div><h2>فتح متجر جديد</h2><div class="muted">بيتجهّز لحاله بعد الحفظ: قاعدة بيانات وصور ولوحة إدارة خاصة فيه.</div></div><button type="button" class="x" data-close="wizard" aria-label="إغلاق">×</button></div><div class="modalBody"><div class="progress"><span data-step-label="0">1 · المتجر</span><span data-step-label="1">2 · المالك والدومين</span><span data-step-label="2">3 · الترخيص</span><span data-step-label="3">4 · مراجعة</span></div><div id="formError" class="notice error hidden"></div>
<div data-step="0"><label class="field">اسم المتجر بالعربي<input name="nameAr" maxlength="100" required autocomplete="off"></label><label class="field">الاسم بالإنجليزي<input name="nameEn" maxlength="100" dir="ltr" autocomplete="off"></label><label class="field">الرابط المختصر<input name="id" required maxlength="31" pattern="[a-z][a-z0-9-]{2,30}" dir="ltr" placeholder="my-store" autocomplete="off"><small>اسم ثابت للمتجر: حروف إنجليزية صغيرة وأرقام وشرطة. ما بيتغيّر بعدين.</small></label></div>
<div data-step="1" class="hidden"><label class="field">بريد صاحب المتجر — اختياري<input name="ownerEmail" type="email" dir="ltr" autocomplete="off"><small>بتقدر تضيف حساب المدير من صفحة المتجر بعد ما يجهز.</small></label><label class="field">الرابط<select name="domainMode"><option value="temporary">رابط مؤقت من المنصة</option><option value="custom">عنده دومين خاص</option></select></label><label class="field hidden" id="customDomainField">الدومين الخاص<input name="customDomain" dir="ltr" placeholder="store.example" autocomplete="off"><small>بدون https أو مسار. الدومين بيحتاج ربط وتحقق بعد التجهيز.</small></label></div>
<div data-step="2" class="hidden"><label class="field">مدة الترخيص الأولى<select name="licenseMonths"><option value="1">شهر</option><option value="3">3 شهور</option><option value="6">6 شهور</option><option value="12" selected>سنة</option><option value="24">سنتين</option></select><small>بيبدأ من اليوم. قبل نهايته بـ7 أيام بيظهر تنبيه بلوحة المتجر، وبعده مهلة 3 أيام ثم إغلاق تلقائي.</small></label></div>
<div data-step="3" class="hidden"><div class="review"><h3 id="reviewName"></h3><dl class="info"><dt>الرابط المختصر</dt><dd id="reviewId" class="ltr"></dd><dt>صاحب المتجر</dt><dd id="reviewOwner"></dd><dt>الدومين</dt><dd id="reviewDomain"></dd><dt>الترخيص</dt><dd id="reviewLicense"></dd></dl></div><div class="checkLine">✓ قاعدة بيانات جديدة وفاضية، ومخزن صور خاص</div><div class="checkLine">✓ ما بيلمس المتاجر الموجودة</div><div class="checkLine">✓ التجهيز بيبدأ لحاله خلال دقائق، وبتشوف تقدّمه على بطاقة المتجر</div></div>
</div><div class="modalFoot"><button class="btn" type="button" id="previous">السابق</button><button class="btn primary" type="button" id="next">التالي ←</button><button class="btn primary hidden" type="submit" id="saveStore">افتح المتجر</button></div></form></dialog>
<div class="toast hidden" id="toast" role="status"></div>
<script>
(()=>{'use strict';const $=id=>document.getElementById(id),form=$('storeForm');
let state={stores:[],events:[]},dash={stores:[],graceDays:3},step=0,selected=null,busy=false,page='stores',filter='all';
const setupStages=[['database','قاعدة البيانات'],['media','مخزن الصور'],['schema','تهيئة قاعدة فاضية'],['identity','هوية المتجر'],['storefront','نشر واجهة المتجر'],['admin','نشر لوحة المتجر'],['verify','فحص الروابط']];
const actionNames={'store.license_saved':'تجديد ترخيص','store.created':'فتح متجر جديد','store.updated':'تعديل بيانات متجر','store.prepare_requested':'طلب تجهيز','store.closed':'إغلاق متجر','store.reopened':'إعادة فتح متجر','store.control_applied':'وصل القرار للمتجر','runner.completed':'اكتمل تجهيز المتجر','runner.failed':'توقف التجهيز','release.requested':'طلب نشر تحديث','release.cancelled':'إلغاء نشر','release.verified':'نُشر التحديث على المتجر','store.release_verified':'نُشر التحديث على المتجر','console.login':'دخول للوحة','console.credentials_saved':'تغيير بيانات الدخول'};
const kindNames={initial:'ترخيص أول',custom:'تاريخ مخصص',renew_1:'تجديد شهر',renew_3:'تجديد 3 شهور',renew_6:'تجديد 6 شهور',renew_12:'تجديد سنة',renew_24:'تجديد سنتين'};
const date=n=>n?new Intl.DateTimeFormat('en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Hebron'}).format(new Date(n)):'—';
const num=n=>Number(n).toLocaleString('en-GB');
const size=b=>b==null?'—':b>=1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB';
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e}
function pill(value){return el('span',value,'badge')}
function link(text,url){const a=el('a',text,'btn small');try{if(new URL(url).protocol!=='https:')throw Error();a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return el('span','غير منشور','muted')}}
function toast(text){$('toast').textContent=text;$('toast').classList.remove('hidden');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.add('hidden'),4000)}
function message(text,error){$('message').textContent=text||'';$('message').className='notice'+(error?' error':'');if(!text)$('message').classList.add('hidden')}
async function api(path,method,body){const r=await fetch(path,{method:method||'GET',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});if(r.status===401&&!method){location.replace('/login');throw Error('سجّل الدخول.')}let data;try{data=await r.json()}catch{throw Error('تعذر قراءة رد الخادم.')}if(!r.ok)throw Error(data.error||'فشلت العملية.');return data}
const storeUrl=s=>s.customDomain&&s.status==='active'?'https://'+s.customDomain:s.resources?.storefrontUrl;
const setupStatus=s=>s.status!=='active';
function status(s){
 if(s.status==='failed')return {key:'failed',text:'التجهيز توقف',tone:'bad'};
 if(setupStatus(s))return {key:'setup',text:s.status==='draft'?'مسودة — ما بلّش التجهيز':'قيد التجهيز',tone:'blue'};
 const v=s.view;
 if(v.state==='closed')return {key:'closed',text:v.reason==='expired'?'مسكّر — خلص الترخيص':'مسكّر',tone:'bad'};
 if(v.state==='grace')return {key:'grace',text:'مهلة بعد انتهاء الترخيص',tone:'bad'};
 if(!s.license)return {key:'nolicense',text:'بدون ترخيص',tone:'warn'};
 if(v.state==='warning')return {key:'warning',text:'الترخيص بيخلص قريب',tone:'warn'};
 return {key:'live',text:'شغّال',tone:''};
}
const isLive=s=>!setupStatus(s)&&s.view.state!=='closed',isClosed=s=>!setupStatus(s)&&s.view.state==='closed',isExpiring=s=>!setupStatus(s)&&s.license&&s.view.daysLeft!=null&&s.view.daysLeft<=30&&s.view.state!=='closed';
const matchers={all:()=>true,live:isLive,closed:isClosed,expiring:isExpiring,setup:setupStatus};
function licenseLine(s){
 const v=s.view;if(!s.license)return 'ما في ترخيص مسجّل';
 if(v.state==='closed'&&v.reason==='expired')return 'خلص في '+v.expiresOn;
 if(v.daysLeft<0)return 'خلص في '+v.expiresOn+' · بيتسكّر '+v.closesOn;
 return 'لغاية '+v.expiresOn+' · '+(v.daysLeft===0?'آخر يوم':'باقي '+num(v.daysLeft)+' يوم');
}
function licenseBar(s){const bar=el('div',null,'bar'),fill=el('i');let pct=0;if(s.license){const total=Math.max(1,(Date.parse(s.license.expiresOn)-Date.parse(s.license.startsOn))/864e5+1);pct=Math.max(0,Math.min(100,(s.view.daysLeft+1)*100/total))}fill.style.width=pct+'%';bar.append(fill);const st=status(s);if(st.tone)bar.classList.add(st.tone==='blue'?'warn':st.tone);return bar}
function render(){
 const q=$('search').value.trim().toLowerCase(),stores=dash.stores;
 $('kLive').textContent=num(stores.filter(isLive).length);$('kExpiring').textContent=num(stores.filter(isExpiring).length);$('kClosed').textContent=num(stores.filter(isClosed).length);$('kSetup').textContent=num(stores.filter(setupStatus).length);$('graceDays').textContent=dash.graceDays;
 document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('on',b.dataset.filter===filter));
 const rows=stores.filter(s=>matchers[filter](s)&&[s.nameAr,s.nameEn,s.id,s.customDomain,storeUrl(s)].join(' ').toLowerCase().includes(q));
 const grid=$('storeGrid');grid.replaceChildren();
 for(const s of rows){
  const st=status(s),card=el('article',null,'store'+(st.key==='closed'?' closed':st.key==='setup'||st.key==='failed'?' setup':''));
  const head=el('div',null,'storeHead'),texts=el('div');texts.style.minWidth='0';head.append(el('div',(s.nameEn||s.id).slice(0,2).toUpperCase(),'tile'));texts.append(el('b',s.nameAr),el('span',(storeUrl(s)||s.id).replace(/^https:\/\//,''),'domain'));head.append(texts);card.append(head);
  const badges=el('div',null,'badges'),b=pill(st.text);if(st.tone)b.classList.add(st.tone);badges.append(b);
  if(!setupStatus(s)&&s.control.pending)badges.append(Object.assign(pill('بانتظار الوصول للمتجر'),{className:'badge gray'}));
  if(s.control.syncError)badges.append(Object.assign(pill('تعذر الوصول للمتجر'),{className:'badge bad'}));
  card.append(badges);
  if(setupStatus(s)){
   const j=s.job,idx=j?setupStages.findIndex(x=>x[0]===j.stage):-1;
   card.append(el('div',j?(j.status==='failed'?'توقف عند: ':'المرحلة: ')+(setupStages[idx]?.[1]||(j.status==='queued'?'بانتظار المشغّل (دقائق)':j.stage)):'ما في طلب تجهيز','muted'));
   const bar=el('div',null,'bar'),fill=el('i');fill.style.width=Math.max(4,(idx+1)*100/setupStages.length)+'%';bar.append(fill);if(j?.status==='failed')bar.classList.add('bad');card.append(bar);
  }else{
   const lic=el('div',null,'lic'),top=el('div',null,'licTop');top.append(el('span','الترخيص'),el('b',licenseLine(s)));lic.append(top,licenseBar(s));card.append(lic);
   const facts=el('div',null,'facts');for(const [k,v] of [['النسخة',s.appVersion||'—'],['قاعدة البيانات',size(s.dbBytes)],['الرابط',s.id]]){const f=el('div',k);f.append(el('b',v));facts.append(f)}card.append(facts);
  }
  const actions=el('div',null,'storeActions'),manage=el('button','إدارة المتجر','btn primary small');manage.onclick=()=>openStore(s.id);actions.append(manage);
  if(!setupStatus(s)){if(storeUrl(s))actions.append(link('المتجر ↗',storeUrl(s)));if(s.resources?.adminUrl)actions.append(link('لوحته ↗',s.resources.adminUrl))}
  card.append(actions);grid.append(card);
 }
 $('emptyStores').classList.toggle('hidden',rows.length>0);$('emptyStores').textContent=stores.length?'ما في متاجر مطابقة.':'لسا ما في متاجر. اضغط «متجر جديد».';
 $('auditRows').replaceChildren();
 for(const a of state.events||[]){const row=el('div',null,'stepRow'),name=dash.stores.find(s=>s.id===a.store_id)?.nameAr;row.append(el('span',(actionNames[a.action]||a.action)+' · '+(name||a.store_id||'المنصة')),el('span',date(a.created_at),'muted'));$('auditRows').append(row)}
 if(!(state.events||[]).length)$('auditRows').append(el('div','ما في حركات مسجلة بعد.','empty'));
 $('owner').textContent='داخل باسم: '+(state.actor||'—');$('version').textContent='Platform '+(state.version||'');
 if(selected&&$('details').open)renderStoreTop();
}
async function refresh(){if(busy)return;busy=true;try{const [d,s]=await Promise.all([api('/api/dashboard'),api('/api/state')]);dash=d;state={...s,stores:d.stores};render();message('')}catch(e){message(e.message,true)}finally{busy=false}}
function setPage(next){page=next;for(const name of ['stores','monitor','publish','audit','access'])$(name+'Page').classList.toggle('hidden',name!==next);document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===next));if(next==='publish')void refreshPublishing();if(next==='monitor')void refreshMonitor();if(next==='access')void refreshAccess()}
async function act(button,work,done){button.disabled=true;try{await work();await refresh();if(done)toast(done)}catch(e){toast(e.message)}finally{button.disabled=false}}
function section(title,id){const box=el('section',null,'section');if(id)box.id=id;box.append(el('h3',title));return box}
function renderStoreTop(){
 const s=dash.stores.find(x=>x.id===selected);if(!s)return;const st=status(s);
 $('detailTile').textContent=(s.nameEn||s.id).slice(0,2).toUpperCase();$('detailName').textContent=s.nameAr;$('detailSub').textContent=(storeUrl(s)||s.id).replace(/^https:\/\//,'');
 const old=$('storeTop');const top=el('div');top.id='storeTop';
 const head=section('الحالة'),badges=el('div',null,'badges'),b=pill(st.text);if(st.tone)b.classList.add(st.tone);badges.append(b);head.append(badges);
 if(!setupStatus(s)){
  if(s.control.pending)head.append(el('div','القرار الأخير محفوظ، وبيوصل المتجر خلال دقائق.','notice'));
  if(s.control.syncError)head.append(el('div','تعذر توصيل القرار للمتجر ('+s.control.syncError+'). بيرجع يحاول لحاله.','notice error'));
  const row=el('div',null,'row');row.style.marginTop='12px';if(storeUrl(s))row.append(link('فتح المتجر ↗',storeUrl(s)));if(s.resources?.adminUrl)row.append(link('لوحة المتجر ↗',s.resources.adminUrl));head.append(row);
 }
 top.append(head);
 if(setupStatus(s)){
  const box=section('تجهيز المتجر'),j=s.job,idx=j?setupStages.findIndex(x=>x[0]===j.stage):-1,stages=el('div',null,'stages');
  box.append(el('div',!j?'ما في طلب تجهيز.':j.status==='queued'?'بانتظار المشغّل. بيبدأ خلال دقائق.':j.status==='running'?'جاري التجهيز…':j.status==='failed'?'توقف التجهيز.':'اكتمل.','muted'));
  setupStages.forEach(([key,label],i)=>{const row=el('div',null,'stage'+(i<idx||j?.status==='succeeded'?' done':i===idx?(j?.status==='failed'?' fail':' now'):'')),dot=el('i',i<idx?'✓':j?.status==='failed'&&i===idx?'!':'');row.append(dot,el('span',label));stages.append(row)});box.append(stages);
  if(j?.error_code)box.append(el('div','السبب: '+j.error_code,'notice error'));
  if(s.status==='failed'||!j){const retry=el('button',s.status==='failed'?'أعد محاولة التجهيز':'ابدأ التجهيز','btn primary');retry.style.marginTop='12px';retry.onclick=()=>act(retry,()=>api('/api/stores/'+s.id+'/'+(s.status==='failed'?'retry':'prepare'),'POST',{}),'رجع المتجر لقائمة التجهيز.');box.append(retry)}
  top.append(box);
 }else{
  const lic=section('الترخيص'),v=s.view;
  lic.append(el('div',s.license?'من '+s.license.startsOn+' لغاية '+s.license.expiresOn:'ما في ترخيص مسجّل لهذا المتجر.','muted'),el('b',licenseLine(s)));lic.append(licenseBar(s));
  lic.append(el('div','جدّد من آخر يوم بالترخيص الحالي (أو من اليوم إذا خلص):','muted'));
  const periods=el('div',null,'periods');for(const [m,label] of [[1,'+ شهر'],[3,'+ 3 شهور'],[6,'+ 6 شهور'],[12,'+ سنة'],[24,'+ سنتين']]){const btn=el('button',label);btn.type='button';btn.onclick=()=>{if(confirm('تجديد ترخيص '+s.nameAr+' '+label.replace('+ ','')+'؟'))act(btn,()=>api('/api/stores/'+s.id+'/license','POST',{months:m}),'انجدد الترخيص. بيوصل المتجر خلال دقائق.')};periods.append(btn)}lic.append(periods);
  const custom=el('div',null,'custom'),input=el('input');input.type='date';input.value=s.license?.expiresOn||'';const save=el('button','احفظ التاريخ','btn small');save.type='button';save.onclick=()=>{if(!input.value)return toast('اختر تاريخ.');act(save,()=>api('/api/stores/'+s.id+'/license','POST',{expiresOn:input.value}),'انحفظ تاريخ الانتهاء الجديد.')};custom.append(el('span','أو تاريخ انتهاء محدد:'),input,save);lic.append(custom);
  if(v.state==='closed'&&v.reason==='expired')lic.append(el('div','المتجر مسكّر لأنه الترخيص خلص. جدّد الترخيص وبيرجع يفتح لحاله.','notice warn'));
  top.append(lic);
  const close=section(s.control.closed?'المتجر مسكّر':'إغلاق المتجر');
  if(s.control.closed){close.append(el('div','مسكّر يدويًا'+(s.control.closedAt?' من '+date(s.control.closedAt):'')+(s.control.note?' — '+s.control.note:'')+'. الزبائن بيشوفوا «المتجر مغلق مؤقتاً»، وصاحبه بيقدر يفتح لوحته للعرض بس.','muted'));const open=el('button','افتح المتجر','btn good');open.onclick=()=>{if(confirm('إعادة فتح '+s.nameAr+'؟'))act(open,()=>api('/api/stores/'+s.id+'/open','POST',{}),'رجع المتجر مفتوح. بيوصل خلال دقائق.')};close.append(open);if(v.reason!=='manual'&&v.state==='closed')close.append(el('div','انتبه: الترخيص كمان خالص، فالمتجر بيضل مسكّر لحد ما تجدده.','notice warn'))}
  else{close.append(el('div','الزبائن بيشوفوا صفحة «المتجر مغلق مؤقتاً». صاحب المتجر بيقدر يدخل لوحته ويشوف كل إشي، بس ما بيقدر يحفظ تغييرات. ولا إشي بينمسح، والفتح بيرجّع كل إشي.','muted'));const note=el('input',null,'noteInput');note.placeholder='سبب الإغلاق (لإلك بس) — اختياري';note.maxLength=200;note.style.width='100%';note.style.margin='8px 0';const btn=el('button','سكّر المتجر','btn danger');btn.onclick=()=>{if(confirm('إغلاق '+s.nameAr+' للزبائن؟'))act(btn,()=>api('/api/stores/'+s.id+'/close','POST',{note:note.value}),'المتجر رح يتسكّر خلال دقائق.')};close.append(note,btn)}
  top.append(close);
 }
 const info=section('معلومات'),dl=el('dl',null,'info');for(const [k,v,ltr] of [['الرابط المختصر',s.id,1],['صاحب المتجر',s.ownerEmail||'لسا ما تحدد'],['الدومين',s.customDomain||'رابط من المنصة',1],['واجهة المتجر',s.resources?.storefrontUrl||'—',1],['لوحة المتجر',s.resources?.adminUrl||'—',1],['النسخة',s.appVersion||'—'],['قاعدة البيانات',size(s.dbBytes)+' من '+size(dash.ceilingBytes)],['تاريخ الإضافة',date(s.createdAt)]]){dl.append(el('dt',k));const dd=el('dd',v);if(ltr)dd.className='ltr';dl.append(dd)}info.append(dl);top.append(info);
 if(old)old.replaceWith(top);else $('detailBody').prepend(top);
}
async function loadHistory(id){const box=$('storeHistory');if(!box)return;try{const h=await api('/api/stores/'+id+'/history');if(selected!==id||!box.isConnected)return;box.replaceChildren(el('h3','السجل'));const lic=el('div',null,'timeline');for(const r of h.licenses){const row=el('div');row.append(el('span',(kindNames[r.kind]||r.kind)+': لغاية '+r.expires_on),el('span',date(r.created_at),'muted'));lic.append(row)}if(h.licenses.length){box.append(el('b','الترخيص'),lic)}const ev=el('div',null,'timeline');for(const r of h.events){const row=el('div');row.append(el('span',actionNames[r.action]||r.action),el('span',date(r.created_at),'muted'));ev.append(row)}if(h.events.length){const t=el('b','الحركات');t.style.display='block';t.style.marginTop='14px';box.append(t,ev)}if(!h.licenses.length&&!h.events.length)box.append(el('div','ما في سجل بعد.','muted'))}catch(e){box.replaceChildren(el('h3','السجل'),el('div',e.message,'muted'))}}
function openStore(id){const s=dash.stores.find(x=>x.id===id);if(!s)return;selected=id;$('detailBody').replaceChildren();renderStoreTop();const hist=section('السجل','storeHistory');hist.append(el('div','جاري التحميل…','muted'));$('detailBody').append(hist);if(!$('details').open)$('details').showModal();void loadHistory(id);if(!setupStatus(s)){void loadStoreAccounts(s);void loadStoreTheme(s)}}
function draft(){return {id:form.elements.id.value.trim(),nameAr:form.elements.nameAr.value.trim(),nameEn:form.elements.nameEn.value.trim(),ownerEmail:form.elements.ownerEmail.value.trim(),customDomain:form.elements.domainMode.value==='custom'?form.elements.customDomain.value.trim():'',licenseMonths:Number(form.elements.licenseMonths.value)}}
function showStep(){document.querySelectorAll('[data-step]').forEach(e=>e.classList.toggle('hidden',Number(e.dataset.step)!==step));document.querySelectorAll('[data-step-label]').forEach(e=>e.classList.toggle('current',Number(e.dataset.stepLabel)<=step));$('previous').disabled=step===0;$('next').classList.toggle('hidden',step===3);$('saveStore').classList.toggle('hidden',step!==3);$('formError').classList.add('hidden');if(step===3){const d=draft();$('reviewName').textContent=d.nameAr;$('reviewId').textContent=d.id;$('reviewOwner').textContent=d.ownerEmail||'لسا ما تحدد';$('reviewDomain').textContent=d.customDomain||'رابط مؤقت من المنصة';$('reviewLicense').textContent=form.elements.licenseMonths.selectedOptions[0].textContent+' من اليوم'}}
$('newStore').onclick=()=>{form.reset();delete form.elements.id.dataset.manual;step=0;$('customDomainField').classList.add('hidden');showStep();$('wizard').showModal()};
form.elements.domainMode.onchange=()=>$('customDomainField').classList.toggle('hidden',form.elements.domainMode.value!=='custom');
form.elements.nameEn.oninput=()=>{if(!form.elements.id.dataset.manual)form.elements.id.value=form.elements.nameEn.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,31)};form.elements.id.oninput=()=>form.elements.id.dataset.manual='1';
$('next').onclick=()=>{const fields=step===0?['nameAr','id']:step===1?['ownerEmail','customDomain']:[];for(const name of fields){if(!form.elements[name].reportValidity())return}step=Math.min(3,step+1);showStep()};$('previous').onclick=()=>{step=Math.max(0,step-1);showStep()};
form.onsubmit=async event=>{event.preventDefault();$('saveStore').disabled=true;try{const r=await api('/api/stores','POST',draft());$('wizard').close();await refresh();openStore(r.id);toast('انحفظ المتجر وبلّش تجهيزه. بتشوف التقدّم هون.')}catch(e){$('formError').textContent=e.message;$('formError').classList.remove('hidden')}finally{$('saveStore').disabled=false}};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());$('details').addEventListener('close',()=>{selected=null});
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>setPage(b.dataset.page));
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=filter===b.dataset.filter&&b.classList.contains('kpi')?'all':b.dataset.filter;render()});
$('search').oninput=render;$('refresh').onclick=refresh;
${accountsScript}${themesScript}${accessScript}
${publishingScript}
${monitorScript}
void refresh();setInterval(()=>{if(!document.hidden&&!$('wizard').open&&!($('details').open&&$('details').contains(document.activeElement)&&document.activeElement.tagName==='INPUT')){void refresh();if(page==='publish')void refreshPublishing();if(page==='monitor'&&(!refreshMonitor.at||Date.now()-refreshMonitor.at>120000)){refreshMonitor.at=Date.now();void refreshMonitor()}}},20000)})();
</script></body></html>`;
