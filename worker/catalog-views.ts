// Page-sized slices of the catalog (1.8.6). Every view keeps the {categories, products} shape of /api/catalog,
// with only the products that page shows, so the storefront's existing filtering and sorting stay unchanged.
import {companionGroup,matchesLocale,type CatalogResponse,type Category,type Product} from "../app/catalog-types";

export const CATALOG_VIEW_NAMES=["categories","home","category","collection","product","items","search"] as const;
const MAX_IDS=200,MAX_SEARCH=60,RELATED=12;

function treeIds(categories:Category[],rootId:number){
 const ids=new Set<number>([rootId]);let added=true;
 while(added){added=false;for(const c of categories)if(c.parentId!=null&&ids.has(c.parentId)&&!ids.has(c.id)){ids.add(c.id);added=true}}
 return ids;
}
const pick=(data:CatalogResponse,products:Product[]):CatalogResponse=>{
 const seen=new Set<number>(),order=new Map(data.products.map((p,i)=>[p.id,i]));
 // Same relative order as the full list, so "first N" rows on the client match what the full list would give.
 const list=products.filter(p=>!seen.has(p.id)&&seen.add(p.id)).sort((a,b)=>(order.get(a.id)??0)-(order.get(b.id)??0));
 return {...data,products:list};
};
const top=(list:Product[],limit:number)=>list.slice(0,limit);
const collections:Record<string,(products:Product[])=>Product[]>={
 offers:p=>p.filter(x=>x.oldPrice),
 featured:p=>p.filter(x=>x.featured),
 newest:p=>[...p].sort((a,b)=>b.createdAt-a.createdAt),
 "most-ordered":p=>p.filter(x=>x.orders>0).sort((a,b)=>b.orders-a.orders),
 "top-rated":p=>p.filter(x=>x.ratingCount>0).sort((a,b)=>b.rating-a.rating),
 // 1.10.12: «كل المنتجات» loads through the collection view too, so it gets the trimmed list.
 all:p=>p,
};

/** 1.10.12: never sent to the storefront: purchase price, wholesale price and supplier details stay in the admin. */
export function publicCatalog(data:CatalogResponse):CatalogResponse{
 return {...data,products:data.products.map(product=>{
  const copy:Record<string,unknown>={...product};delete copy.purchasePrice;delete copy.wholesale;delete copy.suppliers;
  if(product.variants)copy.variants=product.variants.map(variant=>{const item:Record<string,unknown>={...variant};delete item.wholesale;delete item.purchasePrice;return item});
  return copy as unknown as Product;
 })};
}

const onlyNames=(translations:Product["translations"])=>{
 const names:Record<string,{name:string}>={};
 for(const [language,text] of Object.entries(translations||{}))if(text?.name)names[language]={name:text.name};
 return names;
};
/** 1.10.12: what a product card, the list search box and sorting need; the product page loads the rest. */
export function cardProduct(product:Product):Product{
 // The card shows image (or the first of images), so a second copy of the same picture is left out.
 const firstImage=(image:unknown,images:string[]|undefined)=>image?[]:(images||[]).slice(0,1);
 const copy:Record<string,unknown>={...product,listOnly:true,translations:onlyNames(product.translations),images:firstImage(product.image,product.images)};
 for(const key of ["description","specifications","seoTitle","seoDescription","video","companions","slug"])delete copy[key];
 if(product.variants)copy.variants=product.variants.map(variant=>({...variant,translations:onlyNames(variant.translations),images:firstImage(variant.image,variant.images)}));
 return copy as unknown as Product;
}
const cards=(data:CatalogResponse):CatalogResponse=>({...data,products:data.products.map(cardProduct)});

export function categoriesView(data:CatalogResponse):CatalogResponse{return {...data,products:[]}}

