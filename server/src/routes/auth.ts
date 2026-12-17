import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { issueTokens, me, requireAuth, verify } from "../auth.js";
import { badRequest, notFound, parse, route } from "../http.js";
import { publicUser } from "../serialize.js";

export const authRouter = Router();

const isProd = process.env.NODE_ENV === "production";
const CODE_TTL_MS = 10 * 60 * 1000;

const target = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+998\d{9}$/, "Use the format +998901234567")
    .optional(),
});

function pickTarget(body: unknown) {
  const t = parse(target, body);
  const value = t.email ?? t.phone;
  if (!value) throw badRequest("target_required", "Send an email or a phone number");
  return { ...t, value };
}

/**
 * Sends a one-time code. There is no email or SMS provider yet, so in
 * development the code is printed in the API's console and returned as
 * `devCode` so the sign-in page can show it.
 */
authRouter.post(
  "/otp/send",
  route(async (req, res) => {
    const { value } = pickTarget(req.body);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await prisma.otpCode.create({
      data: { target: value, code, expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    });
    console.log(`[sign-in code] ${value}: ${code}`);
    res.json({ sent: true, ...(isProd ? {} : { devCode: code }) });
  })
);

authRouter.post(
  "/otp/verify",
  route(async (req, res) => {
    const { email, phone, value } = pickTarget(req.body);
    const { code, name } = parse(
      z.object({ code: z.string().length(6), name: z.string().trim().min(2).max(60).optional() }),
      req.body
    );
    const otp = await prisma.otpCode.findFirst({
      where: { target: value, code, used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!otp) throw badRequest("wrong_code", "The code is wrong or has expired");
    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });

    let user = await prisma.user.findFirst({ where: email ? { email } : { phone } });
    const isNew = !user;
    if (!user) {
      user = await prisma.user.create({
        data: { email, phone, name: name ?? (email ? email.split("@")[0] : "Reader") },
      });
    }
    res.json({ ...issueTokens(user.id), isNew, user: publicUser(user) });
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
