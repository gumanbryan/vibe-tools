import test from 'node:test';
import assert from 'node:assert/strict';
import {createBook} from '../../src/storage/book.js';
import {buildDayTicket} from '../../src/ledger/daytrade-ticket.js';
import {valueAccount} from '../../src/performance/portfolio.js';
import {strategyCampaigns} from '../../src/performance/strategy-campaigns.js';
import {strategySummary} from '../../src/performance/realized.js';
import {dec} from '../../src/domain/money.js';
import {buyStrategy} from '../../src/domain/strategies.js';
import {exportBackup,inspectBackup} from '../../src/storage/backup.js';
const dates=['2026-10-19','2026-10-20','2026-10-21','2026-10-22','2026-10-23'];
const security={code:'00631L',productType:'etf'};
const market={calendar:{businessDates:dates},securities:[security],bars:dates.map(date=>({date,code:'00631L',close:'12'})),events:[]};
const input={accountId:'default',date:dates[0],code:'00631L',strategyEtfDay:true,buys:[{price:'10',qty:'1000',order:'1'},{price:'11',qty:'1000',order:'2'}],sells:[{price:'12',qty:'500',order:'1'},{price:'12',qty:'1500',order:'2'}]};
function snapshot(book,date=dates[0],accountId){const r=valueAccount(book,market,date,accountId);assert.equal(r.ok,true,JSON.stringify(r.errors));return r.value;}

test('ETF strategy follows multi-price paired lots with full fees and ETF tax, without changing account value',()=>{
 const original=createBook('personal',dates[0]);original.accounts[0].openingCash='100000';
 const tagged=buildDayTicket(original,input,security,'etf');
 const ordinary=buildDayTicket(original,{...input,strategyEtfDay:false},security,'etf');
 const a=snapshot(tagged),b=snapshot(ordinary),summary=strategySummary(a,'etf-day'),s=strategyCampaigns(tagged,a,'etf-day');
 assert.equal(tagged.trades.length,4);assert.equal(original.trades.length,0);
 assert.equal(s.completed.length,1);assert.equal(s.completed[0].capital,'21040');
 // Buy fees 20 + 20, sale fees 20 + 25, ETF tax 6 + 18: 3000 - 40 - 45 - 24.
 assert.equal(s.profit,'2891');assert.equal(summary.profit,'2891');
 assert.equal(s.completed[0].return,dec('2891').div('21040').toString());
 assert.equal(s.completed[0].days,1);assert.equal(s.winRate,'1');
 assert.equal(strategySummary(a).records.length,0);assert.equal(strategyCampaigns(tagged,a).cycles.length,0);
 assert.deepEqual(a.tradeDetails.map(t=>[t.grossFee,t.tax,t.realizedProfit]),b.tradeDetails.map(t=>[t.grossFee,t.tax,t.realizedProfit]));
 assert.equal(a.equity,b.equity);
});

test('mixed ETF strategies and ordinary lots remain independent, with partial exits and re-entry',()=>{
 const b=createBook('personal',dates[0]);
 const trade=(id,side,qty,price,sequence,strategyId,date=dates[0],accountId='default')=>({id,side,qty,price,sequence,strategyId,date,accountId,code:'00631L',creditType:'cash',marketType:'regular',productType:'etf',actualGrossFee:'0',ruleSnapshot:b.accounts[0].profile});
 b.trades=[trade('ordinary','buy','100','10',1),trade('disposition','buy','100','10',2,'disposition'),trade('etf','buy','1000','10',3,'etf-day'),trade('sale','sell','700','12',4),trade('finish','sell','500','12',5,undefined,dates[1]),trade('again','buy','1000','11',6,'etf-day',dates[1])];
 const partial=strategyCampaigns(b,snapshot(b),'etf-day');
 assert.equal(partial.open.length,1);assert.equal(partial.open[0].remainingQty,'500');assert.equal(partial.completed.length,0);assert.equal(partial.meanReturn,null);
 const all=snapshot(b,dates[1]),s=strategyCampaigns(b,all,'etf-day');
 assert.equal(s.completed.length,1);assert.equal(s.open.length,1);assert.equal(s.completed[0].boughtQty,'1000');assert.equal(s.open[0].remainingQty,'1000');
 assert.equal(strategyCampaigns(b,all).completed[0].boughtQty,'100');
 assert.equal(strategySummary(all,'etf-day').records.reduce((n,r)=>n+Number(r.qty),0),1000);
});

test('ETF strategy summaries respect account and date selection',()=>{
 const b=createBook('personal',dates[0]);b.accounts.push({...structuredClone(b.accounts[0]),id:'other'});
 let tagged=buildDayTicket(b,input,security,'first');tagged=buildDayTicket(tagged,{...input,accountId:'other',date:dates[1]},security,'second');
 assert.equal(strategyCampaigns(tagged,snapshot(tagged,dates[0]),'etf-day').completed.length,1);
 assert.equal(strategyCampaigns(tagged,snapshot(tagged,dates[1]),'etf-day').completed.length,2);
 assert.equal(strategyCampaigns(tagged,snapshot(tagged,dates[1],'default'),'etf-day').completed.length,1);
});

test('strategy tags survive backup import and reject incompatible or ambiguous choices',async()=>{
 const b=buildDayTicket(createBook('personal',dates[0]),input,security,'backup');
 const backup=await exportBackup(b),restored=await inspectBackup(backup);
 assert.equal(restored.ok,true);assert.equal(restored.value.trades[0].strategyId,'etf-day');
 assert.throws(()=>buyStrategy({strategyEtfDay:true},{productType:'stock'}),/ETF/);
 assert.throws(()=>buyStrategy({strategyEtfDay:true},security,'margin'),/現股/);
 assert.throws(()=>buyStrategy({strategyEtfDay:true,strategyDisposition:true},security),/一個策略/);
});
