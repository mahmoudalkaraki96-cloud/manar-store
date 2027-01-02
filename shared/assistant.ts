/**
 * 1.14.0: the «ساعدني أختار» shopping assistant. This file is the part that needs no AI and no database:
 * it reads a visitor's answers, scores the store's own products and orders them. Prices, photos and
 * availability always come from the catalog, never from a model.
 */
import type {CatalogResponse,Category,Product} from "../app/catalog-types";

export const ASSISTANT_WHO=["gift","bride","home","host"] as const;
export type AssistantWho=typeof ASSISTANT_WHO[number];
export type AssistantFilters={who?:AssistantWho;categoryIds:number[];min?:number;max?:number;terms:string[]};
/** Why a product is suggested. Every code is a fact the store can back up. */
export type AssistantReason="popular"|AssistantWho|"offer"|"budget"|"match";
export type AssistantPick={product:Product;reason:AssistantReason};

export const ASSISTANT_TEXT_MAX=200,ASSISTANT_PAGE=4,ASSISTANT_EXCLUDE_MAX=80;
const MAX_TERMS=8,POPULAR_ORDERS=3;

export const assistantNorm=(value:string)=>value.toLowerCase().replace(/[\u064b-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/\s+/g," ").trim();

// Written against normalised text (ه for ة, ا for أ). "no" words keep a mop from being offered as a gift.
const rules:Record<AssistantWho,{yes:RegExp;no:RegExp;minPrice:number}>={
 gift:{yes:/فناجين|مجات|مج |طقم قهوه|طقم شاي|فازه|فازات|تحف|مبخره|شمع|مرايا|مرايه|ساعه|جاط|مضايف|مكسرات|صواني تقديم|صينيه|شوكولا|ضيافه|ابجوره|اضاءه|ترمس|ترامس|سكريات|علبه محارم|شجر|ورد/,no:/مهملات|نفايات|ممسحه|مكنسه|فرشاه|دعسه|دعسات|كوي|منشر|مناشر|غسيل|ليف|مقلاه|مغرفه|قشاره|مصفاه|فتاحه|خرطوم|علاقات|شماع|ممالح|زيت وخل|فرن/,minPrice:20},
 bride:{yes:/طقم|اطقم|طناجر|طنجره|سفره|صحون|خلاط|مكواه|غلايه كهربائيه|سلال غسيل|سله غسيل|مناشر|طاوله كوي|ملاعق|كاسات|مطربانات|علب حفظ|اطقم حمام|مرايا|مرايه/,no:/اطفال|ولادي|مدرسه|العاب|فتاحه|خرطوم/,minPrice:30},
 home:{yes:/تخزين|تنظيم|حمام|غسيل|طناجر|طنجره|علب حفظ|مطربانات|خزائن|ستاند|منظم|مهملات|ادوات تحضير|ملاعق|اجهزه|دعسات|مقلاه/,no:/ستاند كيك|تحف|فازه|مبخره/,minPrice:0},
 host:{yes:/مضايف|صواني تقديم|صينيه|مكسرات|فناجين|كاسات|جاط|ضيافه|شوكولا|ترمس|ترامس|غلايات|طقم قهوه|ابريق|اباريق|صحون|سفره|ستاند كيك|محارم|تقديم/,no:/مهملات|ممسحه|مكنسه|دعسات|غسيل|كوي|اطفال|مدرسه/,minPrice:10},
};

function treeIds(categories:Category[],roots:number[]){
 const ids=new Set<number>(roots);let added=true;
 while(added){added=false;for(const c of categories)if(c.parentId!=null&&ids.has(c.parentId)&&!ids.has(c.id)){ids.add(c.id);added=true}}
 return ids;
}
/** Top-level category of every category, so variety can be judged by department. */
function rootOf(categories:Category[]){
 const byId=new Map(categories.map(c=>[c.id,c])),roots=new Map<number,number>();
 for(const c of categories){let current=c,steps=0;while(current.parentId!=null&&byId.has(current.parentId)&&steps++<10)current=byId.get(current.parentId)!;roots.set(c.id,current.id)}
 return roots;
}

/** Lowest price a visitor can actually buy now (sold-out options do not count). */
export function assistantPrice(product:Product){
 const open=(product.variants||[]).filter(v=>product.inventoryEnabled===false||v.stock>0).map(v=>v.price??product.price);
 return open.length?Math.min(...open):product.price;
}
export const assistantImage=(product:Product)=>product.image||product.images?.[0]||product.variants?.find(v=>v.image)?.image||"";

const num=(value:unknown)=>{const n=Number(value);return value!=null&&value!==""&&Number.isFinite(n)&&n>=0&&n<=1_000_000?n:undefined};
/** Filters from an untrusted source (the browser, or the model's structured answer). */
export function readAssistantFilters(value:unknown,categories:Category[]):AssistantFilters{
 const row=value&&typeof value==="object"?value as Record<string,unknown>:{},known=new Set(categories.filter(c=>c.active).map(c=>c.id));
 const list=(v:unknown)=>Array.isArray(v)?v:[];
 let min=num(row.min),max=num(row.max);if(max===0)max=undefined;if(min!=null&&max!=null&&min>max)[min,max]=[max,min];
 return {
  who:ASSISTANT_WHO.find(who=>who===row.who),
  categoryIds:[...new Set(list(row.categoryIds).map(Number).filter(id=>known.has(id)))].slice(0,8),
  ...(min!=null?{min}:{}),...(max!=null?{max}:{}),
  terms:[...new Set(list(row.terms).filter((t):t is string=>typeof t==="string").map(t=>assistantNorm(t).slice(0,40)).filter(t=>t.length>1))].slice(0,MAX_TERMS),
 };
}

/** Phone numbers, e-mails and links never leave the store: they are cut from the question first. */
export function cleanAssistantText(value:unknown){
 return (typeof value==="string"?value:"").normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g," ").replace(/https?:\S+|www\.\S+|\S+@\S+/gi," ").replace(/\+?\d[\d\s().-]{6,}\d/g," ").replace(/\s+/g," ").trim().slice(0,ASSISTANT_TEXT_MAX);
}

