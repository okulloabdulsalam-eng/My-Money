// Pure calculation functions. NOTE: debts never have interest, rates or penalties.
const DAY=864e5,days=(a,b)=>Math.round((new Date(b)-new Date(a))/DAY);
export const daysBetween=days;
export const PERIOD_DAYS={Daily:1,Weekly:7,Monthly:30,Yearly:365};

// ---- Debts ----
export const paidTotal=d=>(d.payments||[]).reduce((s,p)=>s+p.amount,0);
export const remaining=d=>Math.max(0,d.amount-paidTotal(d));
export const percentPaid=d=>d.amount?Math.min(100,paidTotal(d)/d.amount*100):0;
/** Status is derived, never stored: Paid > Overdue > Active. */
export function debtStatus(d,today){
 if(remaining(d)<=0)return{key:'paid',icon:'✔',text:'Paid'};
 if(d.due&&d.due<today)return{key:'overdue',icon:'⚠',text:`Overdue (${days(d.due,today)} days late)`};
 return{key:'active',icon:'●',text:'Active'};
}
/** Payoff estimate: average paid per day since borrowing, projected forward. Returns ISO date or null. */
export function payoffDate(d,today){
 const paid=paidTotal(d),rem=remaining(d);if(!paid||!rem)return null;
 const last=d.payments.reduce((m,p)=>p.date>m?p.date:m,d.borrowed);
 const elapsed=Math.max(1,days(d.borrowed,last)),perDay=paid/elapsed;
 return new Date(new Date(today).getTime()+Math.ceil(rem/perDay)*DAY).toISOString().slice(0,10);
}

// ---- Investments (rate is the yearly % ) ----
/** simple = P*r*t ; compound = P*((1+r)^t - 1) profit. t in years. */
export function profit(P,ratePct,type,years){const r=ratePct/100;
 return type==='compound'?P*(Math.pow(1+r,years)-1):P*r*years}
export const expectedProfit=(inv,period)=>profit(principal(inv),inv.rate,inv.rtype,PERIOD_DAYS[period]/365);
export const principal=inv=>inv.amount+(inv.moves||[]).reduce((s,m)=>s+(m.type==='top-up'?m.amount:-m.amount),0);

// ---- Money ----
/** Expected monthly net from RECURRING income and expenses (monthly). */
export const monthlyNet=t=>t.filter(x=>x.recurring).reduce((s,x)=>s+(x.type==='income'?x.amount:-x.amount),0);
/** Savings projection: current balance + monthly net scaled to the period. */
export const projectSavings=(net,period)=>net*({Week:7,Month:30,Year:365}[period]/30);
export const monthlyNeeded=(g,today)=>{const m=Math.max(1,Math.ceil(days(today,g.date)/30));return Math.max(0,g.target-g.saved)/m};
export const emergencyMonths=(savings,monthlyExpenses)=>monthlyExpenses>0?savings/monthlyExpenses:null;
