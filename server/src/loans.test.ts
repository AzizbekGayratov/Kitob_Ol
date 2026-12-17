import { test } from "node:test";
import assert from "node:assert/strict";
import { availableActions, transition, type LoanSnapshot } from "./loans.js";

const OWNER = "owner";
const BORROWER = "borrower";

const base = (over: Partial<LoanSnapshot> = {}): LoanSnapshot => ({
  status: "REQUESTED",
  mode: "LEND",
  ownerId: OWNER,
  borrowerId: BORROWER,
  depositAmount: 50000,
  depositStatus: "NONE",
  depositToOwner: 0,
  ownerHandedOver: false,
  borrowerReceived: false,
  loanDays: 14,
  dueAt: null,
  ...over,
});

/** Applies a list of [who, action] steps and returns the final loan. */
function run(loan: LoanSnapshot, steps: [string, Parameters<typeof transition>[1], object?][], now = new Date()) {
  for (const [who, action, input] of steps) {
    const change = transition(loan, action, who, input ?? {}, now);
    loan = { ...loan, ...change.loan };
  }
  return loan;
}

test("a lent book goes from request to refund", () => {
  const end = run(base(), [
    [OWNER, "accept"],
    [BORROWER, "pay_deposit"],
    [OWNER, "confirm_handover"],
    [BORROWER, "confirm_handover"],
    [BORROWER, "mark_returned"],
    [OWNER, "confirm_return"],
  ]);
  assert.equal(end.status, "COMPLETED");
  assert.equal(end.depositStatus, "REFUNDED");
});

test("handover needs both people and sets the due date", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  const held = run(base(), [[OWNER, "accept"], [BORROWER, "pay_deposit"]]);
  const half = run(held, [[OWNER, "confirm_handover"]], now);
  assert.equal(half.status, "DEPOSIT_HELD");
  const done = run(half, [[BORROWER, "confirm_handover"]], now);
  assert.equal(done.status, "ON_LOAN");
  assert.equal(done.dueAt?.toISOString(), "2026-01-15T00:00:00.000Z");
});

test("no handover before the deposit is paid", () => {
  const accepted = run(base(), [[OWNER, "accept"]]);
  assert.throws(() => transition(accepted, "confirm_handover", OWNER), /deposit must be paid/);
});

test("only the owner can accept, only the borrower can pay", () => {
  assert.throws(() => transition(base(), "accept", BORROWER), /Only the owner/);
  const accepted = run(base(), [[OWNER, "accept"]]);
  assert.throws(() => transition(accepted, "pay_deposit", OWNER), /Only the borrower/);
  assert.throws(() => transition(base(), "accept", "stranger"), /owner or the borrower/);
});

test("a giveaway completes at handover with no deposit", () => {
  const loan = base({ mode: "GIVEAWAY", depositAmount: 0 });
  const accepted = run(loan, [[OWNER, "accept"]]);
  assert.equal(accepted.depositStatus, "NONE");
  const change = transition(
    run(accepted, [[OWNER, "confirm_handover"]]),
    "confirm_handover",
    BORROWER
  );
  assert.equal(change.loan.status, "COMPLETED");
  assert.equal(change.bookStatus, "GIVEN");
});

test("cancelling after paying refunds the deposit", () => {
  const held = run(base(), [[OWNER, "accept"], [BORROWER, "pay_deposit"]]);
  const change = transition(held, "cancel", BORROWER);
  assert.equal(change.loan.depositStatus, "REFUNDED");
  assert.equal(change.bookStatus, "AVAILABLE");
});

test("a damage claim the borrower accepts splits the deposit", () => {
  const onLoan = run(base(), [
    [OWNER, "accept"],
    [BORROWER, "pay_deposit"],
    [OWNER, "confirm_handover"],
    [BORROWER, "confirm_handover"],
    [BORROWER, "mark_returned"],
    [OWNER, "report_problem", { claimAmount: 20000, note: "Cover torn" }],
  ]);
  assert.equal(onLoan.status, "DISPUTED");
  assert.equal(onLoan.depositToOwner, 20000);
  const end = run(onLoan, [[BORROWER, "accept_claim"]]);
  assert.equal(end.status, "COMPLETED");
  assert.equal(end.depositStatus, "SPLIT");
});

test("a claim needs a reason and can't exceed the deposit", () => {
  const onLoan = run(base(), [
    [OWNER, "accept"],
    [BORROWER, "pay_deposit"],
    [OWNER, "confirm_handover"],
    [BORROWER, "confirm_handover"],
  ]);
  assert.throws(() => transition(onLoan, "report_problem", OWNER, { claimAmount: 99999, note: "x" }), /between 1/);
  assert.throws(() => transition(onLoan, "report_problem", OWNER, { claimAmount: 100 }), /describe/);
});

test("the owner can keep the deposit only after the due date", () => {
  const start = new Date("2026-01-01T00:00:00Z");
  const onLoan = run(
    base(),
    [
      [OWNER, "accept"],
      [BORROWER, "pay_deposit"],
      [OWNER, "confirm_handover"],
      [BORROWER, "confirm_handover"],
    ],
    start
  );
  assert.throws(() => transition(onLoan, "claim_deposit", OWNER, {}, new Date("2026-01-10")), /after the due date/);
  const change = transition(onLoan, "claim_deposit", OWNER, {}, new Date("2026-01-20"));
  assert.equal(change.loan.status, "FORFEITED");
  assert.equal(change.loan.depositStatus, "PAID_TO_OWNER");
});

test("availableActions lists what each person can do", () => {
  assert.deepEqual(availableActions(base(), OWNER), ["accept", "decline"]);
  assert.deepEqual(availableActions(base(), BORROWER), ["cancel"]);
});

test("the owner can report damage while the book is out", () => {
  const onLoan = run(base(), [
    [OWNER, "accept"],
    [BORROWER, "pay_deposit"],
    [OWNER, "confirm_handover"],
    [BORROWER, "confirm_handover"],
  ]);
  assert.deepEqual(availableActions(onLoan, OWNER), ["confirm_return", "report_problem"]);
  assert.deepEqual(availableActions(onLoan, BORROWER), ["mark_returned"]);
});
