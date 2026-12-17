import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { FiBookOpen, FiHeart, FiInbox, FiLogOut, FiMenu, FiPlus, FiUser, FiX } from "react-icons/fi";
import { useAuth } from "@/auth/Auth";
import { usePendingCount } from "@/api/hooks";
import { useI18n } from "@/i18n/I18n";
import type { Lang } from "@/i18n/dict";
import { cn } from "@/lib/format";
import { LinkButton, PageSpinner } from "./ui";
import { Logo } from "./Logo";

function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <div className="flex rounded-full border border-paper-line bg-white p-0.5 text-xs font-medium">
      {(["uz", "ru", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={cn("rounded-full px-2.5 py-1 uppercase", lang === l ? "bg-ink text-white" : "text-ink-soft hover:text-ink")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Header() {
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  const pending = usePendingCount(!!user);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  const link = ({ isActive }: { isActive: boolean }) =>
    cn("flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-medium transition", isActive ? "text-brand" : "text-ink-soft hover:text-ink");

  const nav = (
    <>
      <NavLink to="/books" className={link}>
        <FiBookOpen /> {t("nav.browse")}
      </NavLink>
      {user && (
        <>
          <NavLink to="/loans" className={link}>
            <FiInbox /> {t("nav.loans")}
            {!!pending.data?.count && (
              <span className="rounded-full bg-brand px-1.5 text-xs font-semibold text-white">{pending.data.count}</span>
            )}
          </NavLink>
          <NavLink to="/shelf" className={link}>
            <FiBookOpen /> {t("nav.shelf")}
          </NavLink>
          <NavLink to="/favourites" className={link}>
            <FiHeart /> {t("nav.favourites")}
          </NavLink>
        </>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-paper-line bg-paper/90 backdrop-blur">
      <div className="container flex h-16 items-center gap-4">
        <Link to="/" className="shrink-0">
          <Logo className="h-8 w-auto" />
        </Link>
        <nav className="hidden items-center xl:flex">{nav}</nav>
        <div className="ml-auto flex items-center gap-3">
          <LangSwitch />
          <LinkButton to="/share" size="sm" className="hidden sm:inline-flex">
            <FiPlus /> {t("nav.share")}
          </LinkButton>
          {user ? (
            <div className="hidden items-center gap-1 xl:flex">
              <NavLink to="/profile" className={link} title={t("nav.profile")}>
                <FiUser /> <span className="max-w-[120px] truncate">{user.name}</span>
              </NavLink>
              <button onClick={signOut} className="rounded-lg p-2 text-ink-soft hover:text-ink" title={t("nav.signOut")}>
                <FiLogOut />
              </button>
            </div>
          ) : (
            <LinkButton to="/signin" variant="secondary" size="sm" className="hidden xl:inline-flex">
              {t("nav.signIn")}
            </LinkButton>
          )}
          <button className="rounded-lg p-2 xl:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="container flex flex-col gap-1 border-t border-paper-line py-3 xl:hidden">
          {nav}
          <NavLink to="/share" className={link}>
            <FiPlus /> {t("nav.share")}
          </NavLink>
          {user ? (
            <>
              <NavLink to="/profile" className={link}>
                <FiUser /> {t("nav.profile")}
              </NavLink>
              <button onClick={signOut} className={link({ isActive: false })}>
                <FiLogOut /> {t("nav.signOut")}
              </button>
            </>
          ) : (
            <NavLink to="/signin" className={link}>
              <FiUser /> {t("nav.signIn")}
            </NavLink>
          )}
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-24 border-t border-paper-line bg-ink text-white/80">
      <div className="container flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-serif text-xl text-white">KitobOL</p>
          <p className="mt-1 text-sm">{t("footer.tagline")}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link to="/books" className="hover:text-white">{t("nav.browse")}</Link>
          <Link to="/share" className="hover:text-white">{t("nav.share")}</Link>
          <Link to="/#how" className="hover:text-white">{t("nav.how")}</Link>
        </nav>
        <p className="text-xs text-white/50">© {new Date().getFullYear()} {t("footer.rights")}</p>
      </div>
    </footer>
  );
}

export function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

/** Sends guests to the sign-in page and brings them back afterwards. */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return <Outlet />;
}

export function PageTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 pt-10">
      <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{children}</h1>
      {aside}
    </div>
  );
}
