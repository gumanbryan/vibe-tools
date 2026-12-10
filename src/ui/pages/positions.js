import {strategyName} from '../../domain/strategies.js';
import {
  E,
  num,
  pct,
  signed,
  color,
  badge,
  button,
  table,
  card,
  note,
} from "../helpers.js";
import {groupPositions} from '../group-positions.js';
const credit = { cash: "現股", margin: "融資", short: "融券" };
export function positions(v) {
  const rows = groupPositions(v.latest?.positions ?? []);
  return `<div class="section-actions"><p class="muted">依成交日更新部位，交割款另行追蹤。</p><div>${button("opening-assets", "設定起始資產")}${button("opening-position", "新增起始部位")}${button("day-ticket", "當沖快速輸入", "secondary")}${button("trade", "新增交易", "primary")}</div></div>${card(
    "目前持倉",
    table(
      [
        "股票／帳戶",
        "類型",
        "持有股數",
        "加權平均成本價",
        "估值價格",
        "市值",
        "扣費後未實現損益",
        "操作",
      ],
      rows.map((p) => [
        `<strong>${E(p.code)} ${E(v.securityName(p.code))}</strong><small class="block">${E(v.book.accounts.find(a=>a.id===p.accountId)?.name??p.accountId)} · ${p.members.length} 個批次</small>`,
        badge(credit[p.creditType] ?? p.creditType),
        num(p.qty),
        num(p.price, 2),
        `${num(p.marketPrice, 2)}<small class="block">${E(p.priceDate)}${p.manualPrice?' · 手動暫估':''}</small>`,
        num(p.marketValue),
        `<button type="button" class="value-link ${color(p.unrealized)}" data-action="position-detail" data-id="${E(p.id)}">${signed(p.unrealized)} ↗</button>`,
        p.members.length>1 ? button("position-detail","查看批次","ghost",`data-id="${E(p.id)}"`) : p.opening ? button("edit-opening","編輯起始持股","ghost",`data-id="${E(p.id)}"`)+button("delete-opening", "刪除起始持股", "ghost", `data-id="${E(p.id)}"`) : "請至交易紀錄操作",
      ]),
    ),
    badge(rows.length + " 組持倉"),
  )}
 ${note("同帳戶、同股票及同買進方式合併顯示；成本價按剩餘持股股數加權平均，不含手續費。原始批次與賣出配對保留，損益及費用沿用各批次計算後加總。")}
 ${card(
   "交易紀錄",
   table(
     [
       "日期",
       "商品",
       "交易類型",
       "股數",
       "成交價",
       "已實現淨損益",
       "自備資金報酬率",
       "對應自備資金",
       "原始手續費",
       "待退折讓",
       "交易稅",
       "融資本金／還款",
       "交割融資利息",
       "操作",
     ],
     v.book.trades
       .filter((t) => v.account === "all" || t.accountId === v.account)
       .slice()
       .reverse()
       .map((t) => {
         const d = v.latest?.tradeDetails?.find((x) => x.id === t.id);
         return [
           E(t.date),
           `<strong>${E(t.code)}</strong> ${E(v.securityName(t.code))}${[...new Set([t.strategyId,...(d?.realizedParts??[]).map(p=>p.strategyId)].filter(Boolean))].map(id=>`<small class="block">${E(strategyName(id))}</small>`).join('')}`,
           E(
             (t.dayType==='cash-day'?`現股當沖${t.side==='buy'?'買進':'賣出'}`:t.dayType) ||
               `${credit[t.creditType]}${t.side === "buy" ? "買進" : "賣出"}`,
           ),
           num(t.qty),
           `${num(t.price, 2)}<small class="block">${t.marketType==='odd'?'零股市場':'整股市場'}</small>`,
           d?.realizedProfit!=null?`<button class="value-link ${color(d.realizedProfit)}" data-action="realized-detail" data-id="${E(t.id)}">${signed(d.realizedProfit,2)} ↗</button>${(d.realizedParts??[]).some(p=>p.entryFeeEstimated||p.interestEstimated)?'<small class="block">含預估費用</small>':''}`:'—',
           d?.realizedProfit!=null?pct(d.realizedReturn):'—',
           d?.realizedProfit!=null?num(d.investedCapital,2):'—',
           num(d?.grossFee, 2),
           num(d?.rebate, 2),
           num(d?.tax),
           t.creditType === "margin" ? num(t.side === "buy" ? d?.financedPrincipal : d?.principalRepaid) : "—",
           t.creditType === "margin" && t.side === "sell" ? num(d?.creditInterest)+`<small class="block">${d?.creditInterestEstimated?"預估，可依帳單校正":"依券商實填"}</small>`+button("interest-review","計息明細","ghost",`data-id="${E(t.id)}"`) : "—",
           button("edit-trade", "修訂", "ghost", `data-id="${E(t.id)}"`) + button("delete-trade", "刪除", "ghost", `data-id="${E(t.id)}"`),
         ];
       }),
   ),
   `<div>${button("odd-lot-review", "檢查零股手續費", "secondary")}${button("day-repair", "檢查當沖配對", "secondary")}${button("interest-policy", "本次颱風計息規則", "secondary")}${button("interest-review", "核對融資利息", "secondary")}${button("trade", "新增交易", "secondary")}</div>`,
 )}${note("當沖必須指定類型並連結兩側成交。批次指定可在交易表單中設定，紀錄修訂會先顯示重算差異。")}`;
}
