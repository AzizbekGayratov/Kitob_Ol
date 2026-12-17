import express from "express";
import cors from "cors";
import multer from "multer";
import { authRouter, meRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { booksRouter, favouritesRouter } from "./routes/books.js";
import { loansRouter } from "./routes/loans.js";
import { usersRouter } from "./routes/users.js";
import { me, requireAuth } from "./auth.js";
import { prisma } from "./db.js";
import { badRequest, errorHandler, notFound, route } from "./http.js";

const PORT = Number(process.env.PORT ?? 4000);

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.set("trust proxy", 1); // behind Render's / Vercel's proxy, so req.ip is the reader's address

// Photos are stored in the database and served from here.
app.get(
  "/uploads/:id",
  route(async (req, res) => {
    const img = await prisma.image.findUnique({ where: { id: req.params.id.replace(/\.\w+$/, "") } });
    if (!img) throw notFound("Photo not found");
    res.set("Content-Type", img.mime).set("Cache-Control", "public, max-age=31536000, immutable").send(Buffer.from(img.data));
  })
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});

const v1 = express.Router();
v1.get("/health", (_req, res) => res.json({ ok: true }));
v1.use("/auth", authRouter);
v1.use("/me", meRouter);
v1.use("/me/favourites", favouritesRouter);
v1.use("/", catalogRouter);
v1.use("/books", booksRouter);
v1.use("/loans", loansRouter);
v1.use("/users", usersRouter);
v1.post(
  "/uploads/images",
  requireAuth,
  upload.single("image"),
  route(async (req, res) => {
    if (!req.file) throw badRequest("no_image", "Send a JPEG, PNG or WebP image under 5 MB");
    const img = await prisma.image.create({
      data: { mime: req.file.mimetype, data: new Uint8Array(req.file.buffer), ownerId: me(req) },
    });
    // A relative address: the website and the API share one domain (see vercel.json).
    res.status(201).json({ url: `/uploads/${img.id}` });
  })
);

app.use("/api/v1", v1);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`KitobOL API running at http://localhost:${PORT}/api/v1`);
});
