import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/Auth";
import { Button, Card, ErrorNote, Field, Input } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import { cn } from "@/lib/format";

/** Sign in or create an account with email or phone and a password. Free: no codes are sent. */
export default function SignIn() {
  const { t } = useI18n();
  const { user, signIn } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const [mode, setMode] = useState<"login" | "register">("login");
  const [kind, setKind] = useState<"email" | "phone">("email");
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user && !busy) return <Navigate to={next} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const who = kind === "email" ? { email: id.trim() } : { phone: id.trim() };
    try {
      const r =
        mode === "login"
          ? await api.post("/auth/login", { ...who, password })
          : await api.post("/auth/register", { ...who, password, name: name.trim() });
      await signIn(r.data);
      nav(r.data.isNew ? "/profile" : next, { replace: true });
    } catch (e) {
      setError(errorMessage(e, t("common.error")));
      setBusy(false);
    }
  }

  const tab = (value: string, active: boolean, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex-1 rounded-lg py-2 text-sm font-medium", active ? "bg-white text-ink shadow-sm" : "text-ink-soft")}
    >
      {value}
    </button>
  );

  return (
    <div className="container flex justify-center pt-16">
      <Card className="w-full max-w-md p-8">
        <h1 className="font-serif text-3xl font-semibold text-ink">{t("auth.title")}</h1>

        <div className="mt-6 flex border-b border-paper-line">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError("");
              }}
              className={cn(
                "-mb-px flex-1 border-b-2 pb-3 font-medium",
                mode === m ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink"
              )}
            >
              {m === "login" ? t("auth.signInTab") : t("auth.registerTab")}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-5">
          {mode === "register" && (
            <Field label={t("auth.name")}>
              <Input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          )}
          <div className="flex rounded-xl bg-paper p-1">
            {tab(t("auth.email"), kind === "email", () => {
              setKind("email");
              setId("");
            })}
            {tab(t("auth.phone"), kind === "phone", () => {
              setKind("phone");
              setId("+998 ");
            })}
          </div>
          <Field label={kind === "email" ? t("auth.email") : t("auth.phone")}>
            <Input
              required
              type={kind === "email" ? "email" : "tel"}
              autoComplete={kind === "email" ? "email" : "tel"}
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder={kind === "email" ? "name@example.com" : t("auth.phonePlaceholder")}
            />
          </Field>
          <Field label={t("auth.password")} hint={mode === "register" ? t("auth.passwordHint") : undefined}>
            <Input
              required
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "register" ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" loading={busy} className="w-full">
            {mode === "login" ? t("auth.submitSignIn") : t("auth.submitRegister")}
          </Button>
          {import.meta.env.DEV && mode === "login" && <p className="text-center text-xs text-ink-faint">{t("auth.demo")}</p>}
        </form>
      </Card>
    </div>
  );
}
