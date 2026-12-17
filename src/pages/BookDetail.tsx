import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiClock, FiGift, FiHeart, FiMapPin, FiShield } from "react-icons/fi";
import { api, errorMessage } from "@/api/client";
import { useBook, useToggleFavourite } from "@/api/hooks";
import type { Loan } from "@/api/types";
import { useAuth } from "@/auth/Auth";
import { BookCover } from "@/components/BookCover";
import { ModeBadge } from "@/components/BookCard";
import { Avatar, Badge, Button, Card, Empty, ErrorNote, Field, LinkButton, PageSpinner, Stars, Textarea } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { cn, money } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";

export default function BookDetail() {
  const { id } = useParams();
  const { t, pick } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const book = useBook(id);
  const fav = useToggleFavourite();
  const [photo, setPhoto] = useState(0);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  if (book.isLoading) return <PageSpinner />;
  if (!book.data)
    return (
      <div className="container pt-16">
        <Empty title={t("book.notFound")} action={<LinkButton to="/books">{t("nav.browse")}</LinkButton>} />
      </div>
    );

  const b = book.data;
  const isMine = user?.id === b.owner?.id;
  const lend = b.mode === "LEND";

  async function sendRequest() {
    setSending(true);
    setError("");
    try {
      const r = await api.post<Loan>("/loans", { bookId: b.id, message });
      qc.invalidateQueries({ queryKey: ["loans"] });
      nav(`/loans/${r.data.id}`);
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    } finally {
      setSending(false);
    }
  }

  const facts: [string, string][] = [
    [t("book.condition"), t(`book.cond.${b.condition}`)],
    [t("book.language"), t(`book.lang.${b.language}`)],
    [t("book.category"), pick(b.category?.name)],
    ...(lend ? ([[t("book.loanDays"), t("book.days", { n: b.loanDays })]] as [string, string][]) : []),
  ];

  return (
    <div className="container pt-8">
      <button onClick={() => nav(-1)} className="mb-6 flex items-center gap-2 text-sm text-ink-soft hover:text-ink">
        <FiArrowLeft /> {t("nav.browse")}
      </button>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* photos */}
        <div>
          <BookCover title={b.title} author={b.author} image={b.images[photo]} className="aspect-[3/4] w-full rounded-2xl shadow-card" />
          {b.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {b.images.map((src, i) => (
                <button key={src} onClick={() => setPhoto(i)} className={cn("h-16 w-12 overflow-hidden rounded-lg border-2", i === photo ? "border-brand" : "border-transparent")}>
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* details */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ModeBadge book={b} />
            {b.status !== "AVAILABLE" && <Badge>{t(`book.status.${b.status}`)}</Badge>}
            {b.timesShared > 0 && <Badge tone="leaf">{t("book.timesShared", { n: b.timesShared })}</Badge>}
          </div>
          <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl">{b.title}</h1>
          <p className="mt-2 text-lg text-ink-soft">{b.author}</p>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-soft">
            <FiMapPin /> {[pick(b.district?.name), pick(b.city?.name)].filter(Boolean).join(", ")}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase tracking-wide text-ink-faint">{k}</dt>
                <dd className="mt-1 font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>

          {b.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink">{b.description}</p>}

          {/* deposit / free explanation and the request button */}
          <Card className="mt-8 p-6">
            {lend ? (
              <div className="flex gap-4">
                <FiShield className="mt-1 h-6 w-6 shrink-0 text-amber" />
                <div>
                  <p className="text-sm text-ink-soft">{t("book.deposit")}</p>
                  <p className="font-serif text-3xl font-semibold text-ink">
                    {money(b.depositAmount)} <span className="text-lg">{t("common.soum")}</span>
                  </p>
                  <p className="mt-1 text-sm font-medium text-leaf">{t("book.depositNote")}</p>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t("book.howDepositText")}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
                    <FiClock /> {t("book.loanDays")}: {t("book.days", { n: b.loanDays })}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex gap-4">
                <FiGift className="mt-1 h-6 w-6 shrink-0 text-leaf" />
                <p className="leading-relaxed text-ink">{t("book.freeText")}</p>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3 border-t border-paper-line pt-6">
              {isMine ? (
                <>
                  <Badge>{t("book.yours")}</Badge>
                  <LinkButton to={`/books/${b.id}/edit`} variant="secondary" size="sm">
                    {t("book.edit")}
                  </LinkButton>
                </>
              ) : b.myLoan ? (
                <LinkButton to={`/loans/${b.myLoan.id}`}>{t("book.openRequest")}</LinkButton>
              ) : b.status !== "AVAILABLE" ? (
                <p className="text-ink-soft">{t("book.unavailable")}</p>
              ) : !user ? (
                <LinkButton to={`/signin?next=/books/${b.id}`}>{t("book.signInToRequest")}</LinkButton>
              ) : !asking ? (
                <Button onClick={() => setAsking(true)}>{lend ? t("book.request") : t("book.requestFree")}</Button>
              ) : null}
              {!isMine && user && (
                <Button variant="secondary" onClick={() => fav.mutate({ id: b.id, on: !b.isFavourite })}>
                  <FiHeart className={cn(b.isFavourite && "fill-brand text-brand")} />
                  {b.isFavourite ? t("book.saved") : t("book.save")}
                </Button>
              )}
            </div>

            {asking && (
              <div className="mt-6 space-y-4">
                <p className="font-medium text-ink">{t("book.requestTitle", { name: b.owner?.name ?? "" })}</p>
                <Field label={t("book.requestMessage")}>
                  <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("book.requestPlaceholder")} maxLength={500} />
                </Field>
                {error && <ErrorNote>{error}</ErrorNote>}
                <div className="flex gap-3">
                  <Button onClick={sendRequest} loading={sending}>
                    {t("book.send")}
                  </Button>
                  <Button variant="ghost" onClick={() => setAsking(false)}>
                    {t("book.cancel")}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* owner */}
          {b.owner && (
            <Link to={`/users/${b.owner.id}`} className="mt-6 flex items-center gap-4 rounded-2xl border border-paper-line bg-white p-5 transition hover:border-ink-faint">
              <Avatar name={b.owner.name} url={b.owner.avatarUrl} size={48} />
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-faint">{t("book.owner")}</p>
                <p className="font-semibold text-ink">{b.owner.name}</p>
                {b.ownerRating.count ? (
                  <p className="flex items-center gap-2 text-sm text-ink-soft">
                    <Stars value={b.ownerRating.average ?? 0} /> {t("book.ownerReviews", { n: b.ownerRating.count })}
                  </p>
                ) : (
                  <p className="text-sm text-ink-faint">{t("book.noReviews")}</p>
                )}
              </div>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