const stop=new Set("بدي بدنا اريد عايز شي اشي شيء حاجه على عن من في الى مع او لحد حد حدود تحت اقل اكثر فوق شيكل شكل ميزانيه سعر يكون تكون حلو حلوه مرتب مرتبه كويس رخيص هديه لامي لابوي امي ابوي لصاحبتي لاختي اختي خالتي مره مرتي زوجتي بتحب بحب عندي الي اللي هاد هاي ممكن لو سمحت رقمي تلفوني جوالي وايميلي ايميلي i a an the for to my me want need gift something under with and of is who likes אני רוצה משהו מתנה עד של עם את".split(" ").map(assistantNorm));
/** Plain reading of a sentence, used when the AI is off, capped or failing. */
export function plainAssistantFilters(text:string):AssistantFilters{
 const value=assistantNorm(text.replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))),has=(pattern:RegExp)=>pattern.test(value);
 const who:AssistantWho|undefined=has(/عروس|عرايس|جهاز العر|bride|wedding|כלה/)?"bride":has(/ضيوف|ضيف|ضيافه|عزومه|guests?|hosting|אורחים/)?"host":has(/هدي|عيد ميلاد|لامي|gift|present|מתנה/)?"gift":has(/لبيتي|لداري|بيتي|my home|לבית/)?"home":undefined;
 const amount=value.match(/(?:لحد|حد|تحت|اقل من|under|up to|max|עד)\s*(\d{1,5})|(\d{1,5})\s*(?:شيكل|شيقل|₪|nis|ils|ש"?ח)/),max=amount?Number(amount[1]||amount[2]):undefined;
 const terms=value.replace(/[^\p{L}\p{N}\s]/gu," ").split(" ").filter(w=>w.length>2&&!/^\d+$/.test(w)&&!stop.has(w)&&!/عروس|عرايس|ضيوف|ضيف|هدي|عزوم|لبيتي|لداري|bride|wedding|guest|present/.test(w)).map(w=>w.replace(/^(?:وال|بال|لل|ال)(?=.{3,})/,""));
 return {...(who?{who}:{}),categoryIds:[],...(max?{max}:{}),terms:[...new Set(terms)].slice(0,MAX_TERMS)};
}

// Normalising 4,000 names is the slow part, so it is done once per loaded catalog copy.
type Words={name:string;place:string;other:string;detail:string};
const wordsCache=new WeakMap<Product,Words>();
function productWords(product:Product):Words{
 let words=wordsCache.get(product);
 if(!words)wordsCache.set(product,words={name:assistantNorm(product.name),place:assistantNorm(`${product.category} ${product.subcategory||""}`),other:assistantNorm(`${product.keywords||""} ${Object.values(product.translations||{}).map(t=>t?.name||"").join(" ")}`),detail:assistantNorm((product.description||"").slice(0,400))});
 return words;
}

type Scored={product:Product;score:number;root:number;reason:AssistantReason};
/**
 * Orders the catalog for these answers. Price, availability and chosen categories are strict; who it is for
 * only changes the order, so a narrow choice still shows what the store has.
 */
export function rankAssistant(data:CatalogResponse,filters:AssistantFilters,exclude:number[]=[],limit=ASSISTANT_PAGE):AssistantPick[]{
 const roots=rootOf(data.categories),skip=new Set(exclude),inCategory=filters.categoryIds.length?treeIds(data.categories,filters.categoryIds):null;
 const rule=filters.who?rules[filters.who]:null,scored:Scored[]=[];
 for(const product of data.products){
  if(skip.has(product.id)||!product.active||!product.inStock||!assistantImage(product))continue;
  const price=assistantPrice(product);
  if(!(price>0)||(filters.min!=null&&price<filters.min)||(filters.max!=null&&price>filters.max))continue;
  const categoryHit=Boolean(inCategory&&product.categoryId!=null&&inCategory.has(product.categoryId));
  const {name,place,other,detail}=productWords(product);
  let score=0,termHits=0,whoHit=false;
  {
   for(const term of filters.terms){const value=name.includes(term)?6:place.includes(term)?4:other.includes(term)?4:detail.includes(term)?1:0;if(value){termHits++;score+=value}}
  }
  // A chosen category is strict. Words alone are strict too; with both, either one is enough.
  if(inCategory&&!categoryHit&&!(filters.terms.length&&termHits))continue;
  if(!inCategory&&filters.terms.length&&!termHits)continue;
  if(categoryHit)score+=3;
  if(rule){
   const text=`${name} ${place} `;
   if(rule.no.test(text))score-=8;else if(rule.yes.test(text)){whoHit=price>=rule.minPrice;score+=whoHit?6:1}
   if(price<rule.minPrice)score-=3;
  }
  score+=Math.min(3,Math.log2(1+product.orders))+Math.min(1,product.views/400)+(product.featured?1:0)+(product.oldPrice?0.5:0);
  // With a ceiling, something near it usually fits the occasion better than the cheapest item in the store.
  if(filters.max!=null)score+=1.5*Math.min(1,price/filters.max);
  const reason:AssistantReason=product.orders>=POPULAR_ORDERS?"popular":whoHit&&filters.who?filters.who:product.oldPrice?"offer":termHits?"match":filters.max!=null?"budget":"match";
  scored.push({product,score,root:roots.get(product.categoryId??-1)??-1,reason});
 }
 scored.sort((a,b)=>b.score-a.score||b.product.createdAt-a.product.createdAt||a.product.id-b.product.id);
 // Variety: each repeat from the same shelf costs points, so four cards are not four of the same mug.
 const pool=scored.slice(0,300),out:AssistantPick[]=[],shelf=new Map<number,number>(),department=new Map<number,number>(),words=new Map<string,number>();
 const first=(product:Product)=>productWords(product).name.split(" ").slice(0,2).join(" ");
 while(out.length<limit&&pool.length){
  let best=0,bestScore=-Infinity;
  for(let i=0;i<pool.length;i++){
   const item=pool[i],value=item.score-2.5*(shelf.get(item.product.categoryId??-1)||0)-2*(words.get(first(item.product))||0)-(inCategory?0:1.5*(department.get(item.root)||0));
   if(value>bestScore){bestScore=value;best=i}
  }
  const [item]=pool.splice(best,1),key=item.product.categoryId??-1,start=first(item.product);
  shelf.set(key,(shelf.get(key)||0)+1);department.set(item.root,(department.get(item.root)||0)+1);words.set(start,(words.get(start)||0)+1);
  out.push({product:item.product,reason:item.reason});
 }
 return out;
}

/** First screen: a photo for each occasion and each department that has enough to show. */
export function assistantStart(data:CatalogResponse){
 const used:number[]=[];
 const photo=(filters:AssistantFilters)=>{const [pick]=rankAssistant(data,filters,used,1);if(pick)used.push(pick.product.id);return pick?assistantImage(pick.product):""};
 const who=ASSISTANT_WHO.map(key=>({key,image:photo({who:key,categoryIds:[],terms:[]})}));
 const categories=data.categories.filter(c=>c.parentId==null&&c.active).sort((a,b)=>a.sortOrder-b.sortOrder||a.id-b.id)
  .filter(c=>rankAssistant(data,{categoryIds:[c.id],terms:[]},[],3).length===3)
  .map(c=>({id:c.id,name:c.name,translations:Object.fromEntries(Object.entries(c.translations||{}).filter(([,text])=>text?.name).map(([language,text])=>[language,{name:text!.name}])),image:photo({categoryIds:[c.id],terms:[]})}));
 return {who,categories};
}
