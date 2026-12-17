import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/Auth";
import { Button, Card, ErrorNote, Field, Input } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { cn } from "@/lib/format";

export default function SignIn() {
  const { t } = useI18n();
  const { user, signIn } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const [kind, setKind] = useState<"email" | "phone">("email");
  const [target, setTarget] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user && !busy) return <Navigate to={next} replace />;

  const payload = () => (kind === "email" ? { email: target.trim() } : { phone: target.replace(/[\s()-]/g, "") });

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ devCode?: string }>("/auth/otp/send", payload());
      setDevCode(r.data.devCode ?? null);
      setSent(true);
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/auth/otp/verify", { ...payload(), code, name: name.trim() || undefined });
      await signIn(r.data);
      nav(r.data.isNew ? "/profile" : next, { replace: true });
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
      setBusy(false);
    }
  }

  return (
    <div className="container flex justify-center pt-16">
      <Card className="w-full max-w-md p-8">
        <h1 className="font-serif text-3xl font-semibold text-ink">{t("auth.title")}</h1>
        <p className="mt-2 text-ink-soft">{t("auth.lead")}</p>

        {!sent ? (
          <form onSubmit={send} className="mt-8 space-y-5">
            <div className="flex rounded-xl bg-paper p-1">
              {(["email", "phone"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKind(k);
                    setTarget("");
                  }}
                  className={cn("flex-1 rounded-lg py-2 text-sm font-medium", kind === k ? "bg-white text-ink shadow-sm" : "text-ink-soft")}
                >
                  {t(`auth.${k}`)}
                </button>
              ))}
            </div>
            <Field label={t(`auth.${kind}`)}>
              <Input
                required
                autoFocus
                type={kind === "email" ? "email" : "tel"}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder={kind === "email" ? "name@example.com" : t("auth.phonePlaceholder")}
              />
            </Field>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Button type="submit" loading={busy} className="w-full">
              {t("auth.sendCode")}
            </Button>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-8 space-y-5">
            <p className="text-sm text-ink-soft">{t("auth.codeSent", { target })}</p>
            {devCode && <p className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">{t("auth.devCode", { code: devCode })}</p>}
            <Field label={t("auth.code")}>
              <Input
                required
                autoFocus
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="text-center text-2xl tracking-[0.5em]"
              />
            </Field>
            <Field label={t("auth.name")}>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Button type="submit" loading={busy} className="w-full">
              {t("auth.verify")}
            </Button>
            <button type="button" onClick={() => setSent(false)} className="w-full text-sm text-ink-soft hover:text-ink">
              {t("auth.change")}
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}
