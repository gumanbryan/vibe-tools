import {dec,sum} from '../domain/money.js';
import {prepareTrades} from '../performance/portfolio.js';

// Quantity alone cannot distinguish an odd lot from a partial regular execution.
// Only propose ungrouped cash records without day-trade or other matching links.
export function previewOddLotRepair(book,{date='9999-12-31',accountId=null}={}){
 const draft=structuredClone(book),selected=t=>!accountId||t.accountId===accountId;
 const linked=new Set((book.allocations??[]).flatMap(a=>[a.openTradeId,a.closeTradeId]));
 const changes=[],skipped=[];
 for(const t of draft.trades){
  if(!selected(t)||t.date>date)continue;
  const small=dec(t.qty).gt(0)&&dec(t.qty).lt(1000);
  const wrongMinimum=t.marketType==='odd'&&dec(t.ruleSnapshot?.minOdd??book.accounts.find(a=>a.id===t.accountId)?.profile?.minOdd??1).gte(20);
  if(!small&&!wrongMinimum)continue;
  if(t.marketType!=='odd'&&(t.marketType!=='regular'||t.creditType!=='cash'||t.dayType||t.feeGroupId||t.taxGroupId||linked.has(t.id))){
   if(small&&t.marketType==='regular')skipped.push({...t,reason:'信用、當沖、委託分組或配對紀錄，請逐筆核對市場別'});
   continue;
  }
  if(t.marketType==='odd'&&!wrongMinimum)continue;
  changes.push({id:t.id,date:t.date,accountId:t.accountId,code:t.code,side:t.side,qty:t.qty,price:t.price,beforeMarket:t.marketType,actual:t.actualGrossFee!=null&&t.actualGrossFee!==''});
  t.marketType='odd';
  if(t.ruleSnapshot&&dec(t.ruleSnapshot.minOdd??1).gte(20))t.ruleSnapshot.minOdd='1';
 }
 const accountChanges=[];
 for(const a of draft.accounts)if(selected({accountId:a.id})&&dec(a.profile.minOdd??1).gte(20)){
  accountChanges.push({id:a.id,before:a.profile.minOdd,after:'1'});a.profile.minOdd='1';
 }
 if(!changes.length&&!accountChanges.length)return {draft,changes,skipped,accountChanges,feeSaving:'0',rebateReduction:'0',netSaving:'0'};
 const before=new Map(prepareTrades(book,date).details.map(t=>[t.id,t])),after=new Map(prepareTrades(draft,date).details.map(t=>[t.id,t]));
 for(const c of changes){const a=before.get(c.id),b=after.get(c.id);Object.assign(c,{beforeFee:a.grossFee,afterFee:b.grossFee,beforeRebate:a.rebate,afterRebate:b.rebate,feeSaving:dec(a.grossFee).minus(b.grossFee).toString()});}
 const feeSaving=sum(changes.map(c=>c.feeSaving)),rebateReduction=sum(changes.map(c=>dec(c.beforeRebate).minus(c.afterRebate)));
 return {draft,changes,skipped,accountChanges,feeSaving:feeSaving.toString(),rebateReduction:rebateReduction.toString(),netSaving:feeSaving.minus(rebateReduction).toString()};
}
