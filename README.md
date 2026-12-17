# KitobOL

KitobOL is a book-sharing website for Uzbekistan. People share the books on their shelves instead of throwing them away. They can **lend** a book with a refundable deposit, or **give it away** for free.

The deposit is what lets an owner trust a stranger with a book they care about. The reader pays it when the owner accepts the request, it is held while they have the book, and it comes back in full when the owner confirms the return. If the book comes back damaged, the owner can ask for part of the deposit and the reader agrees. If it never comes back, the owner keeps the deposit.

## What's in this repo

| Folder | What it is |
| --- | --- |
| `src/` | The website: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query. In Uzbek, Russian and English. |
| `server/` | KitobOL's own API: Node.js, Express, Prisma, SQLite for local development. |
| `server/src/loans.ts` | The loan and deposit rules, as a state machine with tests in `loans.test.ts`. |
| `server/prisma/schema.prisma` | The database tables. |
| `server/prisma/seed.ts` | Uzbekistan's 14 regions, book categories and sample books. |

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm run setup      # installs everything and creates the database with sample books
npm run dev:api    # starts the API on http://localhost:4000 (leave it running)
npm run dev        # in a second terminal: the website on http://localhost:5173
```

Sign in with any email address. There is no email or SMS service connected yet, so the sign-in code is shown on the page and printed in the API's terminal.

To start over with fresh sample data, run `npm --prefix server run db:reset`. To run the deposit rule tests, run `npm --prefix server test`.

## How a loan works

```
REQUESTED ──owner accepts──▶ ACCEPTED ──reader pays deposit──▶ DEPOSIT_HELD
                                                                    │
                                          both confirm the handover │
                                                                    ▼
COMPLETED ◀──owner confirms return── RETURN_PENDING ◀──reader── ON_LOAN
(deposit refunded)                         │                        │
                              owner reports damage         not back by the due date
                                           ▼                        ▼
                                       DISPUTED                 FORFEITED
                              (reader agrees → split)     (deposit goes to owner)
```

A free book skips the deposit: once both people confirm the handover, it belongs to the new reader.

## API

All routes are under `/api/v1`. Send `Authorization: Bearer <accessToken>` where you need to be signed in.

| Area | Routes |
| --- | --- |
| Sign in | `POST /auth/otp/send`, `POST /auth/otp/verify`, `POST /auth/refresh` |
| Me | `GET /me`, `PATCH /me`, `GET /me/favourites`, `PUT` and `DELETE /me/favourites/:bookId` |
| Books | `GET /books` (filters: `q`, `category`, `language`, `city`, `district`, `mode`, `owner`, `sort`, `limit`, `offset`), `GET /books/:id`, `POST /books`, `PUT /books/:id`, `PATCH /books/:id/visibility`, `DELETE /books/:id` |
| Loans | `POST /loans`, `GET /loans?role=owner|borrower`, `GET /loans/:id`, `POST /loans/:id/actions/:action`, `POST /loans/:id/review`, `GET /loans/pending-count` |
| Lists | `GET /categories`, `GET /cities`, `GET /cities/:id/districts`, `GET /stats` |
| Readers | `GET /users/:id` (profile, rating, reviews) |
| Photos | `POST /uploads/images` (form field `image`, JPEG/PNG/WebP up to 5 MB) |

Loan actions: `accept`, `decline`, `cancel`, `pay_deposit`, `confirm_handover`, `mark_returned`, `confirm_return`, `report_problem`, `accept_claim`, `withdraw_claim`, `claim_deposit`. Each loan tells you which ones you can take right now in its `actions` field.

## Not done yet

- **Real payments.** "Pay the deposit" is a demo button and moves no money. Holding deposits needs a payment provider (such as Payme or Click) and a check of what Uzbek law requires for holding other people's money.
- **Sending codes.** Sign-in codes need an email service and an SMS gateway before launch.
- **Hosting.** For a public site, switch the database to PostgreSQL (change `provider` in `schema.prisma`) and store photos in cloud storage instead of `server/uploads/`.
