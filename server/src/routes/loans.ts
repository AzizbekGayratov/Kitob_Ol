import { Router } from "express";
import { z } from "zod";
import type { Loan } from "@prisma/client";
import { prisma } from "../db.js";
import { me, requireAuth } from "../auth.js";
import { badRequest, forbidden, HttpError, notFound, parse, route } from "../http.js";
import { bookOut, publicUser } from "../serialize.js";
import {
  ACTIVE_STATUSES,
  availableActions,
  LoanRuleError,
  roleOf,
  transition,
  type LoanAction,
  type LoanSnapshot,
} from "../loans.js";

export const loansRouter = Router();
loansRouter.use(requireAuth);

const include = {
  book: { include: { category: true, city: true, district: true } },
  owner: { include: { city: true } },
  borrower: { include: { city: true } },
} as const;

const snapshot = (l: Loan) => l as unknown as LoanSnapshot;

function loanOut(l: Loan & Record<string, any>, userId: string) {
  return {
    id: l.id,
    status: l.status,
    mode: l.mode,
    depositAmount: l.depositAmount,
    depositStatus: l.depositStatus,
    depositToOwner: l.depositToOwner,
    message: l.message,
    ownerHandedOver: l.ownerHandedOver,
    borrowerReceived: l.borrowerReceived,
    loanDays: l.loanDays,
    dueAt: l.dueAt,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
    book: l.book ? bookOut(l.book) : undefined,
    owner: l.owner ? publicUser(l.owner) : undefined,
    borrower: l.borrower ? publicUser(l.borrower) : undefined,
    myRole: roleOf(snapshot(l), userId),
    actions: availableActions(snapshot(l), userId),
  };
}

/** Ask to borrow (or receive) a book. */
loansRouter.post(
  "/",
  route(async (req, res) => {
    const userId = me(req);
    const { bookId, message } = parse(
      z.object({ bookId: z.string(), message: z.string().trim().max(500).default("") }),
      req.body
    );
    const book = await prisma.book.findUnique({ where: { id: bookId } });
    if (!book || book.status === "HIDDEN") throw notFound("Book not found");
    if (book.ownerId === userId) throw badRequest("own_book", "This is your own book");
    if (book.status !== "AVAILABLE") throw badRequest("not_available", "Someone else is reading this book right now");
    const existing = await prisma.loan.findFirst({
      where: { bookId, borrowerId: userId, status: { in: ACTIVE_STATUSES } },
    });
    if (existing) throw badRequest("already_requested", "You already asked for this book");

    const loan = await prisma.loan.create({
      data: {
        bookId,
        ownerId: book.ownerId,
        borrowerId: userId,
        mode: book.mode,
        status: "REQUESTED",
        depositAmount: book.mode === "LEND" ? book.depositAmount : 0,
        loanDays: book.loanDays,
        message,
        events: { create: { actorId: userId, type: "requested", note: message } },
      },
      include,
    });
    res.status(201).json(loanOut(loan, userId));
  })
);

loansRouter.get(
  "/",
  route(async (req, res) => {
    const userId = me(req);
    const { role } = parse(z.object({ role: z.enum(["owner", "borrower", "all"]).default("all") }), req.query);
    const where =
      role === "owner" ? { ownerId: userId } : role === "borrower" ? { borrowerId: userId } : { OR: [{ ownerId: userId }, { borrowerId: userId }] };
    const loans = await prisma.loan.findMany({ where, include, orderBy: { updatedAt: "desc" } });
    res.json(loans.map((l) => loanOut(l, userId)));
  })
);

/** How many loans are waiting for this user to act. Used for the badge in the header. */
loansRouter.get(
  "/pending-count",
  route(async (req, res) => {
    const userId = me(req);
    const loans = await prisma.loan.findMany({
      where: { OR: [{ ownerId: userId }, { borrowerId: userId }], status: { in: ACTIVE_STATUSES } },
    });
    const count = loans.filter((l) => availableActions(snapshot(l), userId).some((a) => a !== "cancel")).length;
    res.json({ count });
  })
);

