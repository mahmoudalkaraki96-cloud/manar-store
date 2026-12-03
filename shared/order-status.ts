// 1.10.6: the steps a customer sees on their order page. Cancelled orders show their own badge instead.
export const ORDER_STEPS=["new","confirmed","preparing","shipped","delivered"] as const;
export type OrderStep=typeof ORDER_STEPS[number];
const STEP_OF:Record<string,number>={draft:0,new:0,pending:0,confirmed:1,preparing:2,processing:2,shipped:3,delivered:4,completed:4};
/** Index in ORDER_STEPS for a stored status, or -1 for a cancelled order. */
export function orderStep(status:string){return status==="cancelled"?-1:STEP_OF[status]??0}
