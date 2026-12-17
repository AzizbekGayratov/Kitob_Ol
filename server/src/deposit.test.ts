import { test } from "node:test";
import assert from "node:assert/strict";
import { depositFor } from "./deposit.js";
import { depositFor as webDepositFor } from "../../src/lib/deposit.js";

test("the deposit follows the copy's condition", () => {
  assert.equal(depositFor(100_000, "NEW"), 100_000);
  assert.equal(depositFor(100_000, "GOOD"), 80_000);
  assert.equal(depositFor(100_000, "WORN"), 60_000);
});

test("rounds up to 1,000 so'm and never goes below 5,000", () => {
  assert.equal(depositFor(57_300, "GOOD"), 46_000); // 45 840 -> 46 000
  assert.equal(depositFor(6_000, "WORN"), 5_000);
});

test("the website and the API use the same rule", () => {
  for (const price of [5_000, 23_456, 99_999, 480_000])
    for (const c of ["NEW", "GOOD", "WORN"] as const) assert.equal(webDepositFor(price, c), depositFor(price, c));
});
