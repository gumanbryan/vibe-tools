import {test,expect} from '@playwright/test';
async function setup(page){await page.goto('/');await page.getByRole('button',{name:'建立自己的帳本',exact:true}).click();await page.locator('[name=openingDate]').fill('2026-10-19');await page.locator('[name=cash]').fill('1000000');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();}
async function read(page){return page.evaluate(async()=>{const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();s.close();return b;});}
test('buy strategy checkbox persists and sale inherits it with own-capital profit and return',async({page})=>{
 await setup(page);await expect(page.getByRole('link',{name:'事件中心',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'＋ 新增交易',exact:true}).click();await page.locator('[name=date]').fill('2026-10-19');await page.locator('[name=code]').fill('2313');await page.locator('[name=price]').fill('100');await page.locator('[name=strategyDisposition]').check();await page.getByRole('button',{name:'確認儲存',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();expect((await read(page)).trades[0].strategyId).toBe('disposition');
 await page.getByRole('button',{name:'＋ 新增交易',exact:true}).click();await page.locator('[name=tradePreset]').selectOption('cash-sell');await expect(page.locator('[name=strategyDisposition]')).toBeHidden();await page.locator('[name=date]').fill('2026-10-21');await page.locator('[name=code]').fill('2313');await page.locator('[name=price]').fill('110');await page.getByRole('button',{name:'確認儲存',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();
 await page.getByRole('link',{name:'持股與交易',exact:true}).click();await expect(page.getByRole('columnheader',{name:'已實現淨損益',exact:true})).toBeVisible();await expect(page.getByRole('columnheader',{name:'自備資金報酬率',exact:true})).toBeVisible();await page.locator('[data-action=realized-detail]').click();await expect(page.locator('#modal')).toContainText('9,372.00');await expect(page.locator('#modal')).toContainText('處置股策略');await page.getByRole('button',{name:'關閉',exact:true}).last().click();
 await page.getByRole('link',{name:'處置股策略',exact:true}).click();await expect(page.getByRole('heading',{name:'已完成策略單',exact:true})).toBeVisible();await expect(page.locator('main')).toContainText('9,372.00');await page.reload();await expect(page.locator('main')).toContainText('9,372.00');
});
test('existing records can be tagged and untagged through a preview without duplicating transactions',async({page})=>{
 await setup(page);await page.evaluate(async()=>{const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();b.trades=[{id:'legacy',date:'2026-10-19',accountId:'default',code:'2313',side:'buy',creditType:'cash',marketType:'regular',qty:'1000',price:'100',sequence:1,ruleSnapshot:b.accounts[0].profile}];await s.save(b,b.revision);s.close();});await page.reload();await page.getByRole('link',{name:'處置股策略',exact:true}).click();
 await page.getByRole('button',{name:'管理策略標記',exact:true}).click();await page.locator('[name="tag:trades:legacy"]').check();await page.getByRole('button',{name:'預覽標記變更',exact:true}).click();expect((await read(page)).trades[0].strategyId).toBeUndefined();await page.getByRole('button',{name:'備份並套用',exact:true}).click();expect((await read(page)).trades).toHaveLength(1);expect((await read(page)).trades[0].strategyId).toBe('disposition');
 await expect(page.locator('main')).toContainText('2313');await page.getByRole('button',{name:'管理策略標記',exact:true}).click();await page.locator('[name="tag:trades:legacy"]').uncheck();await page.getByRole('button',{name:'預覽標記變更',exact:true}).click();await page.getByRole('button',{name:'備份並套用',exact:true}).click();expect((await read(page)).trades[0].strategyId).toBeUndefined();
});
test('quick day trade preserves the strategy tag on buys and inherits it on paired sales',async({page})=>{
 await setup(page);await page.getByRole('link',{name:'持股與交易',exact:true}).click();await page.getByRole('button',{name:'當沖快速輸入',exact:true}).click();await page.locator('[name=date]').fill('2026-10-21');await page.locator('[name=code]').fill('2313');await page.locator('[name=strategyDisposition]').check();await page.locator('[name=buy-price-0]').fill('100');await page.locator('[name=sell-price-0]').fill('101');await page.getByRole('button',{name:'預覽當沖試算',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();const b=await read(page);expect(b.trades.find(t=>t.side==='buy').strategyId).toBe('disposition');expect(b.trades).toHaveLength(2);await page.getByRole('link',{name:'處置股策略',exact:true}).click();await expect(page.locator('main')).toContainText('564.00');
});

test('ETF quick ticket has its own record page, paired sale tags, reload and exact campaign details',async({page})=>{
 await setup(page);await page.getByRole('link',{name:'持股與交易',exact:true}).click();
 await page.getByRole('button',{name:'當沖快速輸入',exact:true}).click();
 await page.locator('[name=date]').fill('2026-10-21');await page.locator('[name=code]').fill('00631L');
 await page.locator('[name=strategyDisposition]').check();await page.locator('[name=strategyEtfDay]').check();await expect(page.locator('[name=strategyDisposition]')).not.toBeChecked();
 await page.locator('[name=buy-price-0]').fill('100');await page.locator('[name=sell-price-0]').fill('101');
 await page.getByRole('button',{name:'預覽當沖試算',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 const b=await read(page);expect(b.trades.find(t=>t.side==='buy').strategyId).toBe('etf-day');expect(b.trades).toHaveLength(2);
 await expect(page.locator('main')).toContainText('ETF 當沖策略');
 await page.getByRole('link',{name:'ETF 當沖策略',exact:true}).click();await expect(page.getByRole('heading',{name:'ETF 當沖策略績效',exact:true})).toBeVisible();
 await expect(page.locator('main')).toContainText('614.00');await page.locator('[data-action=campaign-detail]').click();await expect(page.locator('#modal')).toContainText('ETF 當沖策略');await expect(page.locator('#modal')).toContainText('614.00');
 await page.getByRole('button',{name:'關閉',exact:true}).last().click();await page.reload();await expect(page.locator('main')).toContainText('614.00');
 await page.getByRole('link',{name:'處置股策略',exact:true}).click();await expect(page.locator('[data-action=campaign-detail]')).toHaveCount(0);
 await page.getByRole('link',{name:'持股與交易',exact:true}).click();await page.locator('[data-action=realized-detail]').click();await expect(page.locator('#modal')).toContainText('ETF 當沖策略');
});

test('regular ETF buy can be marked, revised and moved into the quick ticket without losing the selection',async({page})=>{
 await setup(page);await page.getByRole('button',{name:'＋ 新增交易',exact:true}).click();
 await page.locator('[name=date]').fill('2026-10-21');await page.locator('[name=code]').fill('00631L');await page.locator('[name=price]').fill('100');
 await page.locator('[name=strategyEtfDay]').check();await page.getByRole('button',{name:'確認儲存',exact:true}).click();await page.getByRole('button',{name:'確認套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 expect((await read(page)).trades[0].strategyId).toBe('etf-day');
 await page.getByRole('link',{name:'持股與交易',exact:true}).click();await page.locator('[data-action=edit-trade]').click();
 await expect(page.locator('[name=strategyEtfDay]')).toBeChecked();await page.locator('[name=tradePreset]').selectOption('cash-day');
 await page.getByRole('button',{name:'多價位快速當沖',exact:true}).click();await expect(page.locator('[name=strategyEtfDay]')).toBeChecked();
});

test('ETF retroactive tagging preserves the other strategy, allows reclassification and leaves financial fields untouched',async({page})=>{
 await setup(page);await page.evaluate(async()=>{
  const {openBookStore}=await import('/src/storage/database.js');const s=await openBookStore('personal'),b=await s.load();
  b.trades=[['ordinary',undefined,'00631L'],['existing','etf-day','00631L'],['other','disposition','00631L'],['stock','disposition','2313']].map(([id,strategyId,code],i)=>({id,strategyId,code,date:'2026-10-19',accountId:'default',side:'buy',creditType:'cash',marketType:'regular',qty:'1000',price:'100',sequence:i+1,ruleSnapshot:b.accounts[0].profile}));
  await s.save(b,b.revision);s.close();
 });await page.reload();const before=await read(page);
 await page.getByRole('link',{name:'ETF 當沖策略',exact:true}).click();await page.getByRole('button',{name:'管理策略標記',exact:true}).click();
 await expect(page.locator('[name="tag:trades:stock"]')).toHaveCount(0);await page.locator('[name="tag:trades:ordinary"]').check();
 await page.getByRole('button',{name:'預覽標記變更',exact:true}).click();expect((await read(page)).trades[0].strategyId).toBeUndefined();await page.getByRole('button',{name:'備份並套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 let after=await read(page);expect(after.trades[0].strategyId).toBe('etf-day');expect(after.trades[2].strategyId).toBe('disposition');
 const untag=b=>b.trades.map(({strategyId,...t})=>t);expect(untag(after)).toEqual(untag(before));
 await page.getByRole('button',{name:'管理策略標記',exact:true}).click();await page.locator('[name="tag:trades:ordinary"]').uncheck();await page.locator('[name="tag:trades:other"]').check();
 await page.getByRole('button',{name:'預覽標記變更',exact:true}).click();await page.getByRole('button',{name:'備份並套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 after=await read(page);expect(after.trades[0].strategyId).toBeUndefined();expect(after.trades[2].strategyId).toBe('etf-day');
 await page.getByRole('link',{name:'處置股策略',exact:true}).click();await page.getByRole('button',{name:'管理策略標記',exact:true}).click();await page.locator('[name="tag:trades:stock"]').uncheck();await page.getByRole('button',{name:'預覽標記變更',exact:true}).click();await page.getByRole('button',{name:'備份並套用',exact:true}).click();await expect(page.locator('#modal')).not.toBeVisible();
 after=await read(page);expect(after.trades[1].strategyId).toBe('etf-day');expect(after.trades[2].strategyId).toBe('etf-day');
});
