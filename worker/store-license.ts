// 1.11.0: the platform writes each store's license and open/closed choice into the store's own database
// (table store_license_state, one row). The store decides from it alone: no call to the platform per request.
// Missing table, missing row or a read error means "open": a platform problem never closes a store.
export const LICENSE_GRACE_DAYS=3;
export const LICENSE_WARNING_DAYS=7;
export type LicenseRow={closed?:number|boolean|null;expires_on?:string|null;grace_days?:number|null};
export type LicenseState='open'|'warning'|'grace'|'closed';
export type LicenseView={state:LicenseState;reason:null|'manual'|'expired';expiresOn:string|null;closesOn:string|null;daysLeft:number|null};
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
export function hebronDay(now:number){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Hebron'}).format(new Date(now))}
export function addDays(day:string,days:number){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
const between=(later:string,earlier:string)=>Math.round((Date.parse(later+'T00:00:00Z')-Date.parse(earlier+'T00:00:00Z'))/86400000);
export function validDay(value:unknown):value is string{return typeof value==='string'&&dayPattern.test(value)&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value}

/** The license is valid through expires_on (inclusive); the grace days follow, then the store closes. */
export function licenseView(row:LicenseRow|null|undefined,now=Date.now()):LicenseView{
 const expiresOn=row&&validDay(row.expires_on)?row.expires_on:null;
 const grace=Number.isInteger(row?.grace_days)&&Number(row?.grace_days)>=0&&Number(row?.grace_days)<=60?Number(row?.grace_days):LICENSE_GRACE_DAYS;
 const closesOn=expiresOn?addDays(expiresOn,grace+1):null,today=hebronDay(now),daysLeft=expiresOn?between(expiresOn,today):null;
 if(row&&(row.closed===true||row.closed===1))return {state:'closed',reason:'manual',expiresOn,closesOn,daysLeft};
 if(daysLeft===null)return {state:'open',reason:null,expiresOn,closesOn,daysLeft};
 if(daysLeft>=0)return {state:daysLeft<LICENSE_WARNING_DAYS?'warning':'open',reason:null,expiresOn,closesOn,daysLeft};
 if(-daysLeft<=grace)return {state:'grace',reason:null,expiresOn,closesOn,daysLeft};
 return {state:'closed',reason:'expired',expiresOn,closesOn,daysLeft};
}

type Db={prepare(sql:string):{first<T=Record<string,unknown>>():Promise<T|null>}};
let cached:{at:number;row:LicenseRow|null}|null=null;
export async function readLicense(db:Db,now=Date.now()):Promise<LicenseView>{
 if(!cached||now-cached.at>60000){
  let row:LicenseRow|null=null;
  try{row=await db.prepare('SELECT closed,expires_on,grace_days FROM store_license_state WHERE id=1').first<LicenseRow>()}catch{row=null}
  cached={at:now,row};
 }
 return licenseView(cached.row,now);
}
export function resetLicenseCache(){cached=null}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const CLOSED_TEXT:Record<string,{title:string;named:string;body:string}>={
 ar:{title:'المتجر مغلق مؤقتاً',named:' مغلق مؤقتاً',body:'نعتذر، المتجر غير متاح حالياً. نرجو المحاولة لاحقاً.'},
 he:{title:'החנות סגורה זמנית',named:' סגורה זמנית',body:'מתנצלים, החנות אינה זמינה כרגע. נסו שוב מאוחר יותר.'},
 en:{title:'This store is temporarily closed',named:' is temporarily closed',body:'Sorry, the store is not available right now. Please try again later.'},
};
/** The page has no lang or dir: the worker sets them from the store's default language. */
export function closedStorePage(storeName:string,languageCode='AR'){
 const name=escapeHtml(storeName.slice(0,100)),text=CLOSED_TEXT[languageCode.slice(0,2).toLowerCase()]||CLOSED_TEXT.en;
 const heading=name?name+escapeHtml(text.named):escapeHtml(text.title);
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${heading}</title><link rel="icon" href="/_store/favicon"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f7f9;color:#1f2d36;font-family:Tahoma,Arial,sans-serif;padding:24px;box-sizing:border-box}main{max-width:420px;text-align:center;background:#fff;border:1px solid #e3e8ec;border-radius:18px;padding:36px 28px}img{width:72px;height:72px;border-radius:16px;object-fit:contain}h1{font-size:22px;margin:18px 0 10px}p{color:#5f707b;line-height:1.9;margin:0}</style></head><body><main><img src="/_store/favicon" alt=""><h1>${heading}</h1><p>${escapeHtml(text.body)}</p></main></body></html>`;
}
export const READ_ONLY_MESSAGE='المتجر مغلق مؤقتاً، ولوحة الإدارة للعرض فقط. تواصل مع إدارة المنصة.';
