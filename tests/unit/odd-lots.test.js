import test from 'node:test';
import assert from 'node:assert/strict';
import {createBook} from '../../src/storage/book.js';
import {previewOddLotRepair} from '../../src/ledger/odd-lots.js';
import {prepareTrades} from '../../src/performance/portfolio.js';
const book=()=>{const b=createBook('personal','2026-11-01');b.accounts[0].profile.discountTenths='4';return b;};
const trade=(b,id,extra={})=>({id,accountId:'default',date:'2026-11-25',code:'7717',side:'sell',creditType:'cash',marketType:'regular',qty:'23',price:'483',productType:'stock',ruleSnapshot:structuredClone(b.accounts[0].profile),...extra});
test('repair changes independent odd lots without overwriting actual fees, financial inputs or the source book',()=>{
 const b=book();b.trades=[trade(b,'small'),trade(b,'actual',{qty:'3',price:'489',actualGrossFee:'2'}),trade(b,'large-value',{qty:'154',price:'475.5'}),trade(b,'regular',{qty:'1000'})];
 const original=structuredClone(b),r=previewOddLotRepair(b);
 assert.deepEqual(b,original);assert.equal(r.changes.length,3);assert.equal(r.feeSaving,'5');assert.equal(r.rebateReduction,'3');assert.equal(r.netSaving,'2');
 assert.equal(r.changes[0].afterFee,'15');assert.equal(r.changes[1].afterFee,'2');assert.equal(r.changes[2].beforeFee,r.changes[2].afterFee);
 for(let i=0;i<3;i++)assert.deepEqual(r.draft.trades[i],{...b.trades[i],marketType:'odd'});
 assert.deepEqual(r.draft.trades[3],b.trades[3]);assert.deepEqual(r.draft.accounts,b.accounts);
 assert.deepEqual(r.draft.allocations,b.allocations);
 assert.deepEqual(prepareTrades(b,'2026-11-25').details.map(t=>t.tax),prepareTrades(r.draft,'2026-11-25').details.map(t=>t.tax));
 assert.equal(previewOddLotRepair(r.draft).changes.length,0);
});
test('regular partial executions, day trades and credit records cannot be classified from quantity alone',()=>{
 const b=book();b.trades=[trade(b,'group',{feeGroupId:'order'}),trade(b,'tax-group',{taxGroupId:'tax'}),trade(b,'day',{dayType:'cash-day',side:'buy'}),trade(b,'margin',{creditType:'margin',side:'buy'}),trade(b,'linked',{side:'buy'})];
 b.allocations=[{id:'matched',openTradeId:'linked',closeTradeId:'other',kind:'cash-close',qty:'23'}];
 const r=previewOddLotRepair(b);assert.equal(r.changes.length,0);assert.equal(r.skipped.length,5);assert.deepEqual(r.draft,b);
});
test('odd-lot minimum 20 is lowered to 1, including snapshots while actual amounts and regular minimum stay intact',()=>{
 const b=book();b.accounts[0].profile.minOdd='20';b.trades=[trade(b,'odd',{marketType:'odd',qty:'3',price:'489'}),trade(b,'actual',{marketType:'odd',actualGrossFee:'19'}),trade(b,'regular',{qty:'1000'})];
 const r=previewOddLotRepair(b);assert.equal(r.draft.accounts[0].profile.minOdd,'1');assert.equal(r.draft.accounts[0].profile.minRegular,'20');
 assert.equal(r.changes[0].afterFee,'2');assert.equal(r.changes[1].afterFee,'19');assert.equal(r.draft.trades[1].ruleSnapshot.minOdd,'1');
 assert.deepEqual(r.draft.trades[2],b.trades[2]);assert.equal(b.accounts[0].profile.minOdd,'20');
});
test('repair uses the selected account and date and leaves other records alone',()=>{
 const b=book();b.accounts.push({...structuredClone(b.accounts[0]),id:'other'});b.trades=[trade(b,'included'),trade(b,'later',{date:'2026-11-26'}),trade(b,'other',{accountId:'other'})];
 const r=previewOddLotRepair(b,{date:'2026-11-25',accountId:'default'});assert.deepEqual(r.changes.map(t=>t.id),['included']);assert.deepEqual(r.draft.trades.slice(1),b.trades.slice(1));
});
