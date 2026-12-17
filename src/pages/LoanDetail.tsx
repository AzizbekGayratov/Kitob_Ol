import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiInfo, FiShield } from "react-icons/fi";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import { useLoan, useLoanAction } from "@/api/hooks";
import type { LoanAction, LoanDetail as LoanT } from "@/api/types";
import { BookCover } from "@/components/BookCover";
import { Avatar, Badge, Button, Card, Empty, ErrorNote, Field, Input, PageSpinner, Stars, Textarea } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import type { Key } from "@/i18n/dict";
import { cn, date, dateTime, money } from "@/lib/format";
import { statusTone } from "./Loans";

// The happy path, drawn as steps at the top of the page.
const LEND_STEPS = ["REQUESTED", "ACCEPTED", "DEPOSIT_HELD", "ON_LOAN", "RETURN_PENDING", "COMPLETED"] as const;
const GIVE_STEPS = ["REQUESTED", "ACCEPTED", "COMPLETED"] as const;

function Steps({ loan }: { loan: LoanT }) {
  const { t } = useI18n();
  const steps: readonly string[] = loan.mode === "LEND" ? LEND_STEPS : GIVE_STEPS;
  const at = steps.indexOf(loan.status);
  if (at < 0) return null; // declined, cancelled, disputed, forfeited: shown as a badge instead
  return (
    <ol className="flex gap-1 overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <li key={s} className="min-w-[88px] flex-1">
          <div className={cn("h-1.5 rounded-full", i <= at ? "bg-brand" : "bg-paper-line")} />
          <p className={cn("mt-2 text-xs", i === at ? "font-semibold text-ink" : i < at ? "text-ink-soft" : "text-ink-faint")}>
            {t(`status.${s}` as Key)}
          </p>
        </li>
      ))}
    </ol>
  );
}

const FINISHED = ["COMPLETED", "DECLINED", "CANCELLED", "FORFEITED"];
const DANGER: LoanAction[] = ["decline", "cancel", "report_problem", "claim_deposit"];

