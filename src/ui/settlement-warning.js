import {E,num} from './helpers.js';
export function settlementWarning(warnings,{asOf,today,now=new Date()}={}){
 if(!warnings?.length)return '';
 const historical=asOf&&today&&asOf!==today;
 return warnings.map(w=>{
  const weekday=['日','一','二','三','四','五','六'][new Date(w.date+'T00:00:00Z').getUTCDay()];
  const overdue=!historical&&now.getTime()>=Date.parse(w.date+'T10:00:00+08:00');
  return `<div class="settlement-warning" role="alert" data-settlement-warning data-account="${E(w.accountId)}"><strong>交割款不足：${E(w.accountName)}尚差 ${num(w.amount)} 元</strong>，${overdue?'原應':'請'}於 <strong>${E(w.date)}（週${weekday}）上午 10:00 前</strong>補齊${overdue?'，請立即核對入金':''}。${historical?`<small>以估值日 ${E(asOf)} 的帳本試算。</small>`:''}</div>`;
 }).join('');
}
