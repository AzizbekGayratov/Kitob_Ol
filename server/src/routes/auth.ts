import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { issueTokens, me, requireAuth, verify } from "../auth.js";
import { badRequest, HttpError, notFound, parse, route } from "../http.js";
import { checkPassword, clearFailures, hashPassword, recordFailure, tooManyTries } from "../passwords.js";
import { publicUser } from "../serialize.js";

export const authRouter = Router();

// Free sign-in: email or phone number with a password. No codes are sent,
// so there is nothing to pay for (SMS costs money per message).

const identifier = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").optional(),
  phone: z
    .string()
    .trim()
    .transform((p) => p.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^\+998\d{9}$/, "Use the format +998 90 123 45 67"))
    .optional(),
});

function pickIdentifier(body: unknown) {
  const id = parse(identifier, body);
  if (!id.email && !id.phone) throw badRequest("identifier_required", "Enter your email or phone number");
  return id;
}

const password = z.string().min(8, "The password needs at least 8 characters").max(200);

authRouter.post(
  "/register",
  route(async (req, res) => {
    const { email, phone } = pickIdentifier(req.body);
    const body = parse(z.object({ name: z.string().trim().min(2, "Enter your name").max(60), password }), req.body);
    const taken = await prisma.user.findFirst({ where: email ? { email } : { phone } });
    if (taken) throw new HttpError(409, "account_exists", "An account with this email or phone already exists. Sign in instead.");
    const user = await prisma.user.create({
      data: { email, phone, name: body.name, passwordHash: await hashPassword(body.password) },
    });
    res.status(201).json({ ...issueTokens(user.id), isNew: true, user: publicUser(user) });
  })
);

authRouter.post(
  "/login",
  route(async (req, res) => {
    const { email, phone } = pickIdentifier(req.body);
    const { password: pw } = parse(z.object({ password: z.string().min(1) }), req.body);
    const key = `${email ?? phone}|${req.ip}`;
    if (tooManyTries(key)) throw new HttpError(429, "too_many_tries", "Too many wrong passwords. Try again in 15 minutes.");
    const user = await prisma.user.findFirst({ where: email ? { email } : { phone } });
    if (!user || !(await checkPassword(pw, user.passwordHash))) {
      recordFailure(key);
      throw new HttpError(401, "wrong_password", "Wrong email, phone or password");
    }
    clearFailures(key);
    res.json({ ...issueTokens(user.id), isNew: false, user: publicUser(user) });
  })
);

authRouter.post(
  "/refresh",
  route(async (req, res) => {
    const { refreshToken } = parse(z.object({ refreshToken: z.string() }), req.body);
    const userId = verify(refreshToken, "refresh");
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound("Account not found");
    res.json(issueTokens(user.id));
  })
);

export const meRouter = Router();
meRouter.use(requireAuth);

meRouter.get(
  "/",
  route(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: me(req) }, include: { city: true } });
    if (!user) throw notFound("Account not found");
    res.json({ ...publicUser(user), email: user.email, phone: user.phone });
  })
);

meRouter.patch(
  "/",
  route(async (req, res) => {
    const body = parse(
      z.object({
        name: z.string().trim().min(2).max(60).optional(),
        bio: z.string().trim().max(500).optional(),
        avatarUrl: z.string().url().nullable().optional(),
        cityId: z.number().int().nullable().optional(),
      }),
      req.body
    );
    const user = await prisma.user.update({ where: { id: me(req) }, data: body, include: { city: true } });
    res.json({ ...publicUser(user), email: user.email, phone: user.phone });
  })
);

meRouter.post(
  "/password",
  route(async (req, res) => {
    const body = parse(z.object({ current: z.string(), next: password }), req.body);
    const user = await prisma.user.findUnique({ where: { id: me(req) } });
    if (!user || !(await checkPassword(body.current, user.passwordHash)))
      throw new HttpError(400, "wrong_password", "Your current password is wrong");
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
    res.status(204).end();
  })
);
