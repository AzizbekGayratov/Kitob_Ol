import { Router } from "express";
import { depositFor, MIN_PRICE } from "../deposit.js";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { me, optionalAuth, requireAuth } from "../auth.js";
import { badRequest, forbidden, notFound, parse, route } from "../http.js";
import { bookOut } from "../serialize.js";
import { ACTIVE_STATUSES } from "../loans.js";

export const booksRouter = Router();

const include = { owner: { include: { city: true } }, category: true, city: true, district: true } as const;

const listQuery = z.object({
  q: z.string().trim().optional(),
  category: z.coerce.number().int().optional(),
  language: z.enum(["uz", "ru", "en", "other"]).optional(),
  city: z.coerce.number().int().optional(),
  district: z.coerce.number().int().optional(),
  mode: z.enum(["LEND", "GIVEAWAY"]).optional(),
  owner: z.string().optional(),
  /** By default only books someone can ask for right now are listed. */
  all: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "true"),
  sort: z.enum(["newest", "deposit_low"]).default("newest"),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

booksRouter.get(
  "/",
  optionalAuth,
  route(async (req, res) => {
    const f = parse(listQuery, req.query);
    const where: Prisma.BookWhereInput = {
      categoryId: f.category,
      language: f.language,
      cityId: f.city,
      districtId: f.district,
      mode: f.mode,
      ownerId: f.owner,
      status: f.all ? { not: "HIDDEN" } : "AVAILABLE",
    };
    if (f.q) where.OR = [{ title: { contains: f.q } }, { author: { contains: f.q } }];

    const [total, rows] = await Promise.all([
      prisma.book.count({ where }),
      prisma.book.findMany({
        where,
        include,
        orderBy: f.sort === "deposit_low" ? [{ depositAmount: "asc" }, { createdAt: "desc" }] : { createdAt: "desc" },
        take: f.limit,
        skip: f.offset,
      }),
    ]);
    const favs = req.userId
      ? new Set(
          (
            await prisma.favourite.findMany({
              where: { userId: req.userId, bookId: { in: rows.map((r) => r.id) } },
            })
          ).map((x) => x.bookId)
        )
      : new Set<string>();
    res.json({ total, items: rows.map((b) => bookOut(b, { isFavourite: favs.has(b.id) })) });
  })
);

booksRouter.get(
  "/:id",
  optionalAuth,
  route(async (req, res) => {
    const book = await prisma.book.findUnique({ where: { id: req.params.id }, include });
    if (!book || (book.status === "HIDDEN" && book.ownerId !== req.userId)) throw notFound("Book not found");
    const isFavourite = req.userId
      ? !!(await prisma.favourite.findUnique({ where: { userId_bookId: { userId: req.userId, bookId: book.id } } }))
      : false;
    // the signed-in reader's open request for this book, if any
    const myLoan = req.userId
      ? await prisma.loan.findFirst({
          where: { bookId: book.id, borrowerId: req.userId, status: { in: ACTIVE_STATUSES } },
          select: { id: true, status: true },
        })
      : null;
    const [lentTimes, ownerReviews] = await Promise.all([
      prisma.loan.count({ where: { bookId: book.id, status: "COMPLETED" } }),
      prisma.review.aggregate({ where: { targetId: book.ownerId }, _avg: { rating: true }, _count: true }),
    ]);
    res.json({
      ...bookOut(book, { isFavourite }),
      myLoan,
      timesShared: lentTimes,
      ownerRating: { average: ownerReviews._avg.rating, count: ownerReviews._count },
    });
  })
);

const bookBody = z
  .object({
    title: z.string().trim().min(1).max(200),
    author: z.string().trim().min(1).max(200),
    language: z.enum(["uz", "ru", "en", "other"]),
    categoryId: z.number().int(),
    condition: z.enum(["NEW", "GOOD", "WORN"]),
    description: z.string().trim().max(2000).default(""),
    images: z.array(z.string().regex(/^(\/uploads\/[\w-]+|https?:\/\/\S+)$/, "Not a photo address")).max(6).default([]),
    mode: z.enum(["LEND", "GIVEAWAY"]),
    marketPrice: z.number().int().min(0).max(10_000_000).default(0),
    loanDays: z.number().int().min(3).max(90).default(21),
    cityId: z.number().int(),
    districtId: z.number().int().nullable().optional(),
  })
  .refine((b) => b.mode === "GIVEAWAY" || b.marketPrice >= MIN_PRICE, {
    message: "Enter what the book costs today (at least 5,000 so'm)",
    path: ["marketPrice"],
  });

function toData(b: z.infer<typeof bookBody>) {
  return {
    ...b,
    images: JSON.stringify(b.images),
    // The owner gives the market price; the deposit is worked out from it.
    depositAmount: b.mode === "GIVEAWAY" ? 0 : depositFor(b.marketPrice, b.condition),
    districtId: b.districtId ?? null,
  };
}

booksRouter.post(
  "/",
  requireAuth,
  route(async (req, res) => {
    const body = parse(bookBody, req.body);
    const book = await prisma.book.create({ data: { ...toData(body), ownerId: me(req) }, include });
    res.status(201).json(bookOut(book));
  })
);

async function ownBook(id: string, userId: string) {
  const book = await prisma.book.findUnique({ where: { id } });
  if (!book) throw notFound("Book not found");
  if (book.ownerId !== userId) throw forbidden("This is not your book");
  return book;
}

booksRouter.put(
  "/:id",
  requireAuth,
  route(async (req, res) => {
    const book = await ownBook(req.params.id, me(req));
    if (book.status !== "AVAILABLE" && book.status !== "HIDDEN")
      throw badRequest("book_busy", "You can't edit a book while someone is borrowing it");
    const body = parse(bookBody, req.body);
    const updated = await prisma.book.update({ where: { id: book.id }, data: toData(body), include });
    res.json(bookOut(updated));
  })
);

/** Hide or show a book without deleting it. */
booksRouter.patch(
  "/:id/visibility",
  requireAuth,
  route(async (req, res) => {
    const book = await ownBook(req.params.id, me(req));
    const { hidden } = parse(z.object({ hidden: z.boolean() }), req.body);
    if (!["AVAILABLE", "HIDDEN"].includes(book.status))
      throw badRequest("book_busy", "This book is in an active loan");
    const updated = await prisma.book.update({
      where: { id: book.id },
      data: { status: hidden ? "HIDDEN" : "AVAILABLE" },
      include,
    });
    res.json(bookOut(updated));
  })
);

booksRouter.delete(
  "/:id",
  requireAuth,
  route(async (req, res) => {
    const book = await ownBook(req.params.id, me(req));
    const active = await prisma.loan.count({ where: { bookId: book.id, status: { in: ACTIVE_STATUSES } } });
    if (active) throw badRequest("book_busy", "Finish or cancel the open requests first");
    const history = await prisma.loan.count({ where: { bookId: book.id } });
    // keep the record if it has history, so past loans still make sense
    if (history) await prisma.book.update({ where: { id: book.id }, data: { status: "HIDDEN" } });
    else await prisma.book.delete({ where: { id: book.id } });
    res.status(204).end();
  })
);

export const favouritesRouter = Router();
favouritesRouter.use(requireAuth);

favouritesRouter.get(
  "/",
  route(async (req, res) => {
    const rows = await prisma.favourite.findMany({
      where: { userId: me(req), book: { status: { not: "HIDDEN" } } },
      include: { book: { include } },
      orderBy: { createdAt: "desc" },
    });
    res.json(rows.map((f) => bookOut(f.book, { isFavourite: true })));
  })
);

favouritesRouter.put(
  "/:bookId",
  route(async (req, res) => {
    const userId = me(req);
    const bookId = req.params.bookId;
    if (!(await prisma.book.findUnique({ where: { id: bookId } }))) throw notFound("Book not found");
    await prisma.favourite.upsert({
      where: { userId_bookId: { userId, bookId } },
      create: { userId, bookId },
      update: {},
    });
    res.status(204).end();
  })
);

favouritesRouter.delete(
  "/:bookId",
  route(async (req, res) => {
    await prisma.favourite.deleteMany({ where: { userId: me(req), bookId: req.params.bookId } });
    res.status(204).end();
  })
);
