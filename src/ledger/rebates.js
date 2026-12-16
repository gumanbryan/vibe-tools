import { dec } from "../domain/money.js";
import { ok, err } from "../domain/result.js";
import { entry, line } from "./journal.js";
// The tenth of the following month, moved backwards to a trading day.
// Outside the observed calendar, use the published year's holiday schedule;
// do not invent a date when even that year's calendar is unavailable.
export function rebatePaymentDate(month,calendar={}) {
  const [y,m]=month.split('-').map(Number),target=new Date(Date.UTC(y,m,10)).toISOString().slice(0,10);
  const days=[...new Set(calendar.businessDates??[])].sort();
  if(days.length&&target>=days[0]&&target<=days.at(-1))return {date:days.filter(d=>d<=target).at(-1)??null,estimated:false};
  const holidays=new Set(calendar.holidayDates??[]),year=target.slice(0,4);
  if(![...holidays].some(d=>d.startsWith(year+'-')))return {date:null,estimated:false};
  for(let d=new Date(target+'T00:00:00Z'),i=0;i<40;i++,d.setUTCDate(d.getUTCDate()-1)){
    const date=d.toISOString().slice(0,10);
    if(![0,6].includes(d.getUTCDay())&&!holidays.has(date))return {date,estimated:true};
  }
  return {date:null,estimated:false};
}
export function groupRebates(trades,calendar) {
  const map = new Map();
  for (const t of trades) {
    const month = t.date.slice(0, 7),
      id = t.accountId + ":" + month;
    const expected = map.has(id)?null:rebatePaymentDate(month,calendar);
    const b = map.get(id) ?? {
      id,
      accountId: t.accountId,
      month,
      expectedDate:expected.date,
      expectedDateEstimated:expected.estimated,
      amount: "0",
      tradeIds: [],
    };
    b.amount = dec(b.amount)
      .plus(t.rebate ?? 0)
      .toString();
    b.tradeIds.push(t.id);
    map.set(id, b);
  }
  return ok([...map.values()].sort((a, b) => a.month.localeCompare(b.month)));
}
export function confirmRebate(bucket, actualAmount, receivedDate) {
  try {
    if (bucket.received) return err("REBATE_DUPLICATE", "此月份已確認入帳");
    const actual = dec(actualAmount);
    if (actual.lt(0)) throw Error("實收不可為負");
    const diff = actual.minus(bucket.amount),
      lines = [
        line("cash", actual),
        line("rebateReceivable", "0", bucket.amount),
        ...(diff.gte(0)
          ? [line("rebateIncome", "0", diff)]
          : [line("expense", diff.neg())]),
      ];
    return ok({
      id: bucket.id,
      accountId: bucket.accountId,
      receivedDate,
      amount: actual.toString(),
      adjustment: diff.toString(),
      entries: [
        entry(
          bucket.id + ":rebate-payment",
          receivedDate,
          bucket.accountId,
          lines,
        ),
      ],
    });
  } catch (e) {
    return err("REBATE_INVALID", e.message);
  }
}
