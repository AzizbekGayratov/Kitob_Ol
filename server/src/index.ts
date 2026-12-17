import express from "express";
import cors from "cors";
import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { authRouter, meRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { booksRouter, favouritesRouter } from "./routes/books.js";
import { loansRouter } from "./routes/loans.js";
import { usersRouter } from "./routes/users.js";
import { requireAuth } from "./auth.js";
import { badRequest, errorHandler, route } from "./http.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(here, "..", "uploads");
const PORT = Number(process.env.PORT ?? 4000);
const PUBLIC_URL = process.env.PUBLIC_URL ?? `http://localhost:${PORT}`;

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase() || ".jpg"}`),
  }),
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
    res.status(201).json({ url: `${PUBLIC_URL}/uploads/${req.file.filename}` });
  })
);

app.use("/api/v1", v1);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`KitobOL API running at http://localhost:${PORT}/api/v1`);
});
