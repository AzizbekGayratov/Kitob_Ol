import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiCamera, FiGift, FiShield, FiX } from "react-icons/fi";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import { uploadImage, useBook, useCategories, useCities, useDistricts } from "@/api/hooks";
import type { Book, BookCondition, BookLanguage, BookMode } from "@/api/types";
import { useAuth } from "@/auth/Auth";
import { PageTitle } from "@/components/Layout";
import { Button, Card, ErrorNote, Field, Input, PageSpinner, Select, Spinner, Textarea } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { cn, money } from "@/lib/format";
import { DEPOSIT_SHARE, depositFor } from "@/lib/deposit";

type Form = {
  title: string;
  author: string;
  language: BookLanguage | "";
  categoryId: string;
  condition: BookCondition;
  description: string;
  images: string[];
  mode: BookMode;
  marketPrice: string;
  loanDays: string;
  cityId: string;
  districtId: string;
};

const empty: Form = {
  title: "",
  author: "",
  language: "",
  categoryId: "",
  condition: "GOOD",
  description: "",
  images: [],
  mode: "LEND",
  marketPrice: "",
  loanDays: "21",
  cityId: "",
  districtId: "",
};

export default function ShareBook() {
  const { id } = useParams();
  const editing = !!id;
  const { t, pick } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const existing = useBook(id);
  const categories = useCategories();
  const cities = useCities();
  const [f, setF] = useState<Form>(empty);
  const districts = useDistricts(f.cityId ? Number(f.cityId) : null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // fill the form when editing, or default the region to the reader's own
  useEffect(() => {
    const b = existing.data;
    if (b)
      setF({
        title: b.title,
        author: b.author,
        language: b.language,
        categoryId: String(b.category?.id ?? ""),
        condition: b.condition,
        description: b.description,
        images: b.images,
        mode: b.mode,
        marketPrice: b.marketPrice ? String(b.marketPrice) : "",
        loanDays: String(b.loanDays),
        cityId: String(b.city?.id ?? ""),
        districtId: String(b.district?.id ?? ""),
      });
    else if (!editing && user?.city) setF((x) => ({ ...x, cityId: x.cityId || String(user.city!.id) }));
  }, [existing.data, editing, user]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of [...files].slice(0, 6 - f.images.length)) urls.push(await uploadImage(file));
      set("images", [...f.images, ...urls]);
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      title: f.title,
      author: f.author,
      language: f.language,
      categoryId: Number(f.categoryId),
      condition: f.condition,
      description: f.description,
      images: f.images,
      mode: f.mode,
      marketPrice: Number(f.marketPrice.replace(/\s/g, "")) || 0,
      loanDays: Number(f.loanDays),
      cityId: Number(f.cityId),
      districtId: f.districtId ? Number(f.districtId) : null,
    };
    try {
      const r = editing ? await api.put<Book>(`/books/${id}`, body) : await api.post<Book>("/books", body);
      qc.invalidateQueries({ queryKey: ["books"] });
      qc.invalidateQueries({ queryKey: ["book", r.data.id] });
      qc.invalidateQueries({ queryKey: ["stats"] });
      nav(`/books/${r.data.id}`);
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    } finally {
      setSaving(false);
    }
  }

  if (editing && existing.isLoading) return <PageSpinner />;

  const modeCard = (mode: BookMode, icon: JSX.Element, title: string, hint: string) => (
    <button
      type="button"
      onClick={() => set("mode", mode)}
      className={cn(
        "flex flex-1 gap-3 rounded-xl border-2 p-4 text-left transition",
        f.mode === mode ? "border-brand bg-brand-soft/40" : "border-paper-line bg-white hover:border-ink-faint"
      )}
    >
      <span className="mt-0.5 text-xl">{icon}</span>
      <span>
        <span className="block font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{hint}</span>
      </span>
    </button>
  );

  return (
    <div className="container max-w-3xl">
      <PageTitle>{editing ? t("share.titleEdit") : t("share.titleNew")}</PageTitle>
      <form onSubmit={submit} className="space-y-6">
        <Card className="space-y-5 p-6">
          <div>
            <span className="mb-1.5 block text-sm font-medium text-ink">{t("share.photos")}</span>
            <div className="flex flex-wrap gap-3">
              {f.images.map((src) => (
                <div key={src} className="relative h-28 w-20 overflow-hidden rounded-lg">
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => set("images", f.images.filter((x) => x !== src))}
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"
                    aria-label="Remove"
                  >
                    <FiX className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {f.images.length < 6 && (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="flex h-28 w-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-paper-line text-xs text-ink-soft hover:border-brand hover:text-brand"
                >
                  {uploading ? <Spinner className="h-5 w-5" /> : <FiCamera className="h-5 w-5" />}
                  {uploading ? t("share.uploading") : t("share.addPhoto")}
                </button>
              )}
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
            </div>
            <span className="mt-1.5 block text-xs text-ink-faint">{t("share.photosHint")}</span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("share.title")}>
              <Input required value={f.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label={t("share.author")}>
              <Input required value={f.author} onChange={(e) => set("author", e.target.value)} />
            </Field>
            <Field label={t("book.category")}>
              <Select required value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">{t("share.choose")}</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pick(c.name)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("book.language")}>
              <Select required value={f.language} onChange={(e) => set("language", e.target.value as BookLanguage)}>
                <option value="">{t("share.choose")}</option>
                {(["uz", "ru", "en", "other"] as const).map((l) => (
                  <option key={l} value={l}>
                    {t(`book.lang.${l}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("book.condition")}>
              <Select value={f.condition} onChange={(e) => set("condition", e.target.value as BookCondition)}>
                {(["NEW", "GOOD", "WORN"] as const).map((c) => (
                  <option key={c} value={c}>
                    {t(`book.cond.${c}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t("share.description")} hint={t("share.descriptionHint")}>
            <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
          </Field>
        </Card>

        <Card className="space-y-5 p-6">
          <p className="font-medium text-ink">{t("share.how")}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {modeCard("LEND", <FiShield className="text-amber" />, t("book.lendLong"), t("share.lendHint"))}
            {modeCard("GIVEAWAY", <FiGift className="text-leaf" />, t("book.giveawayLong"), t("share.giveHint"))}
          </div>
          {f.mode === "LEND" && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t("share.price")} hint={t("share.priceHint")}>
                <Input required inputMode="numeric" value={f.marketPrice} onChange={(e) => set("marketPrice", e.target.value.replace(/[^\d\s]/g, ""))} placeholder="60 000" />
              </Field>
              <Field label={t("share.loanDays")}>
                <Input required type="number" min={3} max={90} value={f.loanDays} onChange={(e) => set("loanDays", e.target.value)} />
              </Field>
              <DepositPreview price={Number(f.marketPrice.replace(/\s/g, "")) || 0} condition={f.condition} />
            </div>
          )}
        </Card>

        <Card className="grid gap-5 p-6 sm:grid-cols-2">
          <Field label={t("browse.region")}>
            <Select required value={f.cityId} onChange={(e) => setF((x) => ({ ...x, cityId: e.target.value, districtId: "" }))}>
              <option value="">{t("share.choose")}</option>
              {cities.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {pick(c.name)}
                </option>
              ))}
            </Select>
          </Field>
          {!!districts.data?.length && (
            <Field label={t("browse.district")}>
              <Select value={f.districtId} onChange={(e) => set("districtId", e.target.value)}>
                <option value="">{t("share.choose")}</option>
                {districts.data.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pick(d.name)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </Card>

        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" size="lg" loading={saving} disabled={uploading}>
          {editing ? t("share.submitEdit") : t("share.submitNew")}
        </Button>
      </form>
    </div>
  );
}

/** Shows the deposit worked out from the price, and why, while the owner types. */
function DepositPreview({ price, condition }: { price: number; condition: BookCondition }) {
  const { t } = useI18n();
  const pct = Math.round(DEPOSIT_SHARE[condition] * 100);
  return (
    <div className="rounded-xl bg-amber/10 p-4 text-sm text-ink sm:col-span-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{t("share.depositIs")}</span>
        <span className="font-serif text-xl font-semibold">{price >= 5000 ? `${money(depositFor(price, condition))} so'm` : "—"}</span>
      </div>
      <p className="mt-1 text-ink-soft">{t(`share.depositWhy.${condition}` as const, { pct: String(pct) })}</p>
    </div>
  );
}
