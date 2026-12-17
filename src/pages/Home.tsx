import { FiArrowRight, FiBookOpen, FiGift, FiRefreshCw, FiShield, FiUsers } from "react-icons/fi";
import { Link } from "react-router-dom";
import hero from "@/assets/heroPng.png";
import { useBooks, useStats } from "@/api/hooks";
import { BookGrid } from "@/components/BookCard";
import { LinkButton } from "@/components/ui";
import { useI18n } from "@/i18n/I18n";
import type { Key } from "@/i18n/dict";

export default function Home() {
  const { t } = useI18n();
  const stats = useStats();
  const recent = useBooks({ limit: 8 });
  const free = useBooks({ mode: "GIVEAWAY", limit: 4 });

  const steps: { icon: JSX.Element; title: Key; text: Key }[] = [
    { icon: <FiBookOpen />, title: "home.step1Title", text: "home.step1Text" },
    { icon: <FiUsers />, title: "home.step2Title", text: "home.step2Text" },
    { icon: <FiRefreshCw />, title: "home.step3Title", text: "home.step3Text" },
    { icon: <FiShield />, title: "home.step4Title", text: "home.step4Text" },
  ];

  return (
    <>
      {/* hero */}
      <section className="container grid items-center gap-10 pb-12 pt-12 md:grid-cols-[1.15fr_1fr] md:pt-20">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-brand">{t("home.kicker")}</p>
          <h1 className="font-serif text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">{t("home.title")}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">{t("home.lead")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/books" size="lg">
              {t("home.ctaBrowse")} <FiArrowRight />
            </LinkButton>
            <LinkButton to="/share" size="lg" variant="secondary">
              {t("home.ctaShare")}
            </LinkButton>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-md">
          <div className="absolute inset-6 -z-10 rounded-full bg-brand-soft blur-2xl" />
          <img src={hero} alt="" className="w-full" />
        </div>
      </section>

      {/* numbers */}
      {stats.data && (
        <section className="container">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-paper-line bg-paper-line sm:grid-cols-4">
            {[
              [stats.data.books, "home.statBooks"],
              [stats.data.readers, "home.statReaders"],
              [stats.data.completedLoans, "home.statLoans"],
              [stats.data.givenAway, "home.statGiven"],
            ].map(([n, label]) => (
              <div key={label} className="bg-white px-6 py-5">
                <dt className="font-serif text-3xl font-semibold text-ink">{n}</dt>
                <dd className="mt-1 text-sm text-ink-soft">{t(label as Key)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* recent books */}
      <section className="container mt-20">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-serif text-3xl font-semibold text-ink">{t("home.recentTitle")}</h2>
          <Link to="/books" className="flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            {t("home.seeAll")} <FiArrowRight />
          </Link>
        </div>
        {recent.data && <BookGrid books={recent.data.items} />}
      </section>

      {/* how it works */}
      <section id="how" className="mt-24 scroll-mt-20 bg-white py-20">
        <div className="container">
          <h2 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t("home.howTitle")}</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-lg text-brand">{s.icon}</span>
                  <span className="font-serif text-4xl font-semibold text-paper-line">{i + 1}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink">{t(s.title)}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{t(s.text)}</p>
              </li>
            ))}
          </ol>

          <div className="mt-14 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl bg-amber-soft p-8">
              <FiShield className="h-7 w-7 text-amber" />
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">{t("home.depositTitle")}</h3>
              <p className="mt-3 leading-relaxed text-ink-soft">{t("home.depositText")}</p>
            </div>
            <div className="rounded-2xl bg-leaf-soft p-8">
              <FiGift className="h-7 w-7 text-leaf" />
              <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">{t("home.freeTitle")}</h3>
              <p className="mt-3 leading-relaxed text-ink-soft">{t("home.freeText")}</p>
              <Link to="/books?mode=GIVEAWAY" className="mt-5 inline-flex items-center gap-1 font-medium text-leaf hover:underline">
                {t("home.seeAll")} <FiArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* free books */}
      {!!free.data?.items.length && (
        <section className="container mt-20">
          <h2 className="mb-6 font-serif text-3xl font-semibold text-ink">{t("home.freeTitle")}</h2>
          <BookGrid books={free.data.items} />
        </section>
      )}

      {/* story */}
      <section className="container mt-24">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-serif text-3xl font-semibold text-ink">{t("home.storyTitle")}</h2>
          <p className="mt-5 font-serif text-xl italic leading-relaxed text-ink-soft">{t("home.storyText")}</p>
          <LinkButton to="/share" size="lg" className="mt-8">
            {t("home.ctaShare")}
          </LinkButton>
        </div>
      </section>
    </>
  );
}
