/**
 * The loan state machine.
 *
 * A loan is one person's request to borrow (or receive) one book. Its status
 * moves one step at a time, and only the right person can take each step.
 * The refundable deposit follows the loan:
 *
 *   REQUESTED ──owner accepts──▶ ACCEPTED ──borrower pays deposit──▶ DEPOSIT_HELD
 *       │                                                                │
 *       └─owner declines──▶ DECLINED          both confirm the handover ─┘
 *                                                                        ▼
 *   COMPLETED ◀──owner confirms return── RETURN_PENDING ◀──borrower──  ON_LOAN
 *   (deposit refunded)                         │                          │
 *                                owner reports damage            not back by the due date
 *                                              ▼                          ▼
 *                                          DISPUTED                   FORFEITED
 *                                                                 (deposit paid to owner)
 *
 * GIVEAWAY books have no deposit: once both confirm the handover, the loan is
 * COMPLETED and the book belongs to the new reader.
 *
 * This file has no database code, so the rules can be tested on their own.
 */

export const LOAN_STATUSES = [
  "REQUESTED",
  "ACCEPTED",
  "DEPOSIT_HELD",
  "ON_LOAN",
  "RETURN_PENDING",
  "COMPLETED",
  "DECLINED",
  "CANCELLED",
  "DISPUTED",
  "FORFEITED",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const ACTIVE_STATUSES: LoanStatus[] = [
  "REQUESTED",
  "ACCEPTED",
  "DEPOSIT_HELD",
  "ON_LOAN",
  "RETURN_PENDING",
  "DISPUTED",
];

export type LoanAction =
  | "accept"
  | "decline"
  | "cancel"
  | "pay_deposit"
  | "confirm_handover"
  | "mark_returned"
  | "confirm_return"
  | "report_problem"
  | "accept_claim"
  | "withdraw_claim"
  | "claim_deposit";

export type LoanSnapshot = {
  status: LoanStatus;
  mode: "LEND" | "GIVEAWAY";
  ownerId: string;
  borrowerId: string;
  depositAmount: number;
  depositStatus: string;
  depositToOwner: number;
  ownerHandedOver: boolean;
  borrowerReceived: boolean;
  loanDays: number;
  dueAt: Date | null;
};

export type ActionInput = { note?: string; claimAmount?: number };

export type LoanChange = {
  loan: Partial<LoanSnapshot>;
  /** New status for the book, if it changes. */
  bookStatus?: "AVAILABLE" | "RESERVED" | "ON_LOAN" | "GIVEN" | "HIDDEN";
  /** Name of the event written to the loan's history. */
  event: string;
  note?: string;
};

export class LoanRuleError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const fail = (code: string, message: string): never => {
  throw new LoanRuleError(code, message);
};

type Role = "owner" | "borrower";

/** Who may take each action, and from which statuses. */
const RULES: Record<LoanAction, { by: Role[]; from: LoanStatus[] }> = {
  accept: { by: ["owner"], from: ["REQUESTED"] },
  decline: { by: ["owner"], from: ["REQUESTED"] },
  cancel: { by: ["borrower", "owner"], from: ["REQUESTED", "ACCEPTED", "DEPOSIT_HELD"] },
  pay_deposit: { by: ["borrower"], from: ["ACCEPTED"] },
  confirm_handover: { by: ["owner", "borrower"], from: ["ACCEPTED", "DEPOSIT_HELD"] },
  mark_returned: { by: ["borrower"], from: ["ON_LOAN"] },
  confirm_return: { by: ["owner"], from: ["ON_LOAN", "RETURN_PENDING"] },
  report_problem: { by: ["owner"], from: ["ON_LOAN", "RETURN_PENDING"] },
  accept_claim: { by: ["borrower"], from: ["DISPUTED"] },
  withdraw_claim: { by: ["owner"], from: ["DISPUTED"] },
  claim_deposit: { by: ["owner"], from: ["ON_LOAN"] },
};

export function roleOf(loan: LoanSnapshot, userId: string): Role | null {
  if (loan.ownerId === userId) return "owner";
  if (loan.borrowerId === userId) return "borrower";
  return null;
}

/** The actions this user can take on this loan right now. */
export function availableActions(loan: LoanSnapshot, userId: string, now = new Date()): LoanAction[] {
  return (Object.keys(RULES) as LoanAction[]).filter((action) => {
    try {
      // a sample note and claim, so actions that need the user's input still show up
      transition(loan, action, userId, { note: "-", claimAmount: 1 }, now);
      return true;
    } catch {
      return false;
    }
  });
}

export function transition(
  loan: LoanSnapshot,
  action: LoanAction,
  userId: string,
  input: ActionInput = {},
  now = new Date()
): LoanChange {
  const role = roleOf(loan, userId);
  if (!role) fail("not_your_loan", "Only the owner or the borrower can do this");
  const rule = RULES[action];
  if (!rule) fail("unknown_action", `Unknown action: ${action}`);
  if (!rule.by.includes(role!)) fail("wrong_person", `Only the ${rule.by.join(" or ")} can do this`);
  if (!rule.from.includes(loan.status))
    fail("wrong_status", `This can't be done while the loan is ${loan.status}`);

  const lend = loan.mode === "LEND" && loan.depositAmount > 0;

  switch (action) {
    case "accept":
      return {
        loan: { status: "ACCEPTED", depositStatus: lend ? "AWAITING" : "NONE" },
        bookStatus: "RESERVED",
        event: "accepted",
      };

    case "decline":
      return { loan: { status: "DECLINED" }, event: "declined", note: input.note };

    case "cancel": {
      if (role === "owner" && loan.status === "REQUESTED") fail("use_decline", "Decline the request instead");
      const refund = loan.depositStatus === "HELD";
      return {
        loan: { status: "CANCELLED", depositStatus: refund ? "REFUNDED" : "NONE" },
        // a pending request never reserved the book
        bookStatus: loan.status === "REQUESTED" ? undefined : "AVAILABLE",
        event: refund ? "cancelled_deposit_refunded" : "cancelled",
        note: input.note,
      };
    }

    case "pay_deposit":
      if (!lend) fail("no_deposit", "This book has no deposit");
      return { loan: { status: "DEPOSIT_HELD", depositStatus: "HELD" }, event: "deposit_paid" };

    case "confirm_handover": {
      if (lend && loan.status !== "DEPOSIT_HELD")
        fail("deposit_first", "The deposit must be paid before the handover");
      const ownerHandedOver = loan.ownerHandedOver || role === "owner";
      const borrowerReceived = loan.borrowerReceived || role === "borrower";
      if (role === "owner" && loan.ownerHandedOver) fail("already_confirmed", "You already confirmed");
      if (role === "borrower" && loan.borrowerReceived) fail("already_confirmed", "You already confirmed");
      const both = ownerHandedOver && borrowerReceived;
      if (!both) {
        return {
          loan: { ownerHandedOver, borrowerReceived },
          event: role === "owner" ? "owner_handed_over" : "borrower_received",
        };
      }
      if (loan.mode === "GIVEAWAY" || !lend) {
        return {
          loan: { ownerHandedOver, borrowerReceived, status: "COMPLETED" },
          bookStatus: "GIVEN",
          event: "given_away",
        };
      }
      const dueAt = new Date(now.getTime() + loan.loanDays * 24 * 60 * 60 * 1000);
      return {
        loan: { ownerHandedOver, borrowerReceived, status: "ON_LOAN", dueAt },
        bookStatus: "ON_LOAN",
        event: "handed_over",
      };
    }

    case "mark_returned":
      return { loan: { status: "RETURN_PENDING" }, event: "borrower_returned", note: input.note };

    case "confirm_return":
      return {
        loan: { status: "COMPLETED", depositStatus: lend ? "REFUNDED" : "NONE" },
        bookStatus: "AVAILABLE",
        event: lend ? "returned_deposit_refunded" : "returned",
      };

    case "report_problem": {
      const claim = Math.round(input.claimAmount ?? loan.depositAmount);
      if (!lend) fail("no_deposit", "There is no deposit to claim");
      if (!(claim > 0 && claim <= loan.depositAmount))
        fail("bad_claim", "The claim must be between 1 and the deposit amount");
      if (!input.note?.trim()) fail("note_required", "Please describe the problem");
      return {
        loan: { status: "DISPUTED", depositToOwner: claim },
        event: "problem_reported",
        note: input.note,
      };
    }

    case "accept_claim": {
      const toOwner = loan.depositToOwner;
      return {
        loan: {
          status: "COMPLETED",
          depositStatus: toOwner >= loan.depositAmount ? "PAID_TO_OWNER" : "SPLIT",
        },
        bookStatus: "AVAILABLE",
        event: "claim_accepted",
      };
    }

    case "withdraw_claim":
      return {
        loan: { status: "COMPLETED", depositStatus: "REFUNDED", depositToOwner: 0 },
        bookStatus: "AVAILABLE",
        event: "claim_withdrawn_deposit_refunded",
      };

    case "claim_deposit":
      if (!lend) fail("no_deposit", "There is no deposit to claim");
      if (!loan.dueAt || now <= loan.dueAt)
        fail("not_overdue", "The deposit can only be claimed after the due date");
      return {
        loan: { status: "FORFEITED", depositStatus: "PAID_TO_OWNER", depositToOwner: loan.depositAmount },
        bookStatus: "HIDDEN",
        event: "deposit_paid_to_owner",
      };
  }
  return fail("unknown_action", `Unknown action: ${action}`);
}
