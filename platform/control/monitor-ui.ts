// 1.13.0: the "المتابعة" page: platform health, per-store traffic, orders and errors, plan usage,
// automation runs, backups, domains and every Cloudflare resource. Data comes from /api/monitor.
export const monitorCss=String.raw`
.monHero{position:relative;overflow:hidden;border-radius:20px;padding:26px 28px;color:#fff;background:radial-gradient(120% 140% at 100% 0%,#1b5e63 0%,#0f2733 55%,#0b1d26 100%);display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:22px;align-items:center;margin-top:6px}
.monHero::after{content:"";position:absolute;inset:auto -60px -90px auto;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,#14b8a633,transparent 70%)}
.monOrb{width:74px;height:74px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:#16a34a;box-shadow:0 0 0 8px #16a34a33,0 0 40px #16a34a88;animation:monPulse 2.6s ease-in-out infinite}.monOrb.warn{background:#d97706;box-shadow:0 0 0 8px #d9770633,0 0 40px #d9770688}.monOrb.bad{background:#dc2626;box-shadow:0 0 0 8px #dc262633,0 0 40px #dc262688}
@keyframes monPulse{50%{transform:scale(1.05)}}@media(prefers-reduced-motion:reduce){.monOrb{animation:none}}
.monHero h1{margin:0 0 6px;font-size:25px}.monHero p{margin:0;color:#b9d1da;font-size:13px;line-height:1.9}.monHeroSide{text-align:left;font-size:12px;color:#9fbcc7;line-height:2;position:relative;z-index:1}.monHeroSide a{color:#7ee0d2;text-decoration:underline}
.monKpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:16px 0}.monKpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:15px 16px;min-width:0}.monKpi span{font-size:12px;color:var(--muted);display:block}.monKpi strong{display:block;font-size:27px;font-weight:600;color:var(--ink);margin:6px 0 2px;font-family:Arial,sans-serif}.monKpi small{font-size:11px;color:var(--muted)}.monKpi.bad strong{color:var(--bad)}.monKpi.warn strong{color:var(--warn)}.monKpi.good strong{color:#15803d}
.monAlerts{display:grid;gap:8px;margin:0 0 18px}.monAlert{display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-inline-start:4px solid var(--blue);border-radius:12px;padding:12px 14px;font-size:13px}.monAlert b{display:block;margin-bottom:3px;color:var(--ink)}.monAlert span{color:var(--muted);line-height:1.8}.monAlert.bad{border-inline-start-color:#dc2626;background:#fff8f7}.monAlert.warn{border-inline-start-color:#d97706;background:#fffcf3}.monAlert i{font-style:normal;font-size:16px}
.monStores{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}.monStore{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;display:grid;gap:14px;min-width:0}.monStoreHead{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.monStoreHead b{font-size:17px;display:block}.monStoreHead small{font-family:Arial,sans-serif;color:var(--muted);font-size:12px}
.monPills{display:flex;gap:6px;flex-wrap:wrap}.monPill{font-size:11px;border-radius:30px;padding:4px 10px;background:#e7f6ec;color:#166534;white-space:nowrap;display:inline-flex;gap:5px;align-items:center}.monPill::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}.monPill.bad{background:var(--bad-soft);color:var(--bad)}.monPill.warn{background:var(--warn-soft);color:var(--warn)}.monPill.gray{background:#eef1f3;color:#5e717b}.monPill.gray::before{display:none}
.monChart{width:100%;height:92px;display:block}.monChartLegend{display:flex;gap:14px;font-size:11px;color:var(--muted)}.monChartLegend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-inline-end:5px;vertical-align:-1px}
.monStats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.monStats div{background:#f6f8f9;border-radius:11px;padding:9px 10px;min-width:0}.monStats span{font-size:11px;color:var(--muted);display:block}.monStats b{display:block;font-size:15px;color:var(--ink);margin-top:3px;font-family:Arial,sans-serif;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.monStats small{display:block;font-size:11px;color:var(--muted);margin-top:2px;font-family:Arial,sans-serif;direction:ltr;text-align:right}.monStats b.bad{color:var(--bad)}.monStats b.warn{color:var(--warn)}
.monTwo{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;align-items:start}
.monBody{padding:16px 20px 20px}.monUsage{display:grid;gap:14px}.monUse{display:grid;gap:6px}.monUseTop{display:flex;justify-content:space-between;gap:10px;font-size:13px}.monUseTop span{color:var(--muted);font-size:12px;font-family:Arial,sans-serif;direction:ltr}.monBar{height:9px;border-radius:9px;background:#e8eef1;overflow:hidden}.monBar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#14b8a6,#0f766e)}.monBar.warn i{background:linear-gradient(90deg,#f59e0b,#d97706)}.monBar.bad i{background:linear-gradient(90deg,#ef4444,#b91c1c)}
.monRows{display:grid}.monRow{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid #eef2f4;font-size:13px}.monRow:last-child{border:0}.monRow small{display:block;color:var(--muted);font-size:11px;margin-top:3px}.monRow .num{font-family:Arial,sans-serif;direction:ltr;white-space:nowrap;color:#38525d}
.monNote{font-size:12px;color:var(--muted);line-height:1.9;margin:10px 0 0}
.monEmpty{background:#fff;border:1px dashed #cfdbe1;border-radius:16px;padding:40px 20px;text-align:center;color:var(--muted);line-height:2}
@media(max-width:1100px){.monKpis{grid-template-columns:repeat(3,minmax(0,1fr))}.monTwo{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){.monHero{grid-template-columns:auto minmax(0,1fr);padding:20px}.monHeroSide{grid-column:1/-1;text-align:right}.monOrb{width:56px;height:56px;font-size:24px}.monHero h1{font-size:20px}.monKpis{grid-template-columns:repeat(2,minmax(0,1fr))}.monStores{grid-template-columns:minmax(0,1fr)}.monKpi strong{font-size:22px}}
`;
export const monitorMarkup=String.raw`<section class="hidden" id="monitorPage">
<div class="monHero"><div class="monOrb" id="monOrb">…</div><div style="position:relative;z-index:1"><h1 id="monTitle">جاري تحميل المتابعة…</h1><p id="monSummary">بنجمع حالة المتاجر وحساب Cloudflare.</p></div><div class="monHeroSide"><div id="monUpdated">—</div><div>بتتحدّث تلقائياً كل نص ساعة</div><button class="btn small" id="monRefresh" style="margin-top:6px">تحديث العرض ↻</button></div></div>
<div class="monKpis" id="monKpis"></div>
<div class="monAlerts" id="monAlerts"></div>
<div class="card" style="background:none;border:0;overflow:visible;margin-top:6px"><div class="cardHead" style="padding:4px 2px 12px;border:0"><h2>المتاجر</h2><span class="muted">آخر 24 ساعة، والرسمة لآخر 7 أيام</span></div><div class="monStores" id="monStores"></div></div>
<div class="monTwo"><div class="card"><div class="cardHead"><h2>الاستهلاك هذا الشهر</h2><span class="muted" id="monPeriod"></span></div><div class="monBody"><div class="monUsage" id="monUsage"></div><p class="monNote">النسبة من المشمول بخطة Workers المدفوعة. فوق الحد Cloudflare بتحسب رسوم على الزيادة بس.</p></div></div>
<div class="card"><div class="cardHead"><h2>المهام التلقائية</h2></div><div class="monBody"><div class="monRows" id="monRuns"></div></div></div></div>
<div class="monTwo"><div class="card"><div class="cardHead"><h2>الدومينات</h2></div><div class="monBody"><div class="monRows" id="monZones"></div></div></div>
<div class="card"><div class="cardHead"><h2>النسخ الاحتياطية</h2></div><div class="monBody"><div class="monRows" id="monBackups"></div></div></div></div>
<div class="card"><div class="cardHead"><h2>موارد الحساب على Cloudflare</h2><span class="muted" id="monAccountCount"></span></div><div class="monBody monTwo" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div><h3 style="font-size:14px;margin:0 0 6px">قواعد البيانات (D1)</h3><div class="monRows" id="monDbs"></div></div><div><h3 style="font-size:14px;margin:0 0 6px">التخزين (R2)</h3><div class="monRows" id="monBuckets"></div></div><div><h3 style="font-size:14px;margin:0 0 6px">الـWorkers</h3><div class="monRows" id="monWorkers"></div></div></div></div>
<p class="monNote" id="monGaps"></p>
</section>`;
export const monitorScript=String.raw`
let monData=null,monBusy=false;
const monNum=n=>n==null||!isFinite(n)?'—':Number(n).toLocaleString('en-GB');
const monShort=n=>n==null||!isFinite(n)?'—':n>=1e9?(n/1e9).toFixed(2)+'B':n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e4?(n/1e3).toFixed(1)+'K':monNum(n);
const monBytes=b=>b==null?'—':b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(1)+' MB':(b/1e3).toFixed(0)+' KB';
const monMoney=n=>n==null?'—':'₪'+Number(n).toLocaleString('en-GB',{maximumFractionDigits:0});
const monAgo=ms=>{if(!ms)return '—';const m=Math.round((Date.now()-ms)/60000);if(m<1)return 'هلأ';if(m<60)return 'قبل '+m+' دقيقة';const h=Math.round(m/60);if(h<48)return 'قبل '+h+' ساعة';return 'قبل '+Math.round(h/24)+' يوم'};
const monPct=r=>(r*100).toFixed(r<0.1?1:0)+'%';
function monStat(label,value,tone,sub){const d=el('div');d.append(el('span',label));const b=el('b',value);if(tone)b.className=tone;d.append(b);if(sub)d.append(el('small',sub));return d}
function monPillEl(text,tone){return el('span',text,'monPill'+(tone?' '+tone:''))}
function monChart(daily,traffic){
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 320 92');svg.setAttribute('class','monChart');svg.setAttribute('preserveAspectRatio','none');
 const days=[];for(let i=6;i>=0;i--)days.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10));
 const vis=days.map(d=>{const t=(traffic||[]).find(x=>x.date===d);return t?t.visitors:0}),req=days.map(d=>{const t=(daily||[]).find(x=>x.date===d);return t?t.requests:0}),err=days.map(d=>{const t=(daily||[]).find(x=>x.date===d);return t?t.errors:0});
 const useVis=vis.some(v=>v>0),bars=useVis?vis:req,max=Math.max(1,...bars),emax=Math.max(1,...err),w=320/7;
 bars.forEach((v,i)=>{const h=Math.max(2,v/max*70),r=document.createElementNS(NS,'rect');r.setAttribute('x',String(i*w+6));r.setAttribute('y',String(78-h));r.setAttribute('width',String(w-12));r.setAttribute('height',String(h));r.setAttribute('rx','4');r.setAttribute('fill',i===6?'#0f766e':'#99d5cc');const t=document.createElementNS(NS,'title');t.textContent=days[i]+': '+monNum(v)+(useVis?' زائر':' طلب')+' · '+monNum(err[i])+' خطأ';r.append(t);svg.append(r)});
 if(err.some(e=>e>0)){const p=document.createElementNS(NS,'polyline');p.setAttribute('points',err.map((e,i)=>(i*w+w/2)+','+(76-e/emax*60)).join(' '));p.setAttribute('fill','none');p.setAttribute('stroke','#dc2626');p.setAttribute('stroke-width','2');p.setAttribute('stroke-linejoin','round');p.setAttribute('vector-effect','non-scaling-stroke');svg.append(p)}
 const base=document.createElementNS(NS,'line');base.setAttribute('x1','0');base.setAttribute('x2','320');base.setAttribute('y1','78.5');base.setAttribute('y2','78.5');base.setAttribute('stroke','#e2e8ec');svg.append(base);
 const wrap=el('div'),legend=el('div',null,'monChartLegend'),a=el('span',useVis?'الزوار':'الطلبات'),b=el('span','الأخطاء');const ia=el('i');ia.style.background='#99d5cc';a.prepend(ia);const ib=el('i');ib.style.background='#dc2626';b.prepend(ib);legend.append(a,b);wrap.append(svg,legend);return wrap;
}
function monRow(title,sub,value,tone){const r=el('div',null,'monRow'),t=el('div');t.append(el('b',title));if(sub)t.append(el('small',sub));const v=el('span',value,'num');if(tone){v.style.color=tone==='bad'?'var(--bad)':tone==='warn'?'var(--warn)':'#15803d'}r.append(t,v);return r}
function monRender(){
 const d=monData;if(!d)return;const s=d.snapshot;
 const orb=$('monOrb');orb.className='monOrb'+(d.level==='good'?'':' '+d.level);orb.textContent=d.level==='good'?'✓':d.level==='warn'?'!':'✕';
 const bad=d.alerts.filter(a=>a.level==='bad').length,warn=d.alerts.filter(a=>a.level==='warn').length;
 $('monTitle').textContent=d.level==='good'?'كل إشي تمام':d.level==='warn'?'في إشي بدّه انتباه':'في مشكلة لازم تنحل';
 $('monSummary').textContent=!s?'لسا ما وصلت أول بيانات متابعة.':(s.stores||[]).length+' متاجر · '+(bad?bad+' مشكلة · ':'')+(warn?warn+' تنبيه · ':'')+'كل المواقع '+((s.stores||[]).every(x=>x.checks&&x.checks.storefront&&x.checks.storefront.up)?'شغّالة':'مش كلها شغّالة')+((s.stores||[]).some(x=>x.checks&&x.checks.images&&!x.checks.images.up)?' · في صور مش طالعة':'');
 $('monUpdated').textContent=s?'آخر تحديث: '+monAgo(s.collectedAt)+' ('+date(s.collectedAt)+')':'بانتظار أول تحديث';
 const alerts=$('monAlerts');alerts.replaceChildren();for(const a of d.alerts){const box=el('div',null,'monAlert '+a.level),t=el('div');box.append(el('i',a.level==='bad'?'⛔':a.level==='warn'?'⚠️':'ℹ️'));t.append(el('b',a.title),el('span',a.detail));box.append(t);alerts.append(box)}
 const kpis=$('monKpis');kpis.replaceChildren();
 if(!s){$('monStores').replaceChildren(el('div','أول ما تشتغل مهمة «تحديث المتابعة» على GitHub، الأرقام بتظهر هون.','monEmpty'));return}
 const stores=s.stores||[],sum=f=>stores.reduce((t,x)=>t+(Number(f(x))||0),0);
 const req=sum(x=>x.storefront&&x.storefront.requests24h),errs=sum(x=>x.storefront&&x.storefront.errors24h),rate=req?errs/req:0;
 const kpi=(label,value,sub,tone)=>{const k=el('div',null,'monKpi'+(tone?' '+tone:''));k.append(el('span',label),el('strong',value),el('small',sub));kpis.append(k)};
 const visKnown=stores.some(x=>x.visitorsToday!=null);kpi('زوار اليوم',visKnown?monNum(sum(x=>x.visitorsToday)):'—',visKnown?'كل المتاجر':'بدها صلاحية Zone Analytics للمفتاح');
 kpi('طلبات اليوم',monNum(sum(x=>x.orders&&x.orders.today)),monMoney(sum(x=>x.orders&&x.orders.todayTotal)));
 kpi('مبيعات آخر 7 أيام',monMoney(sum(x=>x.orders&&x.orders.weekTotal)),monNum(sum(x=>x.orders&&x.orders.week))+' طلب');
 kpi('نسبة الأخطاء',monPct(rate),monNum(errs)+' من '+monShort(req)+' طلب',rate>=0.05?'bad':rate>=0.01?'warn':'good');
 kpi('طلبات جديدة مستنية',monNum(sum(x=>x.orders&&x.orders.waiting)),'حالتها «جديد»',sum(x=>x.orders&&x.orders.waiting)?'warn':'');
 const grid=$('monStores');grid.replaceChildren();
 for(const st of stores){
  const card=el('article',null,'monStore'),head=el('div',null,'monStoreHead'),t=el('div');t.append(el('b',st.name),el('small',(st.storefrontUrl||'').replace(/^https:\/\//,'')));head.append(t);
  const pills=el('div',null,'monPills');const c=st.checks||{};
  if(c.storefront)pills.append(monPillEl(c.storefront.up?'المتجر شغّال · '+c.storefront.ms+'ms':'المتجر واقع',c.storefront.up?(c.storefront.ms>4000?'warn':''):'bad'));
  if(c.images)pills.append(monPillEl(c.images.up?'الصور شغّالة':'الصور مش طالعة',c.images.up?'':'bad'));
  if(c.admin)pills.append(monPillEl(c.admin.up?'اللوحة شغّالة':'اللوحة واقعة',c.admin.up?'':'bad'));
  if(st.version)pills.append(monPillEl('v'+st.version,'gray'));head.append(pills);card.append(head);
  const zone=(s.zones||[]).find(z=>z.name===st.zone);card.append(monChart(st.storefront&&st.storefront.daily,zone&&zone.traffic));
  const w=st.storefront||{},r=w.requests24h?w.errors24h/w.requests24h:0,o=st.orders||{},stats=el('div',null,'monStats');
  stats.append(monStat('زوار اليوم',monNum(st.visitorsToday)),monStat('طلبات الموقع',monShort(w.requests24h)),monStat('الأخطاء',w.requests24h?monPct(r):'—',r>=0.05?'bad':r>=0.01?'warn':'',w.requests24h?monNum(w.errors24h)+' خطأ':''),
   monStat('طلبات اليوم',monNum(o.today),'',monMoney(o.todayTotal)),monStat('طلبات 7 أيام',monNum(o.week),'',monMoney(o.weekTotal)),monStat('طلبات 30 يوم',monNum(o.month),'',monMoney(o.monthTotal)),
   monStat('جديدة مستنية',monNum(o.waiting),o.waiting?'warn':''),monStat('آخر طلب',o.lastAt?monAgo(o.lastAt):'—'),monStat('سرعة المعالج p99',w.cpuP99!=null?Math.round(w.cpuP99)+'ms':'—',w.cpuP99>200?'warn':''),
   monStat('قاعدة البيانات',monBytes(st.database&&st.database.bytes)),monStat('الصور',monBytes(st.media&&st.media.bytes)),monStat('عدد الصور',monShort(st.media&&st.media.objects)));
  card.append(stats);
  const links=el('div',null,'row');links.style.display='flex';links.style.gap='7px';links.style.flexWrap='wrap';if(st.storefrontUrl)links.append(link('فتح المتجر ↗',st.storefrontUrl));if(st.adminUrl)links.append(link('لوحة الإدارة ↗',st.adminUrl));card.append(links);
  grid.append(card);
 }
 const u=s.usage||{},usage=$('monUsage');usage.replaceChildren();$('monPeriod').textContent='من '+new Date(u.periodStart||Date.now()).toLocaleDateString('en-GB');
 for(const [key,def] of Object.entries(d.limits)){const v=Number(u[key]);if(!isFinite(v))continue;const ratio=v/def.limit,box=el('div',null,'monUse'),top=el('div',null,'monUseTop'),fmt=def.unit==='bytes'?monBytes:def.unit==='ms'?(x=>monShort(Math.round(x/1000))+' s'):monShort;top.append(el('b',def.label),el('span',fmt(v)+' / '+fmt(def.limit)+' · '+monPct(ratio)));const bar=el('div',null,'monBar'+(ratio>=1?' bad':ratio>=0.8?' warn':'')),fill=el('i');fill.style.width=Math.max(1,Math.min(100,ratio*100))+'%';bar.append(fill);box.append(top,bar);usage.append(box)}
 const runs=$('monRuns');runs.replaceChildren();
 for(const r of s.runs||[]){const ok=r.last&&r.last.conclusion==='success',row=monRow(r.label,r.last?(ok?'نجحت':'النتيجة: '+r.last.conclusion)+' · '+monAgo(r.last.at)+(r.running?' · شغّالة هلأ':''):(r.error?'ما قدرنا نقرأها':'لسا ما اشتغلت'),'',r.last?(ok?'good':'bad'):'warn');const v=row.querySelector('.num');v.replaceChildren(r.url?link(ok?'✓ فتح':'✕ فتح',r.last&&r.last.url||r.url):el('span','—'));runs.append(row)}
 const zones=$('monZones');zones.replaceChildren();
 for(const z of s.zones||[]){const tr=z.traffic||[],week=tr.reduce((t,x)=>t+x.visitors,0),threats=tr.reduce((t,x)=>t+x.threats,0),reqs=tr.reduce((t,x)=>t+x.requests,0),cached=tr.reduce((t,x)=>t+x.cached,0);zones.append(monRow(z.name,(z.status==='active'?'فعّال':z.status)+' · '+(z.plan||'')+(z.ssl?' · SSL: '+z.ssl:'')+' · كاش '+(reqs?monPct(cached/reqs):'—')+' · '+monNum(threats)+' تهديد انصدّ',monNum(week)+' زائر/أسبوع',z.status==='active'?'':'bad'))}
 const backups=$('monBackups');backups.replaceChildren();const b=s.backups;
 if(b&&b.latest){const age=(Date.now()-b.latest.at)/864e5;backups.append(monRow('آخر نسخة كاملة لقاعدة بيانات',b.latest.key.split('/').slice(0,3).join(' / ')+' · '+monBytes(b.latest.bytes),monAgo(b.latest.at),age>14?'warn':'good'))}else backups.append(monRow('آخر نسخة كاملة','ما في نسخ محفوظة','—','warn'));
 backups.append(monRow('الاسترجاع التلقائي (Time Travel)','Cloudflare بيحفظ تاريخ كل قاعدة بيانات وبيقدر يرجّعها لأي لحظة بآخر 30 يوم','مفعّل','good'));
 if(b)backups.append(monRow('عدد النسخ الكاملة المحفوظة','بمخزن store-platform-backups',monNum(b.fullCount)));
 const acc=s.account||{};$('monAccountCount').textContent=(acc.workers||[]).length+' Workers · '+(acc.databases||[]).length+' قواعد · '+(acc.buckets||[]).length+' مخازن';
 const fill=(id,items,fn)=>{const box=$(id);box.replaceChildren();for(const x of items||[])box.append(fn(x))};
 fill('monDbs',acc.databases,x=>monRow(x.name,'',monBytes(x.bytes)));fill('monBuckets',acc.buckets,x=>monRow(x.name,x.objects!=null?monNum(x.objects)+' ملف':'',monBytes(x.bytes)));fill('monWorkers',acc.workers,x=>monRow(x.name,'',x.modifiedAt?'نُشر '+monAgo(x.modifiedAt):'—'));
 const gaps=(s.errors||[]).map(e=>e.section);$('monGaps').textContent=gaps.length?'أقسام ما قدرنا نقرأها بآخر تحديث (صلاحية المفتاح ما بتسمح أو الخدمة ما ردّت): '+gaps.join('، '):'';
}
async function refreshMonitor(){if(monBusy)return;monBusy=true;try{monData=await api('/api/monitor');monRender()}catch(e){$('monTitle').textContent='ما قدرنا نحمّل المتابعة';$('monSummary').textContent=e.message}finally{monBusy=false}}
$('monRefresh').onclick=()=>void refreshMonitor();
`;
