// Client loaders for /api/catalog/<view> (1.8.6): each page loads only the products it shows.
// Same {categories, products} shape and the same one-minute background refresh as the full catalog.
import {freshCache,type CatalogResponse,type Category,type Product} from "./catalog-types";

type View=ReturnType<typeof freshCache<CatalogResponse>>;
const views=new Map<string,View>();

function fetchView(path:string):Promise<CatalogResponse>{
 return fetch(path,{cache:"no-store"}).then(response=>{
  // Unknown category/product: answer like the full catalog would (categories, no products) so pages show "not found".
  if(response.status===404&&!path.startsWith("/api/catalog/categories"))return loadCategories().then(data=>({...data,products:[]}));
  if(!response.ok)throw new Error("catalog_view_"+response.status);
  return response.json() as Promise<CatalogResponse>;
 });
}
// 1.9.6: every product a page has loaded, so opening one shows it at once while its own view loads.
const known=new Map<number,Product>();
let knownCategories:Category[]=[];
function remember(data:CatalogResponse){
 // 1.10.12: a trimmed list copy never replaces a full product already loaded.
 for(const product of data.products||[])if(!product.listOnly||!known.get(product.id)||known.get(product.id)?.listOnly)known.set(product.id,product);
 if(data.categories?.length)knownCategories=data.categories;
 return data;
}
function view(path:string){
 let cache=views.get(path);
 if(!cache){cache=freshCache<CatalogResponse>("catalog:"+path,()=>fetchView(path));views.set(path,cache)}
 return cache.get().then(remember);
}
/** A product already loaded by this visit (with its loaded neighbours from the same category), or undefined. */
export function productPreview(id:number|string):CatalogResponse|undefined{
 const product=known.get(Number(id));
 if(!product)return undefined;
 const related=[...known.values()].filter(item=>item.id!==product.id&&item.categoryId===product.categoryId).slice(0,12);
 const companions=(product.companions||[]).map(companion=>known.get(companion)).filter((item):item is Product=>Boolean(item));
 return {categories:knownCategories,products:[product,...companions,...related]};
}

export const loadCategories=()=>view("/api/catalog/categories");
export const loadHomeCatalog=()=>view("/api/catalog/home");
export const loadCategoryCatalog=(slug:string)=>view(`/api/catalog/category/${encodeURIComponent(slug)}`);
export const loadCollectionCatalog=(name:string)=>view(`/api/catalog/collection/${encodeURIComponent(name)}`);
export const loadProductCatalog=(id:number|string)=>view(`/api/catalog/product/${encodeURIComponent(String(id))}`);
/** 1.12.1: tries a load again after a short wait (a phone app resumed from the background often loses its first request). */
export async function loadWithRetry<T>(load:()=>Promise<T>,waits:number[]=[700,2000]):Promise<T>{
 let lastError:unknown;
 for(let attempt=0;attempt<=waits.length;attempt++){
  if(attempt>0)await new Promise(resolve=>setTimeout(resolve,waits[attempt-1]));
  try{return await load()}catch(error){lastError=error}
 }
 throw lastError;
}
/** 1.12.1: tells the store's logs that a page could not load (page, reason and app mode only; nothing about the visitor). */
export function reportLoadFailure(what:string,error:unknown,attempts:number){
 if(typeof window==="undefined")return;
 try{
  const standalone=window.matchMedia?.("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
  const body=JSON.stringify({what,page:window.location.pathname,reason:error instanceof Error?error.name+": "+error.message:String(error),attempts,standalone,online:navigator.onLine});
  void fetch("/api/client-error",{method:"POST",headers:{"content-type":"application/json"},body,keepalive:true}).catch(()=>{});
 }catch{}
}
/** Products for the cart and favorites, by id. */
export function loadItemsCatalog(ids:number[]){
 const list=[...new Set(ids.filter(id=>Number.isInteger(id)&&id>0))].sort((a,b)=>a-b);
 return list.length?view(`/api/catalog/items?ids=${list.join(",")}`):loadCategories().then(data=>({...data,products:[]}));
}
/** Header search suggestions; not kept between queries. */
export function searchCatalog(query:string,language:string,signal?:AbortSignal):Promise<CatalogResponse>{
 return fetch(`/api/catalog/search?q=${encodeURIComponent(query.trim())}&lang=${encodeURIComponent(language)}`,{cache:"no-store",signal}).then(response=>{
  if(!response.ok)throw new Error("catalog_view_"+response.status);
  return response.json() as Promise<CatalogResponse>;
 });
}
/** 1.10.13: products for the search results page (every match, as light cards); not kept between searches. */
export function searchResultsCatalog(query:string,language:string,signal?:AbortSignal):Promise<CatalogResponse>{
 return fetch(`/api/catalog/results?q=${encodeURIComponent(query.trim())}&lang=${encodeURIComponent(language)}`,{cache:"no-store",signal}).then(response=>{
  if(!response.ok)throw new Error("catalog_view_"+response.status);
  return response.json() as Promise<CatalogResponse>;
 }).then(remember);
}
export const refreshCatalogViews=()=>Promise.allSettled([...views.values()].map(cache=>cache.refresh()));
export const catalogViewsStale=()=>[...views.values()].some(cache=>cache.isStale());
