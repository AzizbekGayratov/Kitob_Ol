import { Link, useNavigate } from "react-router-dom";
import { FiHeart, FiMapPin } from "react-icons/fi";
import type { Book } from "@/api/types";
import { useToggleFavourite } from "@/api/hooks";
import { useAuth } from "@/auth/Auth";
import { useI18n } from "@/i18n/I18n";
import { cn, money } from "@/lib/format";
import { BookCover } from "./BookCover";
import { Badge } from "./ui";

export function ModeBadge({ book }: { book: Pick<Book, "mode" | "depositAmount"> }) {
  const { t } = useI18n();
  return book.mode === "GIVEAWAY" ? (
    <Badge tone="leaf">{t("book.giveaway")}</Badge>
  ) : (
    <Badge tone="amber">
      {t("book.deposit")} {money(book.depositAmount)} {t("common.soum")}
    </Badge>
  );
}

export function BookCard({ book, showStatus }: { book: Book; showStatus?: boolean }) {
  const { t, pick } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const fav = useToggleFavourite();

  return (
    <div className="group relative flex flex-col">
      <Link to={`/books/${book.id}`} className="block">
        <BookCover
          title={book.title}
          author={book.author}
          image={book.images[0]}
          className="aspect-[3/4] w-full rounded-xl shadow-card transition group-hover:-translate-y-1 group-hover:shadow-lg"
        />
      </Link>
      {(!user || book.owner?.id !== user.id) && (
        <button
          type="button"
          aria-label={t("book.save")}
          onClick={() => (user ? fav.mutate({ id: book.id, on: !book.isFavourite }) : nav("/signin"))}
          className="absolute right-2 top-2 rounded-full bg-white/90 p-2 shadow transition hover:scale-110"
        >
          <FiHeart className={cn("h-4 w-4", book.isFavourite ? "fill-brand text-brand" : "text-ink-soft")} />
        </button>
      )}
      <div className="mt-3 flex flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <ModeBadge book={book} />
          {showStatus && book.status !== "AVAILABLE" && <Badge>{t(`book.status.${book.status}`)}</Badge>}
        </div>
        <Link to={`/books/${book.id}`} className="line-clamp-2 font-serif text-[17px] font-semibold leading-snug text-ink hover:text-brand">
          {book.title}
        </Link>
        <p className="line-clamp-1 text-sm text-ink-soft">{book.author}</p>
        {book.city && (
          <p className="mt-auto flex items-center gap-1 pt-1 text-xs text-ink-faint">
            <FiMapPin className="h-3 w-3" />
            {book.district ? pick(book.district.name) : pick(book.city.name)}
          </p>
        )}
      </div>
    </div>
  );
}

export function BookGrid({ books, showStatus }: { books: Book[]; showStatus?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {books.map((b) => (
        <BookCard key={b.id} book={b} showStatus={showStatus} />
      ))}
    </div>
  );
}