/** Union of every home-page row (each limited to the store's row size) plus each top-level category's row. */
export function homeView(data:CatalogResponse,limit:number):CatalogResponse{
 const n=Math.max(1,Math.min(24,Math.round(limit)||6)),chosen:Product[]=[];
 for(const [name,select] of Object.entries(collections))if(name!=="all")chosen.push(...top(select(data.products),n));
 for(const root of data.categories.filter(c=>c.parentId==null)){const ids=treeIds(data.categories,root.id);chosen.push(...top(data.products.filter(p=>p.categoryId!=null&&ids.has(p.categoryId)),n))}
 return pick(data,chosen);
}

/** All products in a category and its subcategories (the category page filters and sorts them). */
export function categoryView(data:CatalogResponse,slug:string):CatalogResponse|null{
 const category=data.categories.find(c=>c.slug===slug);if(!category)return null;
 const ids=treeIds(data.categories,category.id);
 return cards(pick(data,data.products.filter(p=>p.categoryId!=null&&ids.has(p.categoryId))));
}

export function collectionView(data:CatalogResponse,name:string):CatalogResponse|null{
 const select=collections[name];return select?cards(pick(data,select(data.products))):null;
}

/** One product (by id or item number), its companions and the products the page shows as related (same category). */
export function productView(data:CatalogResponse,key:number):CatalogResponse|null{
 const product=data.products.find(p=>p.id===key)||data.products.find(p=>p.itemNumber===key);if(!product)return null;
 // 1.10.5: plus the owner's "ordered together" items, however many there are; 1.10.10: the whole linked group.
 const companions=new Set(companionGroup(product.id,data.products));
 return pick(data,[product,...data.products.filter(p=>companions.has(p.id)),...top(data.products.filter(p=>p.id!==product.id&&p.categoryId===product.categoryId),RELATED)]);
}

export function itemsView(data:CatalogResponse,ids:number[]):CatalogResponse{
 const wanted=new Set(ids.filter(id=>Number.isInteger(id)&&id>0).slice(0,MAX_IDS));
 return pick(data,data.products.filter(p=>wanted.has(p.id)));
}

/** Header search: products matching in the visitor's language (or the base text), capped for a dropdown. */
export function searchView(data:CatalogResponse,query:string,language:string):CatalogResponse{
 const q=query.trim().slice(0,80);if(!q)return {...data,products:[]};
 return {...data,products:data.products.filter(p=>matchesLocale(p,q,language)).slice(0,MAX_SEARCH)};
}

/** 1.10.13: the search results page. Every match (up to MAX_RESULTS) as light cards, so the page no longer downloads the whole catalog. */
export const MAX_RESULTS=1000;
export function resultsView(data:CatalogResponse,query:string,language:string):CatalogResponse{
 const q=query.trim().slice(0,80);if(!q)return {...data,products:[]};
 return {...data,products:data.products.filter(p=>matchesLocale(p,q,language)).slice(0,MAX_RESULTS).map(cardProduct)};
}

/** Parses /api/catalog/<view>[/<arg>]; null when the path is not a catalog view. */
export function catalogViewRequest(pathname:string,search:URLSearchParams){
 const m=pathname.match(/^\/api\/catalog\/([a-z]+)(?:\/([^/]+))?\/?$/);if(!m)return null;
 const [,view,raw]=m,arg=raw?decodeURIComponent(raw):"";
 switch(view){
  case "categories":return {view,arg:""};
  case "home":return {view,arg:""};
  case "category":return arg?{view,arg}:null;
  case "collection":return arg in collections?{view,arg}:null;
  case "product":return /^\d+$/.test(arg)?{view,arg}:null;
  case "items":return {view,arg:(search.get("ids")||"").split(",").filter(id=>/^\d+$/.test(id)).slice(0,MAX_IDS).sort((a,b)=>Number(a)-Number(b)).join(",")};
  case "search":case "results":return {view,arg:(search.get("q")||"").trim().slice(0,80),lang:(search.get("lang")||"").toUpperCase().replace(/[^A-Z-]/g,"").slice(0,8)};
  default:return null;
 }
}
