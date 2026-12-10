import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
async function setup(page){
 await page.goto('/');await page.getByRole('button',{name:'建立自己的帳本',exact:true}).click();await page.locator('[name=openingDate]').fill('2026-10-01');await page.locator('[name=cash]').fill('1000000');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
}
async function read(page){return page.evaluate(async()=>{const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();s.close();return b;});}
test('odd-lot fee repair previews, backs up and persists changes once, preserving actual charges',async({page})=>{
 await setup(page);await page.evaluate(async()=>{
  const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();b.accounts[0].profile.discountTenths='4';
  b.trades=[{id:'buy',date:'2026-10-19',side:'buy',qty:'100',price:'600'},{id:'sale',date:'2026-10-21',side:'sell',qty:'17',price:'600'},{id:'actual',date:'2026-10-21',side:'sell',qty:'5',price:'300',actualGrossFee:'2'}].map((t,i)=>({...t,sequence:i+1,code:'2313',accountId:'default',creditType:'cash',marketType:'regular',productType:'stock',ruleSnapshot:b.accounts[0].profile}));
  await s.save(b,b.revision);s.close();
 });await page.reload();await page.getByRole('link',{name:'持股與交易',exact:true}).click();const before=await read(page);
 await page.getByRole('button',{name:'檢查零股手續費',exact:true}).click();await expect(page.locator('#modal')).toContainText('原始手續費減少 6.00 元');await expect(page.locator('#modal')).toContainText('實收保留');expect((await read(page)).trades).toEqual(before.trades);
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'備份並套用零股修正',exact:true}).click();const backup=await downloadPromise;
 await expect(page.locator('#modal')).not.toBeVisible();const saved=JSON.parse(await readFile(await backup.path(),'utf8'));expect(saved.book.trades).toEqual(before.trades);
 let after=await read(page);expect(after.trades.every(t=>t.marketType==='odd')).toBe(true);expect(after.trades.find(t=>t.id==='actual').actualGrossFee).toBe('2');expect(after.audit.at(-1).kind).toBe('修正零股市場與手續費');
 const saleRow=page.getByRole('row').filter({has:page.locator('[data-action=edit-trade][data-id=sale]')});await expect(saleRow).toContainText('零股市場');await expect(saleRow.getByRole('cell',{name:'14.00',exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole('row').filter({has:page.locator('[data-action=edit-trade][data-id=sale]')})).toContainText('零股市場');
 await page.getByRole('button',{name:'檢查零股手續費',exact:true}).click();await expect(page.locator('#modal')).toContainText('沒有需修正');after=await read(page);expect(after.audit.filter(a=>a.kind==='修正零股市場與手續費')).toHaveLength(1);
});
test('standalone small cash trades explain the market minimum without changing the selected market',async({page})=>{
 await setup(page);await page.getByRole('button',{name:'＋ 新增交易',exact:true}).click();await page.locator('[name=code]').fill('2313');await page.locator('[name=qty]').fill('17');await page.locator('[name=price]').fill('600');
 await expect(page.locator('[data-odd-lot-help]')).toContainText('整股最低費');await expect(page.locator('[name=marketType]')).toHaveValue('regular');
 await page.locator('[name=marketType]').selectOption('odd');await expect(page.locator('[data-odd-lot-help]')).toBeEmpty();
 await page.getByRole('button',{name:'確認儲存',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();expect((await read(page)).trades[0].marketType).toBe('odd');
});
