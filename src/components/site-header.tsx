import { blogPostCounterparts, hasBlogPosts } from "@/blog/posts";
import { LEAGUES } from "@/config/leagues";
import { SOCIAL, OWNER } from "@/config/site";
import { getUefaRanking } from "@/data";
import Link from "next/link";
import { paths, tr, type Locale } from "@/i18n";
import { ConsentSettingsLink } from "./consent";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";

export async function SiteHeader({ locale }: { locale: Locale }) {
  const uefa = await getUefaRanking();
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[4.5rem]">
        <Link
          href={paths(locale).home}
          aria-label={tr(locale, "Footiqra home", "Footiqra Startseite", "Inicio de Footiqra")}
          className="text-foreground"
        >
          <Logo />
        </Link>
        <MainNav
          locale={locale}
          blog={{
            show: hasBlogPosts(),
            counterparts: blogPostCounterparts(),
            uefa: uefa !== null && !uefa.historyIncomplete,
          }}
        />
      </div>
    </header>
  );
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const p = paths(locale);
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const links: [string, string][] = [
    [p.leagues, t("Leagues", "Ligen", "Ligas")],
    [p.championsLeague, "Champions League"],
    [
      p.strongestTeam,
      t("Strongest team in Europe", "Stärkste Mannschaft Europas", "Mejor equipo de Europa"),
    ],
    [p.predictions, t("Predictions", "Prognosen", "Pronósticos")],
    [p.tableVsStrength, t("Table vs. strength", "Tabelle vs. Stärke", "Tabla vs. fuerza")],
    ...(hasBlogPosts() ? ([[p.blog, "Blog"]] as [string, string][]) : []),
    [p.methodology, t("Methodology", "Methodik", "Metodología")],
    [p.legal, t("Legal notice", "Impressum", "Aviso legal")],
    [p.privacy, t("Privacy", "Datenschutz", "Privacidad")],
  ];
  // Every page links to every calculator, so search engines find them from anywhere on the site.
  const calculators: [string, string][] = [
    ...LEAGUES.map((l): [string, string] => [p.leagueCalculator(l.slug), l.name]),
    [p.championsLeagueCalculator, "Champions League"],
  ];
  return (
    <footer className="mt-24 bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-[1fr_auto_auto] sm:gap-12 sm:px-6">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-md text-sm text-muted">
            {t(
              "Independent, data-driven power rankings for Europe's top football leagues. Not affiliated with any league or club. Club names and crests belong to their owners.",
              "Unabhängiges, datenbasiertes Power-Ranking der Top-Fußballligen Europas. Keine Verbindung zu Ligen oder Vereinen. Vereinsnamen und Wappen gehören den jeweiligen Rechteinhabern.",
              "Power ranking independiente y basado en datos de las mejores ligas de fútbol de Europa. Sin relación con ninguna liga ni club. Los nombres y escudos de los clubes pertenecen a sus propietarios.",
            )}
          </p>
          <p className="text-sm text-muted">{t("Data", "Daten", "Datos")}: football-data.org</p>
          <p className="text-sm text-muted">
            {t("A project by", "Ein Projekt von", "Un proyecto de")}{" "}
            <a href={OWNER.url} className="underline underline-offset-4 hover:text-foreground">
              {OWNER.name}
            </a>{" "}
            {t("and", "und", "y")}{" "}
            <a
              href={OWNER.business.url}
              className="underline underline-offset-4 hover:text-foreground"
            >
              {OWNER.business.name}
            </a>
          </p>
          <a
            href={SOCIAL.instagram.url}
            target="_blank"
            rel="me noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-surface-strong px-4 py-2 text-sm font-semibold transition hover:bg-line"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
            </svg>
            {t("Follow on Instagram", "Auf Instagram folgen", "Seguir en Instagram")}
          </a>
        </div>
        <nav aria-labelledby="footer-calculators" className="text-sm">
          <p id="footer-calculators" className="mb-3 font-semibold">
            <Link href={p.tableCalculator} className="hover:underline">
              {t("Table calculator", "Tabellenrechner", "Calculadora de clasificación")}
            </Link>
          </p>
          <ul className="space-y-2">
            {calculators.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-muted hover:text-foreground">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="space-y-2 text-sm">
          {links.map(([href, label]) => (
            <li key={href}>
              <Link href={href} className="text-muted hover:text-foreground">
                {label}
              </Link>
            </li>
          ))}
          <li>
            <ConsentSettingsLink locale={locale} />
          </li>
        </ul>
      </div>
    </footer>
  );
}
