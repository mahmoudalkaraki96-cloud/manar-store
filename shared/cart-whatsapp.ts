/**
 * 1.13.4: the "finish this cart on WhatsApp" link. It only builds a wa.me address: no order is created and
 * the cart stays as it is. Items are named by item number instead of links so a large cart stays readable.
 */
export type CartWhatsappLine={name:string;option?:string;itemNumber?:number;qty:number;price:number;customizations?:Record<string,string>;notes?:string};
export type CartWhatsappInput={number:string;storeName:string;lines:CartWhatsappLine[];code?:string;discount?:number;total:number};
type Translate=(key:string,values?:Record<string,string|number>)=>string;

// Currency formatting adds invisible direction marks and hard spaces that only get in the way inside a chat message.
const plain=(value:string)=>value.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g,"").replace(/\u00a0/g," ").trim();

export function cartWhatsappText(input:CartWhatsappInput,t:Translate,money:(amount:number)=>string){
 const price=(amount:number)=>plain(money(amount));
 const items=input.lines.map((line,index)=>[
  `${index+1}) ${plain(line.name)}`,
  line.option&&`${t("cart.wa_option")} ${plain(line.option)}`,
  line.itemNumber!=null&&`${t("cart.wa_item_number")} #${line.itemNumber}`,
  `${t("quantity")}: ${line.qty}`,
  `${t("cart.wa_price")} ${line.qty>1?`${price(line.price)} × ${line.qty} = ${price(line.price*line.qty)}`:price(line.price)}`,
  ...Object.entries(line.customizations||{}).filter(([,value])=>value?.trim()).map(([label,value])=>`${plain(label)}: ${value.trim()}`),
  line.notes?.trim()&&`${t("cart.wa_note")} ${line.notes.trim()}`,
 ].filter(Boolean).join("\n"));
 const summary=[
  input.code&&`${t("discount_code")}: ${input.code}`,
  Boolean(input.discount)&&`${t("discount")}: ${price(input.discount||0)}`,
  t("cart.wa_total",{amount:price(input.total)}),
  t("cart.wa_zone"),
 ].filter(Boolean).join("\n");
 return [t("cart.wa_intro",{store:input.storeName}),...items,summary].join("\n\n");
}

/** Empty when the store has no WhatsApp number or the cart is empty, so the caller shows no button. */
export function cartWhatsappLink(input:CartWhatsappInput,t:Translate,money:(amount:number)=>string){
 const number=input.number.replace(/\D/g,"");
 return number&&input.lines.length?`https://wa.me/${number}?text=${encodeURIComponent(cartWhatsappText(input,t,money))}`:"";
}
