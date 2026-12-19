// 1.13.0: the console's monitoring page. Limits are what the Workers Paid plan includes each month
// (above them Cloudflare bills the extra); alerts are computed when the page asks, so a stale snapshot is itself an alert.
export const MONITOR_LIMITS={
 workerRequests:{limit:10_000_000,label:'طلبات الـWorkers هذا الشهر',unit:'count'},
 workerCpuMs:{limit:30_000_000,label:'وقت المعالج (CPU) هذا الشهر',unit:'ms'},
 d1RowsRead:{limit:25_000_000_000,label:'صفوف مقروءة من قواعد البيانات',unit:'count'},
 d1RowsWritten:{limit:50_000_000,label:'صفوف مكتوبة بقواعد البيانات',unit:'count'},
 d1StorageBytes:{limit:5_000_000_000,label:'حجم قواعد البيانات',unit:'bytes'},
 r2StorageBytes:{limit:10_000_000_000,label:'تخزين الصور والملفات (R2)',unit:'bytes'},
 r2ClassA:{limit:1_000_000,label:'عمليات كتابة R2 (فئة A)',unit:'count'},
 r2ClassB:{limit:10_000_000,label:'عمليات قراءة R2 (فئة B)',unit:'count'},
} as const;
export type Alert={level:'bad'|'warn'|'info';title:string;detail:string;store?:string};
type Rec=Record<string,any>;
const HOUR=3600_000,DAY=24*HOUR;
export function monitorAlerts(snap:Rec|null,now=Date.now()):Alert[]{
 const out:Alert[]=[];
 if(!snap){out.push({level:'warn',title:'لسا ما في بيانات متابعة',detail:'أول تحديث بيوصل خلال نص ساعة من تشغيل مهمة المتابعة.'});return out}
 const age=now-Number(snap.collectedAt||0);
 if(age>3*HOUR)out.push({level:'warn',title:'بيانات المتابعة قديمة',detail:'آخر تحديث قبل '+Math.round(age/HOUR)+' ساعة. تأكّد إنه مهمة «تحديث المتابعة» شغّالة على GitHub.'});
 for(const s of snap.stores||[]){
  for(const [key,label] of [['storefront','المتجر'],['admin','لوحة الإدارة']] as const){const c=s.checks?.[key];if(c&&!c.up)out.push({level:'bad',title:label+' واقع: '+s.name,detail:'الرابط ما ردّ ('+(c.status||c.error||'بدون رد')+').',store:s.id});else if(c&&c.ms>4000)out.push({level:'warn',title:label+' بطيء: '+s.name,detail:'الرد أخذ '+(c.ms/1000).toFixed(1)+' ثانية.',store:s.id})}
  const img=s.checks?.images;if(img&&!img.up)out.push({level:'bad',title:'الصور مش طالعة بمتجر '+s.name,detail:(img.ok?img.ok+' من '+img.checked+' صور طلعت':'ولا صورة من '+img.checked+' طلعت')+' (الرد: '+(img.status||'بدون رد')+'). غالباً مخزن الصور R2 واقف.',store:s.id});
  const w=s.storefront;if(w&&w.requests24h>=200){const rate=w.errors24h/w.requests24h;if(rate>=0.05)out.push({level:'bad',title:'أخطاء كثيرة بمتجر '+s.name,detail:pct(rate)+' من الطلبات فشلت آخر 24 ساعة ('+num(w.errors24h)+' خطأ).',store:s.id});else if(rate>=0.01)out.push({level:'warn',title:'أخطاء بمتجر '+s.name,detail:pct(rate)+' من الطلبات فشلت آخر 24 ساعة ('+num(w.errors24h)+' خطأ).',store:s.id})}
  if(w&&w.exceededResources24h>0)out.push({level:'warn',title:'طلبات تجاوزت حد المعالج بـ'+s.name,detail:num(w.exceededResources24h)+' طلب آخر 24 ساعة.',store:s.id});
  const a=s.admin;if(a&&a.requests24h>=50&&a.errors24h/a.requests24h>=0.05)out.push({level:'warn',title:'أخطاء بلوحة إدارة '+s.name,detail:pct(a.errors24h/a.requests24h)+' من الطلبات فشلت آخر 24 ساعة.',store:s.id});
  if(s.orders&&s.orders.waiting>0)out.push({level:'info',title:num(s.orders.waiting)+' طلب جديد مستني بـ'+s.name,detail:'طلبات حالتها «جديد» ولسا ما انفتحت.',store:s.id});
 }
 const u=snap.usage||{};
 for(const [key,def] of Object.entries(MONITOR_LIMITS)){const value=Number(u[key]);if(!Number.isFinite(value))continue;const r=value/def.limit;if(r>=1)out.push({level:'bad',title:def.label+' تجاوز المشمول بالخطة',detail:'في رسوم إضافية على الزيادة.'});else if(r>=0.8)out.push({level:'warn',title:def.label+' قرّب يخلص',detail:'مستخدم '+pct(r)+' من المشمول بالخطة.'})}
 for(const r of snap.runs||[]){if(r.last&&r.last.conclusion&&r.last.conclusion!=='success'&&r.last.conclusion!=='skipped'&&r.last.conclusion!=='cancelled')out.push({level:r.file==='warm-thumbnails.yml'?'bad':'warn',title:'آخر تشغيل فشل: '+r.label,detail:'افتحها على GitHub لتشوف السبب.'})}
 const night=(snap.runs||[]).find((r:Rec)=>r.file==='warm-thumbnails.yml');if(night&&night.lastSuccessAt&&now-night.lastSuccessAt>2*DAY)out.push({level:'warn',title:'مهمة الليل ما نجحت من يومين',detail:'آخر نجاح قبل '+Math.round((now-night.lastSuccessAt)/DAY)+' يوم.'});
 const b=snap.backups?.latest;if(b&&now-b.at>14*DAY)out.push({level:'warn',title:'آخر نسخة احتياطية كاملة قديمة',detail:'عمرها '+Math.round((now-b.at)/DAY)+' يوم. قواعد البيانات عندها استرجاع تلقائي (Time Travel) لآخر 30 يوم بس.'});
 for(const z of snap.zones||[]){if(z.status!=='active'||z.paused)out.push({level:'bad',title:'الدومين '+z.name+' مش فعّال',detail:'حالته على Cloudflare: '+z.status+(z.paused?' (موقوف)':'')})}
 const order={bad:0,warn:1,info:2};return out.sort((x,y)=>order[x.level]-order[y.level]);
}
export function monitorLevel(alerts:Alert[]){return alerts.some(a=>a.level==='bad')?'bad':alerts.some(a=>a.level==='warn')?'warn':'good'}
function pct(r:number){return (r*100).toFixed(r<0.1?1:0)+'%'}
function num(n:number){return Number(n).toLocaleString('en-GB')}
