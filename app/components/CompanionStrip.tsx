"use client";
import {useEffect,useState} from "react";
import {catalogText,variantText,optionTitle,stockLimit,productAvailable,type Product,type Variant} from "../catalog-types";
import {useStoreLanguage} from "../store-language";
import {productThumbnail} from "../image-utils";
import {addCartItem} from "../cart-storage";

/** Items the strip can offer: on sale now and addable in one tap (no customer text fields to fill). */
export function offeredCompanions(product:Product,catalog:Product[]):Product[]{
 const byId=new Map(catalog.map(item=>[item.id,item]));
 return (product.companions||[]).map(id=>byId.get(id)).filter((item):item is Product=>Boolean(item&&item.id!==product.id&&item.active!==false&&productAvailable(item)&&!item.customFields?.length));
}

const availableVariants=(item:Product)=>(item.variants||[]).filter(variant=>stockLimit(item,variant)>0);

// 1.10.5: «يُطلب معه عادةً» inside the buy box. The current product comes first, then the owner's items;
// the visitor ticks what they want and adds them all (with this product) in one go.
export default function CompanionStrip({product,image,price,qty,available,catalog,onAddMain,onAdded}:{product:Product;image?:string;price:number;qty:number;available:boolean;catalog:Product[];onAddMain:()=>void;onAdded:()=>void}){
 const {money,language,sourceCode,t}=useStoreLanguage();
 const items=offeredCompanions(product,catalog);
 const [selected,setSelected]=useState<Map<number,Variant|undefined>>(()=>new Map()),[picking,setPicking]=useState<number|null>(null),[notice,setNotice]=useState("");
 useEffect(()=>{setSelected(new Map());setPicking(null);setNotice("")},[product.id]);
 if(!items.length)return null;
 const name=(item:Product)=>catalogText(item,language,"name")||item.name;
 const priceOf=(item:Product)=>selected.get(item.id)?.price??item.price;
 const choose=(item:Product,variant?:Variant)=>{const next=new Map(selected);next.set(item.id,variant);setSelected(next);setPicking(null)};
 const toggle=(item:Product)=>{
  if(selected.has(item.id)){const next=new Map(selected);next.delete(item.id);setSelected(next);if(picking===item.id)setPicking(null);return}
  const variants=availableVariants(item);
  if(!item.variants?.length)choose(item);
  else if(variants.length===1)choose(item,variants[0]);
  else setPicking(picking===item.id?null:item.id);
 };
 const chosen=items.filter(item=>selected.has(item.id));
 const total=(available?price*qty:0)+chosen.reduce((sum,item)=>sum+priceOf(item),0);
 const count=chosen.length+(available?1:0);
 const addAll=()=>{
  if(!count)return;
  if(available)onAddMain();
  for(const item of chosen)addCartItem(item,selected.get(item.id),1);
  onAdded();setNotice(t("companions.added",{count}));setSelected(new Map());
  window.setTimeout(()=>setNotice(""),2200);
 };
 const pickingItem=items.find(item=>item.id===picking);
 return <section className="companionStrip" aria-label={t("companions.title")}>
  <div className="companionStripHead"><b>{t("companions.title")}</b><span>{t("companions.hint")}</span></div>
  <div className="companionStripRow">
   <div className="companionCard current" aria-current="true">
    <div className="companionImage">{image?<img src={productThumbnail(image,384)} alt="" loading="lazy" decoding="async"/>:<i>▧</i>}<span className="companionBadge">{t("companions.this_item")}</span></div>
    <div className="companionName">{name(product)}</div>
    <div className="companionPrice">{money(price)}</div>
   </div>
   <div className="companionPlus" aria-hidden>+</div>
   {items.map(item=>{const on=selected.has(item.id),variant=selected.get(item.id);return <button type="button" key={item.id} className={"companionCard"+(on?" on":"")+(picking===item.id?" picking":"")} aria-pressed={on} aria-label={t("companions.select",{name:name(item)})} onClick={()=>toggle(item)}>
    <div className="companionImage">{item.image?<img src={productThumbnail(item.image,384)} alt="" loading="lazy" decoding="async"/>:<i>▧</i>}<span className="companionCheck" aria-hidden>✓</span></div>
    <div className="companionName">{name(item)}{variant&&<small> · {variantText(variant,language)}</small>}</div>
    <div className="companionPrice">{money(priceOf(item))}</div>
   </button>})}
  </div>
  {pickingItem&&<div className="companionVariantPicker"><span>{t("companions.choose_option",{option:optionTitle(pickingItem,language,sourceCode,t("product.option_fallback")),name:name(pickingItem)})}</span><div>{availableVariants(pickingItem).map(variant=><button type="button" key={variant.sku||variant.id} onClick={()=>choose(pickingItem,variant)}>{variantText(variant,language)} · {money(variant.price??pickingItem.price)}</button>)}</div></div>}
  <div className="companionTotal">
   <div><span>{available?t("companions.summary",{count:chosen.length}):t("companions.summary_only",{count:chosen.length})}</span><b>{money(total)}</b></div>
   <button type="button" className="mainBtn" disabled={!count} onClick={addAll}>{t("companions.add_selected",{count})}</button>
  </div>
  {notice&&<div className="productAddedNotice" role="status">{notice}</div>}
 </section>;
}
