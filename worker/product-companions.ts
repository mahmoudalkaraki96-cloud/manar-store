// 1.10.5: "ordered together" items. The owner picks them on the product screen; the product page
// shows them inside the buy box. The table creates itself the first time a store reads or saves it.
type Statement={bind(...values:unknown[]):Statement;all<T=Record<string,unknown>>():Promise<{results:T[]}>;run():Promise<unknown>};
type Database={prepare(query:string):Statement;batch(statements:Statement[]):Promise<unknown>};

const SCHEMA="CREATE TABLE IF NOT EXISTS product_companions (product_id INTEGER NOT NULL, companion_id INTEGER NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, companion_id))";

/** Companion ids per product, in the owner's order. */
export async function loadCompanions(db:Database):Promise<Map<number,number[]>>{
 let rows:Array<{product_id:number;companion_id:number}>=[];
 try{rows=(await db.prepare("SELECT product_id,companion_id FROM product_companions ORDER BY product_id,sort_order,companion_id").all<{product_id:number;companion_id:number}>()).results}
 catch{await db.prepare(SCHEMA).run()}
 const map=new Map<number,number[]>();
 for(const row of rows){const id=Number(row.product_id),companion=Number(row.companion_id);if(id===companion)continue;const list=map.get(id);if(list)list.push(companion);else map.set(id,[companion])}
 return map;
}

/** Unique positive ids in the order given, without the product itself. */
export function companionIds(input:unknown,productId:number):number[]{
 if(!Array.isArray(input))return [];
 const seen=new Set<number>();
 for(const value of input){const id=Number(value);if(Number.isInteger(id)&&id>0&&id!==productId)seen.add(id)}
 return [...seen];
}

/**
 * Replaces a product's companions. With bothWays, each newly added item also gets this product
 * at the end of its own list, and an item removed here drops this product from its list.
 */
export async function saveCompanions(db:Database,productId:number,input:unknown,bothWays:boolean){
 await loadCompanions(db);
 const wanted=companionIds(input,productId);
 const existing=wanted.length?(await db.prepare("SELECT id FROM products WHERE deleted_at IS NULL AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(wanted)).all<{id:number}>()).results.map(row=>Number(row.id)):[];
 const alive=new Set(existing),ids=wanted.filter(id=>alive.has(id));
 const before=(await db.prepare("SELECT companion_id FROM product_companions WHERE product_id=?").bind(productId).all<{companion_id:number}>()).results.map(row=>Number(row.companion_id));
 const kept=new Set(ids),old=new Set(before);
 const statements=[db.prepare("DELETE FROM product_companions WHERE product_id=?").bind(productId),
  ...ids.map((id,index)=>db.prepare("INSERT INTO product_companions(product_id,companion_id,sort_order) VALUES (?,?,?)").bind(productId,id,index))];
 if(bothWays){
  for(const id of ids)if(!old.has(id))statements.push(db.prepare("INSERT OR IGNORE INTO product_companions(product_id,companion_id,sort_order) VALUES (?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM product_companions WHERE product_id=?))").bind(id,productId,id));
  for(const id of before)if(!kept.has(id))statements.push(db.prepare("DELETE FROM product_companions WHERE product_id=? AND companion_id=?").bind(id,productId));
 }
 await db.batch(statements);
 return ids;
}
