import { Link, useSearchParams } from "react-router-dom";
import { useLoans } from "@/api/hooks";
import type { Loan } from "@/api/types";
import { BookCover } from "@/components/BookCover";
import { PageTitle } from "@/components/Layout";
import { Badge, Empty, LinkButton, PageSpinner } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { cn, date, money } from "@/lib/format";

export function statusTone(s: Loan["status"]) {
  if (["COMPLETED"].includes(s)) return "leaf" as const;
  if (["DECLINED", "CANCELLED"].includes(s)) return "neutral" as const;
  if (["DISPUTED", "FORFEITED"].includes(s)) return "brand" as const;
  return "amber" as const;
}

/** True when the loan is waiting for this user to do something. */
export const needsMe = (l: Loan) => l.actions.some((a) => a !== "cancel");

function LoanRow({ loan }: { loan: Loan }) {
  const { t, lang } = useI18n();
  const other = loan.myRole === "owner" ? loan.borrower : loan.owner;
  const overdue = loan.status === "ON_LOAN" && loan.dueAt && new Date(loan.dueAt) < new Date();
  return (
    <Link
      to={`/loans/${loan.id}`}
      className={cn(
        "flex items-center gap-4 rounded-2xl border bg-white p-4 transition hover:shadow-card",
        needsMe(loan) ? "border-brand/40" : "border-paper-line"
      )}
    >
      <BookCover title={loan.book.title} author={loan.book.author} image={loan.book.images[0]} className="h-20 w-14 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-serif text-lg font-semibold text-ink">{loan.book.title}</p>
        <p className="text-sm text-ink-soft">
          {loan.myRole === "owner" ? t("loans.from", { name: other.name }) : t("loans.to", { name: other.name })}
          {loan.mode === "LEND" && ` · ${t("book.deposit")} ${money(loan.depositAmount)} ${t("common.soum")}`}
        </p>
        {loan.dueAt && loan.status === "ON_LOAN" && (
          <p className={cn("text-xs", overdue ? "text-brand" : "text-ink-faint")}>
            {overdue ? t("loans.overdue", { date: date(loan.dueAt, lang) }) : t("loans.due", { date: date(loan.dueAt, lang) })}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <Badge tone={statusTone(loan.status)}>{t(`status.${loan.status}`)}</Badge>
        {needsMe(loan) && <span className="text-xs font-semibold text-brand">{t("loans.needsYou")}</span>}
      </div>
    </Link>
  );
}

export default function Loans() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "outgoing" ? "outgoing" : "incoming";
  const incoming = useLoans("owner");
  const outgoing = useLoans("borrower");
  const current = tab === "incoming" ? incoming : outgoing;
  const count = (l?: Loan[]) => l?.filter(needsMe).length ?? 0;

  const tabBtn = (key: "incoming" | "outgoing", label: string, n: number) => (
    <button
      onClick={() => setParams(key === "incoming" ? {} : { tab: key })}
      className={cn("flex items-center gap-2 border-b-2 px-1 pb-3 font-medium", tab === key ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink")}
    >
      {label}
      {n > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-white">{n}</span>}
    </button>
  );

  // the ones waiting for me first, then newest
  const sorted = [...(current.data ?? [])].sort((a, b) => Number(needsMe(b)) - Number(needsMe(a)));

  return (
    <div className="container max-w-3xl">
      <PageTitle>{t("loans.title")}</PageTitle>
      <div className="mb-6 flex gap-6 border-b border-paper-line">
        {tabBtn("incoming", t("loans.incoming"), count(incoming.data))}
        {tabBtn("outgoing", t("loans.outgoing"), count(outgoing.data))}
      </div>
      {current.isLoading ? (
        <PageSpinner />
      ) : !sorted.length ? (
        <Empty
          title={tab === "incoming" ? t("loans.emptyIn") : t("loans.emptyOut")}
          action={<LinkButton to={tab === "incoming" ? "/share" : "/books"}>{tab === "incoming" ? t("nav.share") : t("nav.browse")}</LinkButton>}
        />
      ) : (
        <div className="space-y-3">
          {sorted.map((l) => (
            <LoanRow key={l.id} loan={l} />
          ))}
        </div>
      )}
    </div>
  );
}
