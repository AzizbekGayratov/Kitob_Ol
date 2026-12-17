import { Router } from "express";
import { prisma } from "../db.js";
import { route } from "../http.js";
import { names } from "../serialize.js";

export const catalogRouter = Router();

catalogRouter.get(
  "/categories",
  route(async (_req, res) => {
    const rows = await prisma.category.findMany({ orderBy: { id: "asc" } });
    res.json(rows.map((c) => ({ id: c.id, slug: c.slug, name: names(c) })));
  })
);

catalogRouter.get(
  "/cities",
  route(async (_req, res) => {
    const rows = await prisma.city.findMany({ orderBy: { id: "asc" } });
    res.json(rows.map((c) => ({ id: c.id, name: names(c) })));
  })
);

catalogRouter.get(
  "/cities/:id/districts",
  route(async (req, res) => {
    const rows = await prisma.district.findMany({
      where: { cityId: Number(req.params.id) },
      orderBy: { nameUz: "asc" },
    });
    res.json(rows.map((d) => ({ id: d.id, name: names(d) })));
  })
);

/** Numbers for the home page. */
catalogRouter.get(
  "/stats",
  route(async (_req, res) => {
    const [books, readers, completedLoans, givenAway] = await Promise.all([
      prisma.book.count({ where: { status: { not: "HIDDEN" } } }),
      prisma.user.count(),
      prisma.loan.count({ where: { status: "COMPLETED", mode: "LEND" } }),
      prisma.book.count({ where: { status: "GIVEN" } }),
    ]);
    res.json({ books, readers, completedLoans, givenAway });
  })
);
