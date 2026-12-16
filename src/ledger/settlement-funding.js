import {dec,sum} from '../domain/money.js';
import {settlementSchedule} from './settlements.js';

// Forecast bank cash, per account, in settlement order. Receivables, rebates,
// collateral and another account's surplus are not cash available for payment.
export function settlementFunding(book,snapshot){
 if(!snapshot)return [];
 const date=snapshot.date,seen=new Set(),cashDays=new Map();
 const accounts=book.accounts.filter(a=>snapshot.accountId==='combined'||snapshot.accountId===a.id);
 const ids=new Set(accounts.map(a=>a.id));
 for(const e of snapshot.entries??[]){
  if(!ids.has(e.accountId)||e.date>date||seen.has(e.id))continue;seen.add(e.id);
  const amount=sum(e.lines.filter(l=>l.bucket==='cash').map(l=>dec(l.debit).minus(l.credit)));
  if(!cashDays.has(e.accountId))cashDays.set(e.accountId,new Map());
  const days=cashDays.get(e.accountId);days.set(e.date,dec(days.get(e.date)??0).plus(amount));
 }
 const rows=settlementSchedule(snapshot.entries??[]),warnings=[];
 const cents=n=>n.toDecimalPlaces(2);
 const warning=(a,due,cash)=>({accountId:a.id,accountName:a.name,date:due,shortfall:cents(cash.neg()).toString(),amount:cents(cash.neg()).ceil().toString(),projectedCash:cash.toString()});
 for(const a of accounts){
  const schedule=rows.filter(r=>r.accountId===a.id),days=[...(cashDays.get(a.id)??[])].sort(([a],[b])=>a.localeCompare(b));
  let cash=dec(0),negativeSince=null;
  for(const [day,amount] of days){cash=cash.plus(amount);if(cents(cash).gte(0))negativeSince=null;else if(!negativeSince)negativeSince=day;}
  if(cents(cash).lt(0)){
   // Date-based settlement posting does not mean the bank payment was funded.
   // Keep a warning on and after the due day until an actual cash entry covers it.
   const due=schedule.find(r=>r.date>=negativeSince&&r.date<=date&&dec(r.amount).lt(0));
   if(due){warnings.push(warning(a,due.date,cash));continue;}
  }
  for(const r of schedule.filter(r=>r.date>date)){
   cash=cash.plus(r.amount);
   if(cents(cash).lt(0)&&dec(r.amount).lt(0)){
    warnings.push(warning(a,r.date,cash));break;
   }
  }
 }
 return warnings.sort((a,b)=>a.date.localeCompare(b.date)||a.accountId.localeCompare(b.accountId));
}
