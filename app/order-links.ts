// 1.10.6: the order page links this device has, so a customer can find their orders again.
export type SavedOrder={number:number;key:string;createdAt:number};
const STORAGE="storefront-order-links",MAX=20;
export function savedOrders():SavedOrder[]{
 try{const list=JSON.parse(localStorage.getItem(STORAGE)||"[]");return Array.isArray(list)?list.filter(item=>item&&typeof item.key==="string"&&Number(item.number)>0).slice(0,MAX):[]}catch{return []}
}
export function rememberOrder(number:number,key:string,createdAt=Date.now()){
 if(!key)return;
 try{localStorage.setItem(STORAGE,JSON.stringify([{number,key,createdAt},...savedOrders().filter(item=>item.key!==key)].slice(0,MAX)))}catch{}
}
export const orderPagePath=(key:string)=>"/order/"+encodeURIComponent(key);
