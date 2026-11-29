export const operationsStyle = String.raw`
.ops{margin-block:14px 22px;padding:18px;border-block-start:3px solid #147d77;background:#fff;border-radius:10px}
.opsHead{display:flex;align-items:start;justify-content:space-between;gap:14px;flex-wrap:wrap}
.opsHead h2,.opsCard h3{margin:0 0 8px}.opsHelp{color:#526874;font-size:13px}
.opsCards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:12px;margin-top:14px}
.opsCard{border:1px solid #dbe4e8;border-radius:8px;padding:13px;min-width:0}
.opsCard p{margin:8px 0}.opsCard progress{width:100%;height:10px;accent-color:#147d77}
.opsCard[data-level=warning] progress{accent-color:#976300}.opsCard[data-level=critical] progress{accent-color:#b33742}
.opsFlag{font-weight:bold}.opsCard[data-level=critical] .opsFlag{color:#a12132}
.opsChart{height:48px;display:flex;align-items:end;gap:3px;border-bottom:1px solid #cbd9df;margin-block:8px;direction:ltr}
.opsChart span{background:#418e87;min-width:2px;flex:1}.opsDates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:8px 0}
.opsDates input{box-sizing:border-box;width:100%;min-width:0}.opsCard form{margin-top:13px}.opsCard label{font-size:12px}
`;

export const operationsMarkup = `<section class="ops" aria-labelledby="operations-heading">
<div class="opsHead"><div><h2 id="operations-heading">التراخيص وصحة قواعد البيانات</h2><div class="opsHelp">تنبيه التخزين عند 75%، وحالة حرجة عند 90%. القياس يومي.</div></div>
<button class="btn" id="reloadOperations" type="button">تحديث العرض</button></div>
<p id="operationsStatus" class="opsHelp" role="status">جاري تحميل البيانات…</p><div id="operationsCards" class="opsCards"></div></section>`;

export const operationsScript = String.raw`
(() => {
 const cards = document.getElementById('operationsCards'), status = document.getElementById('operationsStatus');
 const format = new Intl.NumberFormat('en', {maximumFractionDigits: 2});
 const localDate = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Hebron'});
 const displayDate = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Hebron'});
 const make = (tag, text, cls) => {const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node};
 const size = bytes => bytes >= 1e9 ? format.format(bytes/1e9)+' GB' : format.format(bytes/1e6)+' MB';
 async function request(path, options) {
  const response=await fetch(path, {cache:'no-store', ...options});
  const json=await response.json();
  if(!response.ok)throw Error(json.error||'تعذر تحميل البيانات.');
  return json;
 }
 async function refresh() {
  const [data, state]=await Promise.all([request('/api/operations'),request('/api/state')]);
  const today=localDate.format(new Date());
  let due=0, critical=0;
  const output=document.createDocumentFragment();
  for(const store of state.stores){
   const license=data.licenses.find(row=>row.store_id===store.id);
   const points=data.samples.filter(row=>row.store_id===store.id);
   const last=points.at(-1);
   const box=make('article',null,'opsCard');
   box.append(make('h3',store.nameAr||store.id));
   if(last){
    const percent=last.bytes*100/data.ceilingBytes;
    box.dataset.level=percent>=90?'critical':percent>=75?'warning':'normal';
    if(percent>=90)critical++;
    const level=percent>=90?'حرجة':percent>=75?'تنبيه':'ضمن السقف';
    const progress=make('progress');progress.max=100;progress.value=Math.min(100,percent);
    progress.setAttribute('aria-label','استخدام قاعدة '+(store.nameAr||store.id));
    box.append(make('p',size(last.bytes)+' / '+size(data.ceilingBytes)+' · '+format.format(percent)+'%'),progress,
     make('p',level+' · المتبقي '+size(Math.max(0,data.ceilingBytes-last.bytes)),'opsFlag'),
     make('p','آخر قراءة '+displayDate.format(last.sampled_at)+(Date.now()-last.sampled_at>3*86400000?' · القراءة قديمة':''),'opsHelp'));
    if(points.length>1){
     const chart=make('div',null,'opsChart');chart.setAttribute('role','img');chart.setAttribute('aria-label','حجم قاعدة البيانات خلال آخر '+points.length+' قراءة');
     const max=Math.max(1,...points.map(point=>point.bytes));
     for(const point of points){
      const bar=make('span');bar.style.height=Math.max(2,point.bytes*100/max)+'%';
      bar.title=displayDate.format(point.sampled_at)+' · '+size(point.bytes);chart.append(bar);
     }
     box.append(chart);
    }
   }else box.append(make('p',store.resources?.databaseId?'بانتظار أول قراءة لحجم قاعدة البيانات.':'قاعدة البيانات غير مربوطة.','opsHelp'));
   const remaining=license?Math.round((Date.parse(license.expires_on)-Date.parse(today))/86400000):null;
   if(remaining!==null&&remaining<=30)due++;
   const label=!license?'الترخيص بحاجة إعداد':remaining<0?'الترخيص منتهي':license.starts_on>today?'الترخيص يبدأ '+license.starts_on:remaining<=30?'التجديد خلال '+remaining+' يوم':'ترخيص ساري حتى '+license.expires_on;
   box.append(make('p',label,'opsFlag'));
   if(license?.renewed_at)box.append(make('p','آخر تجديد '+displayDate.format(license.renewed_at),'opsHelp'));
   const form=make('form'), grid=make('div',null,'opsDates');
   const starts=make('input'), expires=make('input');
   for(const [input,title,value] of [[starts,'تاريخ التفعيل',license?.starts_on],[expires,'تاريخ الانتهاء',license?.expires_on]]){
    input.type='date';input.required=true;input.value=value||'';
    const field=make('label',title);field.append(input);grid.append(field);
   }
   const save=make('button',license?'حفظ الترخيص أو التجديد':'حفظ الترخيص','btn');save.type='submit';
   form.append(grid,save);
   form.addEventListener('submit',async event=>{
    event.preventDefault();save.disabled=true;
    try{
     await request('/api/stores/'+encodeURIComponent(store.id)+'/license',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({startsOn:starts.value,expiresOn:expires.value})});
     await refresh();
    }catch(error){status.textContent=error.message}
    finally{save.disabled=false}
   });
   box.append(form);output.append(box);
  }
  cards.replaceChildren(output);
  status.textContent=state.stores.length?'تراخيص تحتاج تجديد: '+due+' · قواعد في حالة حرجة: '+critical:'أضف متجرًا لتظهر قراءاته هنا.';
 }
 const load=()=>refresh().catch(error=>{status.textContent=error.message});
 document.getElementById('reloadOperations').addEventListener('click',load);
 load();
})();
`;
