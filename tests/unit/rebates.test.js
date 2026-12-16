import test from "node:test";
import assert from "node:assert/strict";
import { groupRebates, confirmRebate, rebatePaymentDate } from "../../src/ledger/rebates.js";
test("monthly rebate remains receivable until confirmed then records difference only", () => {
  const buckets = groupRebates([
    { id: "t", accountId: "a", date: "2026-09-02", rebate: "14.4" },
  ],{businessDates:["2026-10-08","2026-10-12"]}).value;
  assert.equal(buckets[0].expectedDate, "2026-10-08");
  assert.equal(buckets[0].amount, "14.4");
  const r = confirmRebate(buckets[0], "14", "2026-10-16").value;
  assert.equal(r.adjustment, "-0.4");
  assert.equal(
    confirmRebate({ ...buckets[0], received: true }, "14", "2026-10-16").ok,
    false,
  );
});

test('rebate dates use the tenth, skip weekends and multiple exchange holidays backwards, and handle January',()=>{
 const cal={businessDates:['2026-10-08','2026-10-12','2026-11-09','2026-11-10','2026-11-11','2026-12-10','2026-12-11'],holidayDates:['2026-10-09','2027-01-01']};
 assert.equal(rebatePaymentDate('2026-09',cal).date,'2026-10-08');
 assert.equal(rebatePaymentDate('2026-10',cal).date,'2026-11-10');
 assert.equal(rebatePaymentDate('2026-11',cal).date,'2026-12-10');
 assert.deepEqual(rebatePaymentDate('2026-12',cal),{date:'2027-01-08',estimated:true});
 assert.deepEqual(rebatePaymentDate('2026-12',{...cal,holidayDates:[...cal.holidayDates,'2027-01-08']}),{date:'2027-01-07',estimated:true});
 assert.deepEqual(rebatePaymentDate('2027-12',cal),{date:null,estimated:false});
});
