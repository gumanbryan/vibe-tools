import test from 'node:test';
import assert from 'node:assert/strict';
import {createBook} from '../../src/storage/book.js';
import {valueAccount} from '../../src/performance/portfolio.js';
import {settlementFunding} from '../../src/ledger/settlement-funding.js';
import {settlementWarning} from '../../src/ui/settlement-warning.js';
import {confirmRebate} from '../../src/ledger/rebates.js';
import {applyOpeningAssets} from '../../src/storage/opening-assets.js';
const dates=['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
const market={calendar:{businessDates:dates},securities:[{code:'A',productType:'stock'}],bars:dates.map(date=>({date,code:'A',close:'100'})),events:[]};
function book(cash='90000'){const b=createBook('personal',dates[0]);b.accounts[0].openingCash=cash;return b;}
function buy(b,id,date,extra={}){return {id,accountId:'default',date,sequence:1,code:'A',side:'buy',creditType:'cash',marketType:'regular',qty:'1000',price:'100',actualGrossFee:'0',ruleSnapshot:structuredClone(b.accounts[0].profile),...extra};}
function snapshot(b,date,accountId){const r=valueAccount(b,market,date,accountId);assert.equal(r.ok,true,JSON.stringify(r.errors));return r.value;}
test('a buy shows its actual T+2 shortage, using trading days across weekends and holidays',()=>{
 for(const [date,due] of [['2026-12-16','2026-12-18'],['2026-12-18','2026-12-22'],['2026-12-24','2026-12-29']]){
  const b=book();b.trades=[buy(b,'purchase',date)];const original=structuredClone(b),w=settlementFunding(b,snapshot(b,date));assert.equal(w.length,1);assert.equal(w[0].date,due);assert.equal(w[0].amount,'10000');assert.deepEqual(b,original);
 }
});
test('net proceeds on the same due date cover payment, but later proceeds cannot hide an earlier shortage',()=>{
 const b=book('0');b.openingPositions=[{id:'existing',accountId:'default',code:'A',creditType:'cash',qty:'1000',price:'100'}];
 b.trades=[buy(b,'buy','2026-12-16'),buy(b,'sell','2026-12-17',{side:'sell',price:'101',sequence:2})];
 let w=settlementFunding(b,snapshot(b,'2026-12-17'));assert.equal(w[0].date,'2026-12-18');assert.equal(w[0].amount,'100000');
 b.trades[1].date='2026-12-16';assert.equal(settlementFunding(b,snapshot(b,'2026-12-16')).length,0);
});
test('each account funds itself and selected-account views stay isolated',()=>{
 const b=book();b.accounts.push({...structuredClone(b.accounts[0]),id:'other',name:'另一帳戶',openingCash:'1000000'});b.trades=[buy(b,'buy','2026-12-16')];
 assert.equal(settlementFunding(b,snapshot(b,'2026-12-16'))[0].amount,'10000');
 assert.deepEqual(settlementFunding(b,snapshot(b,'2026-12-16','other')),[]);
});
test('financing uses the bank payment after principal draw, and pending rebates are not spendable',()=>{
 const b=book('40000');b.accounts[0].profile.discountTenths='4';b.trades=[buy(b,'margin','2026-12-16',{creditType:'margin',actualGrossFee:'100',actualPrincipal:'60000'})];
 const s=snapshot(b,'2026-12-16'),w=settlementFunding(b,s);assert.equal(w[0].amount,'100');assert.equal(s.balances.rebateReceivable,'60');
});
test('same-day and overdue negative cash keep their original deadline until an actual deposit covers them',()=>{
 const b=book();b.trades=[buy(b,'buy','2026-12-16')];
 for(const date of ['2026-12-18','2026-12-21']){const w=settlementFunding(b,snapshot(b,date));assert.equal(w[0].date,'2026-12-18');assert.equal(w[0].amount,'10000');}
 b.cashFlows=[{id:'partial',accountId:'default',date:'2026-12-18',amount:'3000'}];assert.equal(settlementFunding(b,snapshot(b,'2026-12-18'))[0].amount,'7000');
 b.cashFlows.push({id:'remainder',accountId:'default',date:'2026-12-18',amount:'7000'});assert.deepEqual(settlementFunding(b,snapshot(b,'2026-12-18')),[]);
});
test('an earlier receipt can fund a later payment and an exactly funded account has no alert',()=>{
 const b=book('0');b.openingPositions=[{id:'existing',accountId:'default',code:'A',creditType:'cash',qty:'1000',price:'100'}];b.trades=[buy(b,'sell','2026-12-14',{side:'sell',price:'101'}),buy(b,'buy','2026-12-16',{sequence:2})];
 assert.equal(settlementFunding(b,snapshot(b,'2026-12-16')).length,0);
 const exact=book('100000');exact.trades=[buy(exact,'buy','2026-12-16')];assert.deepEqual(settlementFunding(exact,snapshot(exact,'2026-12-16')),[]);
});
test('T+1 opening settlements are included, rounding up only the required top-up',()=>{
 const b=applyOpeningAssets(book('100'),{accountId:'default',cash:'100',t1:'-100.01',t2:'0',rebateAmount:'5000',rebateMonth:'2026-11'},market.calendar);
 const w=settlementFunding(b,snapshot(b,'2026-12-14'));assert.equal(w[0].date,'2026-12-15');assert.equal(w[0].shortfall,'0.01');assert.equal(w[0].amount,'1');
});
test('the alert identifies Taipei 10AM, overdue status and historical views, and escapes account text',()=>{
 const rows=[{accountId:'default',accountName:'<img src=x>',date:'2026-12-18',amount:'10000'}];
 const before=settlementWarning(rows,{asOf:'2026-12-18',today:'2026-12-18',now:new Date('2026-12-18T01:59:59Z')});assert.match(before,/週五/);assert.match(before,/上午 10:00 前/);assert.match(before,/10,000/);assert.match(before,/請於/);assert.ok(!before.includes('<img'));
 const after=settlementWarning(rows,{asOf:'2026-12-18',today:'2026-12-18',now:new Date('2026-12-18T02:00:00Z')});assert.match(after,/請立即核對入金/);
 const old=settlementWarning(rows,{asOf:'2026-12-16',today:'2026-12-21'});assert.match(old,/以估值日 2026-12-16/);assert.ok(!old.includes('請立即'));assert.equal(settlementWarning([]),'');
});

test('expected or future-dated rebate receipts are unavailable until their actual receipt date',()=>{
 const b=book();b.openingBalances=[{id:'rebate',accountId:'default',bucket:'rebateReceivable',amount:'10000'}];b.trades=[buy(b,'buy','2026-12-16')];
 assert.equal(settlementFunding(b,snapshot(b,'2026-12-16'))[0].amount,'10000');
 const paid=confirmRebate({id:'default:2026-11',accountId:'default',amount:'10000'},'10000','2026-12-17');assert.equal(paid.ok,true);b.rebateReceipts.push(paid.value);
 assert.equal(settlementFunding(b,snapshot(b,'2026-12-16'))[0].amount,'10000');
 assert.deepEqual(settlementFunding(b,snapshot(b,'2026-12-17')),[]);
});

test('sub-cent allocation residue neither adds an extra dollar nor creates a phantom shortage',()=>{
 const b=book();b.trades=[buy(b,'buy','2026-12-16',{actualGrossFee:'0.000000000000000001'})];
 assert.equal(settlementFunding(b,snapshot(b,'2026-12-16'))[0].amount,'10000');
 b.accounts[0].openingCash='100000';assert.deepEqual(settlementFunding(b,snapshot(b,'2026-12-16')),[]);
});
