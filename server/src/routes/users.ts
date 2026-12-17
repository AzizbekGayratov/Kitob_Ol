import { Router } from "express";
import { prisma } from "../db.js";
import { notFound, route } from "../http.js";
import { publicUser } from "../serialize.js";

export const usersRouter = Router();

/** A reader's public profile: trust score, reviews and sharing history. */
usersRouter.get(
  "/:id",
  route(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.params.id }, include: { city: true } });
    if (!user) throw notFound("Reader not found");
    const [rating, reviews, booksShared, booksBorrowed] = await Promise.all([
      prisma.review.aggregate({ where: { targetId: user.id }, _avg: { rating: true }, _count: true }),
      prisma.review.findMany({
        where: { targetId: user.id },
        include: { author: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.loan.count({ where: { ownerId: user.id, status: "COMPLETED" } }),
      prisma.loan.count({ where: { borrowerId: user.id, status: "COMPLETED" } }),
    ]);
    res.json({
      ...publicUser(user),
      rating: { average: rating._avg.rating, count: rating._count },
      booksShared,
      booksBorrowed,
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        author: { id: r.author.id, name: r.author.name },
      })),
    });
  })
);
