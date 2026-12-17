// Pages about the signed-in reader: shelf, saved books, profile, and public profiles.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiEdit2, FiEye, FiEyeOff, FiPlus, FiTrash2 } from "react-icons/fi";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import { useBooks, useCities, useFavourites, useUser } from "@/api/hooks";
import { useAuth } from "@/auth/Auth";
import { BookCard, BookGrid } from "@/components/BookCard";
import { PageTitle } from "@/components/Layout";
import { Avatar, Button, Card, Empty, ErrorNote, Field, Input, LinkButton, PageSpinner, Select, Stars, Textarea } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { date } from "@/lib/format";

export function Shelf() {
  const { t } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const books = useBooks({ owner: user!.id, all: "1", limit: 60 });
  const [error, setError] = useState("");

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["books"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
  };
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      refresh();
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    }
  };

  return (
    <div className="container">
      <PageTitle
        aside={
          <LinkButton to="/share">
            <FiPlus /> {t("nav.share")}
          </LinkButton>
        }
      >
        {t("shelf.title")}
      </PageTitle>
      {error && <div className="mb-6"><ErrorNote>{error}</ErrorNote></div>}
      {books.isLoading ? (
        <PageSpinner />
      ) : !books.data?.items.length ? (
        <Empty title={t("shelf.empty")} action={<LinkButton to="/share">{t("nav.share")}</LinkButton>} />
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {books.data.items.map((b) => {
            const idle = b.status === "AVAILABLE" || b.status === "HIDDEN";
            return (
              <div key={b.id} className={b.status === "HIDDEN" ? "opacity-60" : ""}>
                <BookCard book={b} showStatus />
                {idle && (
                  <div className="mt-2 flex gap-1">
                    <Link to={`/books/${b.id}/edit`} className="rounded-lg p-2 text-ink-soft hover:bg-black/5 hover:text-ink" title={t("book.edit")}>
                      <FiEdit2 />
                    </Link>
                    <button
                      className="rounded-lg p-2 text-ink-soft hover:bg-black/5 hover:text-ink"
                      title={b.status === "HIDDEN" ? t("shelf.show") : t("shelf.hide")}
                      onClick={() => run(() => api.patch(`/books/${b.id}/visibility`, { hidden: b.status !== "HIDDEN" }))}
                    >
                      {b.status === "HIDDEN" ? <FiEye /> : <FiEyeOff />}
                    </button>
                    <button
                      className="rounded-lg p-2 text-ink-soft hover:bg-brand-soft hover:text-brand"
                      title={t("shelf.delete")}
                      onClick={() => confirm(t("shelf.confirmDelete")) && run(() => api.delete(`/books/${b.id}`))}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Favourites() {
  const { t } = useI18n();
  const favs = useFavourites();
  return (
    <div className="container">
      <PageTitle>{t("fav.title")}</PageTitle>
      {favs.isLoading ? (
        <PageSpinner />
      ) : !favs.data?.length ? (
        <Empty title={t("fav.empty")} action={<LinkButton to="/books">{t("nav.browse")}</LinkButton>} />
      ) : (
        <BookGrid books={favs.data} showStatus />
      )}
    </div>
  );
}

export function Profile() {
  const { t, pick } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const cities = useCities();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [cityId, setCityId] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setBio(user.bio);
    setCityId(user.city ? String(user.city.id) : "");
  }, [user]);

  const save = async () => {
    setState("saving");
    setError("");
    try {
      await api.patch("/me", { name, bio, cityId: cityId ? Number(cityId) : null });
      await qc.invalidateQueries({ queryKey: ["me"] });
      setState("saved");
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
      setState("idle");
    }
  };

  return (
    <div className="container max-w-xl">
      <PageTitle>{t("profile.title")}</PageTitle>
      <Card className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          <Avatar name={name || "?"} url={user?.avatarUrl} size={56} />
          <p className="text-sm text-ink-soft">{user?.email ?? user?.phone}</p>
        </div>
        <Field label={t("profile.name")}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("profile.city")}>
          <Select value={cityId} onChange={(e) => setCityId(e.target.value)}>
            <option value="">{t("share.choose")}</option>
            {cities.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {pick(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("profile.bio")}>
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex items-center gap-4">
          <Button onClick={save} loading={state === "saving"}>
            {state === "saved" ? t("profile.saved") : t("profile.save")}
          </Button>
          {user && (
            <Link to={`/users/${user.id}`} className="text-sm text-brand hover:underline">
              {t("profile.public")}
            </Link>
          )}
        </div>
      </Card>
      <ChangePassword />
    </div>
  );
}

function ChangePassword() {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("saving");
    setError("");
    try {
      await api.post("/me/password", { current, next });
      setCurrent("");
      setNext("");
      setState("saved");
    } catch (err) {
      setError(errorMessage(err, t("common.error")));
      setState("idle");
    }
  };

  return (
    <Card className="mt-6 p-6">
      <form onSubmit={save} className="space-y-5">
        <h2 className="font-semibold text-ink">{t("profile.passwordTitle")}</h2>
        <Field label={t("profile.currentPassword")}>
          <Input required type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label={t("profile.newPassword")} hint={t("auth.passwordHint")}>
          <Input required minLength={8} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" variant="secondary" loading={state === "saving"}>
          {state === "saved" ? t("profile.passwordSaved") : t("profile.save")}
        </Button>
      </form>
    </Card>
  );
}

export function UserPage() {
  const { id } = useParams();
  const { t, lang, pick } = useI18n();
  const u = useUser(id);
  const books = useBooks({ owner: id, limit: 30 });
  if (u.isLoading) return <PageSpinner />;
  if (!u.data)
    return (
      <div className="container pt-16">
        <Empty title={t("common.notFound")} />
      </div>
    );
  const p = u.data;
  return (
    <div className="container">
      <div className="flex flex-wrap items-center gap-5 pt-10">
        <Avatar name={p.name} url={p.avatarUrl} size={80} />
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">{p.name}</h1>
          <p className="text-sm text-ink-soft">
            {[pick(p.city?.name), t("user.joined", { date: date(p.joinedAt, lang) })].filter(Boolean).join(" · ")}
          </p>
          {p.rating.count > 0 ? (
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
              <Stars value={p.rating.average ?? 0} size={16} />
              {t("user.rating", { avg: (p.rating.average ?? 0).toFixed(1), n: p.rating.count })}
            </p>
          ) : (
            <p className="mt-1 text-sm text-ink-faint">{t("book.noReviews")}</p>
          )}
        </div>
        <dl className="ml-auto flex gap-8">
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-faint">{t("user.shared")}</dt>
            <dd className="font-serif text-2xl font-semibold text-ink">{p.booksShared}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-faint">{t("user.borrowed")}</dt>
            <dd className="font-serif text-2xl font-semibold text-ink">{p.booksBorrowed}</dd>
          </div>
        </dl>
      </div>
      {p.bio && <p className="mt-6 max-w-2xl leading-relaxed text-ink">{p.bio}</p>}

      <h2 className="mb-6 mt-12 font-serif text-2xl font-semibold text-ink">{t("user.books", { name: p.name })}</h2>
      {books.data?.items.length ? <BookGrid books={books.data.items} /> : <Empty title={t("shelf.empty")} />}

      {p.reviews.length > 0 && (
        <>
          <h2 className="mb-6 mt-12 font-serif text-2xl font-semibold text-ink">{t("user.reviews")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {p.reviews.map((r) => (
              <Card key={r.id} className="p-5">
                <div className="flex items-center justify-between">
                  <Link to={`/users/${r.author.id}`} className="font-medium text-ink hover:text-brand">
                    {r.author.name}
                  </Link>
                  <Stars value={r.rating} />
                </div>
                {r.comment && <p className="mt-2 text-ink-soft">{r.comment}</p>}
                <p className="mt-2 text-xs text-ink-faint">{date(r.createdAt, lang)}</p>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