async function loadLoan(id: string, userId: string) {
  const loan = await prisma.loan.findUnique({
    where: { id },
    include: {
      ...include,
      events: { include: { actor: true }, orderBy: { createdAt: "asc" } },
      reviews: true,
    },
  });
  if (!loan) throw notFound("Loan not found");
  if (!roleOf(snapshot(loan), userId)) throw forbidden("This is not your loan");
  return loan;
}

loansRouter.get(
  "/:id",
  route(async (req, res) => {
    const userId = me(req);
    const loan = await loadLoan(req.params.id, userId);
    res.json({
      ...loanOut(loan, userId),
      events: loan.events.map((e) => ({
        id: e.id,
        type: e.type,
        note: e.note,
        createdAt: e.createdAt,
        actor: { id: e.actor.id, name: e.actor.name },
      })),
      myReview: loan.reviews.find((r) => r.authorId === userId) ?? null,
      canReview:
        ["COMPLETED", "FORFEITED"].includes(loan.status) && !loan.reviews.some((r) => r.authorId === userId),
    });
  })
);

const actionBody = z.object({
  note: z.string().trim().max(500).optional(),
  claimAmount: z.number().int().optional(),
});

loansRouter.post(
  "/:id/actions/:action",
  route(async (req, res) => {
    const userId = me(req);
    const action = req.params.action as LoanAction;
    const input = parse(actionBody, req.body ?? {});
    const loan = await loadLoan(req.params.id, userId);

    let change;
    try {
      change = transition(snapshot(loan), action, userId, input);
    } catch (e) {
      if (e instanceof LoanRuleError) throw new HttpError(409, e.code, e.message);
      throw e;
    }

    await prisma.$transaction(async (tx) => {
      // updateMany with the old status guards against two clicks at once
      const updated = await tx.loan.updateMany({
        where: { id: loan.id, status: loan.status, updatedAt: loan.updatedAt },
        data: change.loan,
      });
      if (updated.count !== 1) throw new HttpError(409, "changed", "This loan just changed. Please reload.");
      if (change.bookStatus) await tx.book.update({ where: { id: loan.bookId }, data: { status: change.bookStatus } });
      await tx.loanEvent.create({
        data: { loanId: loan.id, actorId: userId, type: change.event, note: change.note ?? "" },
      });
      // accepting one request turns down the others for the same book
      if (action === "accept") {
        const others = await tx.loan.findMany({
          where: { bookId: loan.bookId, status: "REQUESTED", id: { not: loan.id } },
        });
        for (const o of others) {
          await tx.loan.update({ where: { id: o.id }, data: { status: "DECLINED" } });
          await tx.loanEvent.create({
            data: { loanId: o.id, actorId: userId, type: "declined", note: "The book went to another reader" },
          });
        }
      }
    });

    const fresh = await prisma.loan.findUniqueOrThrow({ where: { id: loan.id }, include });
    res.json(loanOut(fresh, userId));
  })
);

loansRouter.post(
  "/:id/review",
  route(async (req, res) => {
    const userId = me(req);
    const loan = await loadLoan(req.params.id, userId);
    if (!["COMPLETED", "FORFEITED"].includes(loan.status))
      throw badRequest("not_finished", "You can leave a review once the loan is finished");
    const { rating, comment } = parse(
      z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default("") }),
      req.body
    );
    const targetId = loan.ownerId === userId ? loan.borrowerId : loan.ownerId;
    const existing = await prisma.review.findUnique({ where: { loanId_authorId: { loanId: loan.id, authorId: userId } } });
    if (existing) throw badRequest("already_reviewed", "You already left a review");
    const review = await prisma.review.create({ data: { loanId: loan.id, authorId: userId, targetId, rating, comment } });
    res.status(201).json(review);
  })
);
