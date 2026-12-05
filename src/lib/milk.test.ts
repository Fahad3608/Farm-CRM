import assert from "node:assert/strict";
import { test } from "node:test";
import { daysInMonth, isMilk, perDayForMonth, usualDailyMilk } from "./milk";

test("milk products are recognised whatever they're called", () => {
  assert.ok(isMilk("Milk"));
  assert.ok(isMilk("Buffalo milk"));
  assert.ok(!isMilk("Manure"));
  assert.ok(!isMilk("Ghee"));
});

test("usual daily milk adds up active milk prices only", () => {
  assert.deepEqual(
    usualDailyMilk([
      { product: "Milk", unit: "litre", dailyQty: 5 },
      { product: "Buffalo Milk", unit: "litre", dailyQty: "2.5" },
      { product: "Ghee", unit: "kg", dailyQty: 1 },
      { product: "Cow Milk", unit: "litre", dailyQty: 9, active: false },
    ]),
    { qty: 7.5, unit: "litre" },
  );
  assert.equal(usualDailyMilk([{ product: "Milk", unit: "litre", dailyQty: null }]), null);
  assert.equal(usualDailyMilk([]), null);
});

test("a month's bill spreads over that month's days", () => {
  assert.equal(daysInMonth(new Date(2026, 1, 1)), 28);
  assert.equal(daysInMonth(new Date(2028, 1, 1)), 29);
  assert.equal(perDayForMonth(150, new Date(2026, 10, 1)), 5);
  assert.equal(perDayForMonth(155, new Date(2026, 11, 1)), 5);
});
