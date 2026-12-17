import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import { useBooks, useCategories, useCities, useDistricts, type BookFilters } from "@/api/hooks";
import { BookGrid } from "@/components/BookCard";
import { PageTitle } from "@/components/Layout";
import { Button, Empty, Field, Input, PageSpinner, Select } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";

const PAGE = 20;

export default function Browse() {
  const { t, pick } = useI18n();
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const cities = useCities();
  const cityId = params.get("city") ? Number(params.get("city")) : undefined;
  const districts = useDistricts(cityId);
  const page = Number(params.get("page") ?? 1);

  const filters: BookFilters = {
    q: params.get("q") || undefined,
    category: params.get("category") ? Number(params.get("category")) : undefined,
    language: params.get("language") || undefined,
    city: cityId,
    district: params.get("district") ? Number(params.get("district")) : undefined,
    mode: params.get("mode") || undefined,
    sort: params.get("sort") || undefined,
    limit: PAGE,
    offset: (page - 1) * PAGE,
  };
  const books = useBooks(filters);

  // search box updates the address bar after a short pause
  const [q, setQ] = useState(filters.q ?? "");
  useEffect(() => {
    const id = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) set("q", q);
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "city") next.delete("district");
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  }

  const total = books.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const any = t("browse.any");

  return (
    <div className="container">
      <PageTitle aside={books.data && <span className="text-ink-soft">{t("browse.results", { n: total })}</span>}>
        {t("browse.title")}
      </PageTitle>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3.5 top-3.5 text-ink-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("browse.search")} className="pl-10" />
          </div>
          <Field label={t("browse.type")}>
            <Select value={params.get("mode") ?? ""} onChange={(e) => set("mode", e.target.value)}>
              <option value="">{any}</option>
              <option value="LEND">{t("book.lendLong")}</option>
              <option value="GIVEAWAY">{t("book.giveawayLong")}</option>
            </Select>
          </Field>
          <Field label={t("browse.category")}>
            <Select value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
              <option value="">{any}</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {pick(c.name)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("browse.language")}>
            <Select value={params.get("language") ?? ""} onChange={(e) => set("language", e.target.value)}>
              <option value="">{any}</option>
              {(["uz", "ru", "en", "other"] as const).map((l) => (
                <option key={l} value={l}>
                  {t(`book.lang.${l}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("browse.region")}>
            <Select value={params.get("city") ?? ""} onChange={(e) => set("city", e.target.value)}>
              <option value="">{any}</option>
              {cities.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {pick(c.name)}
                </option>
              ))}
            </Select>
          </Field>
          {!!districts.data?.length && (
            <Field label={t("browse.district")}>
              <Select value={params.get("district") ?? ""} onChange={(e) => set("district", e.target.value)}>
                <option value="">{any}</option>
                {districts.data.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pick(d.name)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t("browse.sort")}>
            <Select value={params.get("sort") ?? ""} onChange={(e) => set("sort", e.target.value)}>
              <option value="">{t("browse.sortNewest")}</option>
              <option value="deposit_low">{t("browse.sortDeposit")}</option>
            </Select>
          </Field>
          {[...params.keys()].length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ("");
                setParams({}, { replace: true });
              }}
            >
              {t("browse.clear")}
            </Button>
          )}
        </aside>

        <section>
          {books.isLoading ? (
            <PageSpinner />
          ) : total === 0 ? (
            <Empty title={t("browse.empty")} />
          ) : (
            <>
              <BookGrid books={books.data!.items} />
              {pages > 1 && (
                <div className="mt-12 flex items-center justify-center gap-3">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>
                    {t("browse.prev")}
                  </Button>
                  <span className="text-sm text-ink-soft">
                    {page} / {pages}
                  </span>
                  <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>
                    {t("browse.next")}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
