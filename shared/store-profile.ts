import {defaultTheme,normalizeTheme,type ThemeSettings} from './store-theme';
import {validCurrency,validDigits,DEFAULT_DIGITS,type DigitStyle} from './money';
export type StoreProfile = {inventoryEnabled:boolean;mobileProductColumns:2|3;freeShippingEnabled:boolean;freeShippingThreshold:number;publicOrigin:string;googleAnalyticsId:string;googleAnalyticsEnabled:boolean;metaPixelId:string;metaPixelEnabled:boolean;theme:ThemeSettings;currency:string;currencySymbol:string;digits:DigitStyle;lowStockThreshold:number;monthlySalesGoal:number;assistantEnabled:boolean};
// Stores created before 1.8.2 priced everything in shekels with Latin digits; that stays their default until changed.
export const emptyProfile:StoreProfile={inventoryEnabled:true,mobileProductColumns:2,freeShippingEnabled:false,freeShippingThreshold:0,publicOrigin:'',googleAnalyticsId:'',googleAnalyticsEnabled:false,metaPixelId:'',metaPixelEnabled:false,theme:defaultTheme,currency:'ILS',currencySymbol:'',digits:DEFAULT_DIGITS,lowStockThreshold:5,monthlySalesGoal:0,assistantEnabled:false};
export function normalizeStoreProfile(value:unknown):StoreProfile{
 const row=value&&typeof value==='object'?value as Record<string,unknown>:{};
 let publicOrigin='';try{const url=new URL(String(row.publicOrigin||''));if(url.protocol==='https:'&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash)publicOrigin=url.origin}catch{}
 const googleAnalyticsId=String(row.googleAnalyticsId||'').trim().toUpperCase(),metaPixelId=String(row.metaPixelId||'').trim();
 return {inventoryEnabled:row.inventoryEnabled!==false,mobileProductColumns:row.mobileProductColumns===3?3:2,freeShippingEnabled:row.freeShippingEnabled===true,freeShippingThreshold:Number.isFinite(Number(row.freeShippingThreshold))?Math.max(0,Math.round(Number(row.freeShippingThreshold)*100)/100):0,publicOrigin,googleAnalyticsId:/^G-[A-Z0-9]{4,32}$/.test(googleAnalyticsId)?googleAnalyticsId:'',googleAnalyticsEnabled:row.googleAnalyticsEnabled===true,metaPixelId:/^\d{5,30}$/.test(metaPixelId)?metaPixelId:'',metaPixelEnabled:row.metaPixelEnabled===true,theme:normalizeTheme(row.theme),currency:validCurrency(String(row.currency||'').trim().toUpperCase())?String(row.currency).trim().toUpperCase():emptyProfile.currency,currencySymbol:String(row.currencySymbol||'').trim().slice(0,8),digits:validDigits(row.digits)?row.digits:DEFAULT_DIGITS,lowStockThreshold:Number.isFinite(Number(row.lowStockThreshold))&&Number(row.lowStockThreshold)>=1?Math.min(999,Math.round(Number(row.lowStockThreshold))):5,monthlySalesGoal:Number.isFinite(Number(row.monthlySalesGoal))?Math.max(0,Math.round(Number(row.monthlySalesGoal))):0,assistantEnabled:row.assistantEnabled===true};
}
export function validateStoreProfile(value:unknown):StoreProfile{
 const row=value as Record<string,unknown>,profile=normalizeStoreProfile(row);
 if(row.inventoryEnabled!==undefined&&typeof row.inventoryEnabled!=="boolean")throw new Error("إعداد إدارة المخزون غير صالح");
 for(const key of ['publicOrigin','googleAnalyticsId','metaPixelId'] as const)if(String(row[key]||'').trim()&&!profile[key])throw new Error('قيمة غير صالحة في إعداد '+key);
 if(profile.googleAnalyticsEnabled&&!profile.googleAnalyticsId)throw new Error('أدخل معرّف Google Analytics قبل تفعيله');
 if(profile.metaPixelEnabled&&!profile.metaPixelId)throw new Error('أدخل رقم Meta Pixel قبل تفعيله');
 if((profile.googleAnalyticsEnabled||profile.metaPixelEnabled)&&!profile.publicOrigin)throw new Error('حدّد رابط المتجر الرئيسي قبل تفعيل التتبع');
 if(row.currency!==undefined&&!validCurrency(String(row.currency||'').trim().toUpperCase()))throw new Error('رمز العملة غير صالح (مثال: ILS، JOD، USD)');
 if(row.currencySymbol!==undefined&&String(row.currencySymbol||'').trim().length>8)throw new Error('رمز العملة المخصص طويل جداً (8 أحرف كحد أقصى)');
 if(row.digits!==undefined&&!validDigits(row.digits))throw new Error('نظام الأرقام غير مدعوم');
 if(row.mobileProductColumns!==undefined&&![2,3].includes(row.mobileProductColumns as number))throw new Error('عدد الأعمدة يجب أن يكون 2 أو 3');
 if(profile.freeShippingEnabled&&(!Number.isFinite(Number(row.freeShippingThreshold))||Number(row.freeShippingThreshold)<=0||Number(row.freeShippingThreshold)>1000000))throw new Error('أدخل حدًا صالحًا للتوصيل المجاني');
 return profile;
}
export function trackingAllowed(profile:StoreProfile,url:URL){return Boolean(profile.publicOrigin)&&url.origin===profile.publicOrigin;}
export function googleAnalyticsHead(profile:StoreProfile,url:URL){
 if(!trackingAllowed(profile,url)||!profile.googleAnalyticsEnabled||!profile.googleAnalyticsId)return '';
 const id=profile.googleAnalyticsId;
 return '<script async src="https://www.googletagmanager.com/gtag/js?id='+id+'"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","'+id+'");</script>';
}
