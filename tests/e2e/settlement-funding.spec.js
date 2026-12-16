import {test,expect} from '@playwright/test';
async function setup(page,cash='90000'){
 await page.goto('/');await page.getByRole('button',{name:'建立自己的帳本',exact:true}).click();await page.locator('[name=openingDate]').fill('2026-12-14');await page.locator('[name=cash]').fill(cash);await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();await page.locator('#asof-date').fill('2026-12-16');
}
test('trade preview and the saved pages show the exact funding deadline and recorded deposit clears it',async({page})=>{
 await setup(page);await page.getByRole('button',{name:'＋ 新增交易',exact:true}).click();await page.locator('[name=date]').fill('2026-12-16');await page.locator('[name=code]').fill('2313');await page.locator('[name=price]').fill('100');
 await page.getByText('進階費用設定',{exact:true}).click();await page.locator('[name=actualGrossFee]').fill('0');await page.getByRole('button',{name:'確認儲存',exact:true}).click();
 await expect(page.locator('#modal [data-settlement-warning]')).toContainText('尚差 10,000 元');await expect(page.locator('#modal [data-settlement-warning]')).toContainText('2026-12-18（週五）上午 10:00 前');
 await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();await expect(page.locator('main [data-settlement-warning]')).toContainText('10,000');
 await page.getByRole('link',{name:'持股與交易',exact:true}).click();await expect(page.locator('main [data-settlement-warning]')).toBeVisible();
 await page.getByRole('link',{name:'帳務與費用',exact:true}).click();await expect(page.locator('main [data-settlement-warning]')).toBeVisible();await page.getByRole('button',{name:'新增入出金',exact:true}).click();await page.locator('[name=date]').fill('2026-12-16');await page.locator('[name=amount]').fill('10000');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 await expect(page.locator('main [data-settlement-warning]')).toHaveCount(0);await page.reload();await expect(page.locator('main [data-settlement-warning]')).toHaveCount(0);
});
test('account and valuation date filters keep the funding warning scoped to its own ledger',async({page})=>{
 await setup(page);await page.evaluate(async()=>{
  const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();b.accounts.push({...structuredClone(b.accounts[0]),id:'other',name:'另一帳戶',openingCash:'1000000'});b.trades=[{id:'purchase',date:'2026-12-16',accountId:'default',code:'2313',side:'buy',creditType:'cash',marketType:'regular',qty:'1000',price:'100',sequence:1,actualGrossFee:'0',ruleSnapshot:b.accounts[0].profile}];await s.save(b,b.revision);s.close();
 });await page.reload();await page.locator('#asof-date').fill('2026-12-16');await expect(page.locator('[data-settlement-warning]')).toContainText('10,000');
 await page.locator('#account-select').selectOption('other');await expect(page.locator('[data-settlement-warning]')).toHaveCount(0);await page.locator('#account-select').selectOption('all');await expect(page.locator('[data-settlement-warning]')).toContainText('10,000');
 await page.locator('#asof-date').fill('2026-12-14');await expect(page.locator('[data-settlement-warning]')).toHaveCount(0);await page.locator('#asof-date').fill('2026-12-16');await expect(page.locator('[data-settlement-warning]')).toBeVisible();
});
test('quick day trades warn about the net loss and actual fees due at T+2',async({page})=>{
 await setup(page,'0');await page.getByRole('link',{name:'持股與交易',exact:true}).click();await page.getByRole('button',{name:'當沖快速輸入',exact:true}).click();await page.locator('[name=date]').fill('2026-12-16');await page.locator('[name=code]').fill('2313');await page.locator('[name=buy-price-0]').fill('100');await page.locator('[name=sell-price-0]').fill('99');await page.getByRole('button',{name:'預覽當沖試算',exact:true}).click();
 await expect(page.locator('#modal [data-settlement-warning]')).toContainText('1,431 元');await expect(page.locator('#modal [data-settlement-warning]')).toContainText('2026-12-18（週五）上午 10:00 前');
 await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();await expect(page.locator('main [data-settlement-warning]')).toContainText('1,431 元');
});

test('rebates show next-month tenth but cannot fund settlement until actual receipt is confirmed',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'建立自己的帳本',exact:true}).click();await page.locator('[name=openingDate]').fill('2026-11-02');await page.locator('[name=cash]').fill('200100');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 await page.evaluate(async()=>{
  const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();b.accounts[0].profile.discountTenths='0';
  b.trades=[{id:'november',date:'2026-11-05',actualGrossFee:'100'},{id:'december',date:'2026-12-16',actualGrossFee:'50'}].map((t,i)=>({...t,accountId:'default',code:'2313',side:'buy',creditType:'cash',marketType:'regular',qty:'1000',price:'100',sequence:i+1,ruleSnapshot:b.accounts[0].profile}));await s.save(b,b.revision);s.close();
 });await page.reload();await page.locator('#asof-date').fill('2026-12-16');await page.getByRole('link',{name:'帳務與費用',exact:true}).click();await expect(page.locator('main [data-settlement-warning]')).toContainText('尚差 50 元');
 const november=page.getByRole('row').filter({has:page.getByRole('cell',{name:'2026-11',exact:true})});await expect(november).toContainText('2026-12-10');
 const december=page.getByRole('row').filter({has:page.getByRole('cell',{name:'2026-12',exact:true})});await expect(december).toContainText('2027-01-08');
 await november.getByRole('button',{name:'確認入帳',exact:true}).click();await page.locator('[name=date]').fill('2026-12-16');await page.locator('[name=amount]').fill('100');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();await expect(page.locator('main [data-settlement-warning]')).toHaveCount(0);await page.reload();await page.locator('#asof-date').fill('2026-12-16');await expect(page.locator('main [data-settlement-warning]')).toHaveCount(0);
});