function Actions({ loan }: { loan: LoanT }) {
  const { t } = useI18n();
  const act = useLoanAction(loan.id);
  const [open, setOpen] = useState<LoanAction | null>(null); // an action that needs a note first
  const [note, setNote] = useState("");
  const [claim, setClaim] = useState(String(loan.depositAmount));
  const [error, setError] = useState("");

  const run = async (action: LoanAction, extra: { note?: string; claimAmount?: number } = {}) => {
    setError("");
    try {
      await act.mutateAsync({ action, ...extra });
      setOpen(null);
      setNote("");
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    }
  };

  const label = (a: LoanAction) =>
    a === "confirm_handover"
      ? t(`action.confirm_handover.${loan.myRole}` as Key)
      : a === "cancel" && loan.myRole === "owner"
        ? t("action.cancel.owner")
        : t(`action.${a}` as Key);
  // the main step first, the ones that stop or dispute the loan after it
  const actions = [...loan.actions].sort((x, y) => Number(DANGER.includes(x)) - Number(DANGER.includes(y)));

  const iConfirmed = loan.myRole === "owner" ? loan.ownerHandedOver : loan.borrowerReceived;
  const handoverStage = ["ACCEPTED", "DEPOSIT_HELD"].includes(loan.status);

  if (!loan.actions.length)
    return iConfirmed && handoverStage ? (
      <p className="flex items-center gap-2 text-sm text-leaf">
        <FiCheck /> {t("loans.youConfirmed")}
      </p>
    ) : ["COMPLETED", "DECLINED", "CANCELLED", "FORFEITED"].includes(loan.status) ? null : (
      <p className="text-sm text-ink-soft">{t("loans.waitingOther")}</p>
    );

  const onlyCancel = loan.actions.length === 1 && loan.actions[0] === "cancel";
  return (
    <div className="space-y-4">
      {onlyCancel && <p className="text-sm text-ink-soft">{iConfirmed && handoverStage ? t("loans.youConfirmed") : t("loans.waitingOther")}</p>}
      {loan.actions.includes("pay_deposit") && (
        <p className="flex gap-2 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">
          <FiInfo className="mt-0.5 shrink-0" /> {t("loans.demoPay")}
        </p>
      )}
      {loan.actions.includes("confirm_handover") && <p className="text-sm text-ink-soft">{t("loans.contactHint")}</p>}
      {loan.actions.includes("accept_claim") && <p className="text-sm text-ink-soft">{t("loans.disputeHint")}</p>}
      <div className="flex flex-wrap gap-3">
        {actions.map((a) => (
          <Button
            key={a}
            variant={DANGER.includes(a) ? "danger" : a === "confirm_return" || a === "withdraw_claim" ? "success" : "primary"}
            loading={act.isPending && act.variables?.action === a}
            onClick={() => (a === "report_problem" || a === "decline" ? setOpen(a) : run(a))}
          >
            {label(a)}
          </Button>
        ))}
      </div>
      {open && (
        <div className="space-y-3 rounded-xl border border-paper-line p-4">
          {open === "report_problem" && (
            <Field label={t("loans.claimAmount")}>
              <Input inputMode="numeric" value={claim} onChange={(e) => setClaim(e.target.value.replace(/\D/g, ""))} />
            </Field>
          )}
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("loans.notePlaceholder")} />
          <div className="flex gap-3">
            <Button
              variant="danger"
              loading={act.isPending}
              onClick={() => run(open, { note, claimAmount: open === "report_problem" ? Number(claim) : undefined })}
            >
              {label(open)}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(null)}>
              {t("book.cancel")}
            </Button>
          </div>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}

function Review({ loan }: { loan: LoanT }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (loan.myReview)
    return (
      <Card className="p-6">
        <p className="font-medium text-ink">{t("loans.reviewThanks")}</p>
        <div className="mt-2">
          <Stars value={loan.myReview.rating} size={18} />
        </div>
        {loan.myReview.comment && <p className="mt-2 text-ink-soft">{loan.myReview.comment}</p>}
      </Card>
    );
  if (!loan.canReview) return null;

  const send = async () => {
    setSaving(true);
    setError("");
    try {
      await api.post(`/loans/${loan.id}/review`, { rating, comment });
      qc.invalidateQueries({ queryKey: ["loan", loan.id] });
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-4 p-6">
      <p className="font-serif text-xl font-semibold text-ink">{t("loans.reviewTitle")}</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n}`}>
            <svg width="30" height="30" viewBox="0 0 20 20" className={n <= rating ? "text-amber" : "text-paper-line"}>
              <path fill="currentColor" d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" />
            </svg>
          </button>
        ))}
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("loans.reviewPlaceholder")} maxLength={500} />
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button onClick={send} loading={saving}>
        {t("loans.reviewSend")}
      </Button>
    </Card>
  );
}

export default function LoanDetail() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const loan = useLoan(id);

  if (loan.isLoading) return <PageSpinner />;
  if (!loan.data)
    return (
      <div className="container pt-16">
        <Empty title={t("common.notFound")} />
      </div>
    );
  const l = loan.data;
  const other = l.myRole === "owner" ? l.borrower : l.owner;
  const lend = l.mode === "LEND";

  return (
    <div className="container max-w-4xl pt-8">
      <Link to={l.myRole === "owner" ? "/loans" : "/loans?tab=outgoing"} className="mb-6 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink">
        <FiArrowLeft /> {t("loans.back")}
      </Link>

      <div className="flex gap-5">
        <Link to={`/books/${l.book.id}`} className="shrink-0">
          <BookCover title={l.book.title} author={l.book.author} image={l.book.images[0]} className="h-36 w-24 rounded-lg shadow-card" />
        </Link>
        <div className="min-w-0">
          <Badge tone={statusTone(l.status)}>{t(`status.${l.status}`)}</Badge>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">{l.book.title}</h1>
          <p className="text-ink-soft">{l.book.author}</p>
          <p className="mt-2 text-sm text-ink-soft">{lend ? t(`loans.yourRole.${l.myRole}`) : t("book.giveawayLong")}</p>
        </div>
      </div>

      <div className="mt-8">
        <Steps loan={l} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {(l.actions.length > 0 || !FINISHED.includes(l.status)) && (
            <Card className="p-6">
              <Actions loan={l} />
              {l.dueAt && l.status === "ON_LOAN" && (
                <p className="mt-4 text-sm text-ink-soft">{t("loans.due", { date: date(l.dueAt, lang) })}</p>
              )}
            </Card>
          )}

          <Review loan={l} />

          <Card className="p-6">
            <h2 className="mb-4 font-semibold text-ink">{t("loans.timeline")}</h2>
            <ol className="space-y-4 border-l-2 border-paper-line pl-5">
              {l.events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand" />
                  <p className="text-ink">{t(`event.${e.type}` as Key, { name: e.actor.name })}</p>
                  {e.note && <p className="mt-1 rounded-lg bg-paper px-3 py-2 text-sm text-ink-soft">“{e.note}”</p>}
                  <p className="mt-0.5 text-xs text-ink-faint">{dateTime(e.createdAt, lang)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="space-y-6">
          {lend && (
            <Card className="p-6">
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                <FiShield className="text-amber" /> {t("loans.deposit")}
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                {money(l.depositAmount)} <span className="text-base">{t("common.soum")}</span>
              </p>
              <Badge tone={l.depositStatus === "REFUNDED" ? "leaf" : l.depositStatus === "HELD" ? "amber" : "neutral"} className="mt-2">
                {l.status === "REQUESTED" ? t("deposit.AFTER_ACCEPT") : t(`deposit.${l.depositStatus}`)}
              </Badge>
              {l.depositToOwner > 0 && (
                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-brand-dark">
                    {t(l.status === "DISPUTED" ? "loans.claimed" : "loans.toOwner", { amount: `${money(l.depositToOwner)} ${t("common.soum")}` })}
                  </p>
                  {l.depositStatus === "SPLIT" && (
                    <p className="text-leaf">
                      {t("loans.refundedPart", { amount: `${money(l.depositAmount - l.depositToOwner)} ${t("common.soum")}` })}
                    </p>
                  )}
                </div>
              )}
            </Card>
          )}
          <Link to={`/users/${other.id}`} className="flex items-center gap-3 rounded-2xl border border-paper-line bg-white p-5 hover:border-ink-faint">
            <Avatar name={other.name} url={other.avatarUrl} size={44} />
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-faint">{l.myRole === "owner" ? t("loans.borrower") : t("book.owner")}</p>
              <p className="font-semibold text-ink">{other.name}</p>
            </div>
          </Link>
        </aside>
      </div>
    </div>
  );
}
