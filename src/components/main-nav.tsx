"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LEAGUES } from "@/config/leagues";
import { counterpart, country, paths, spanishPath, tr, type Locale } from "@/i18n";

interface NavLink {
  href: string;
  label: string;
  hint?: string;
}

interface NavItem {
  label: string;
  href: string;
  match: (path: string) => boolean;
  /** Dropdown groups; items without children are plain links. */
  groups?: { title: string; links: NavLink[] }[];
}

/** Blog state from the server: whether to show the link, and which posts exist in both languages. */
export interface BlogNav {
  show: boolean;
  /** Blog post path -> path of the same post in the other language. */
  counterparts: Record<string, string>;
  /** Show the UEFA five-year ranking (only once its earlier seasons are complete). */
  uefa?: boolean;
}

/** Last path segment of league calculator and league prediction pages, per language. */
const CALC_SEG: Record<Locale, string> = {
  en: "table-calculator",
  de: "tabellenrechner",
  es: "calculadora",
};
const PREDICTIONS_SEG: Record<Locale, string> = {
  en: "predictions",
  de: "prognosen",
  es: "pronosticos",
};

function buildNav(locale: Locale, blog: BlogNav): NavItem[] {
  const p = paths(locale);
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const leaguesPrefix = p.leagues;
  const isProjection = (path: string) =>
    path.endsWith(`/${locale === "de" ? "tabellenprognose" : "projection"}/`) ||
    (path.startsWith(leaguesPrefix) && path.endsWith(`/${PREDICTIONS_SEG[locale]}/`));
  return [
    {
      label: "Ranking",
      href: p.home,
      match: (path) => path === p.home || path === p.home.slice(0, -1),
    },
    {
      label: t("Predictions", "Prognosen", "Pronósticos"),
      href: p.predictions,
      match: (path) =>
        path.startsWith(p.predictions) ||
        path.startsWith(p.topMatches) ||
        path.startsWith(p.titleRace) ||
        path.startsWith(p.tableCalculator) ||
        path.endsWith(`/${CALC_SEG[locale]}/`) ||
        path.startsWith(p.match("").slice(0, -1)) ||
        isProjection(path),
      groups: [
        {
          title: t("Overview", "Überblick", "Resumen"),
          links: [
            {
              href: p.predictions,
              label: t("Next 7 days", "Nächste 7 Tage", "Próximos 7 días"),
              hint: t(
                "Win, draw and loss chances",
                "Sieg-, Remis- und Niederlagenchancen",
                "Probabilidades de victoria, empate y derrota",
              ),
            },
            {
              href: p.topMatches,
              label: t("Top matches", "Topspiele", "Partidos destacados"),
              hint: t(
                "The biggest games of the week",
                "Die größten Spiele der Woche",
                "Los partidos más grandes de la semana",
              ),
            },
            {
              href: p.titleRace,
              label: t("Title race", "Titelrennen", "Carrera por el título"),
              hint: t(
                "How title chances changed",
                "Meisterchancen im Verlauf",
                "Cómo han cambiado las opciones al título",
              ),
            },
            {
              href: p.tableCalculator,
              label: t("Table calculator", "Tabellenrechner", "Calculadora de clasificación"),
              hint: t(
                "Enter your own results",
                "Eigene Ergebnisse eintragen",
                "Introduce tus propios resultados",
              ),
            },
          ],
        },
        {
          title: t("Matchday predictions", "Spieltipps", "Pronósticos por jornada"),
          links: LEAGUES.map((l) => ({ href: p.leaguePredictions(l.slug), label: l.name })),
        },
        {
          title: t(
            "Predicted final tables",
            "Tabellenprognosen",
            "Clasificaciones finales previstas",
          ),
          links: LEAGUES.map((l) => ({ href: p.projection(l.slug), label: l.name })),
        },
      ],
    },
    {
      label: t("Leagues", "Ligen", "Ligas"),
      href: p.leagues,
      match: (path) =>
        (path.startsWith(leaguesPrefix) &&
          !isProjection(path) &&
          !path.endsWith(`/${CALC_SEG[locale]}/`)) ||
        path.startsWith(p.championsLeague) ||
        path.startsWith(p.strongestTeam) ||
        path.startsWith(p.uefaRanking) ||
        path.startsWith(p.scorers),
      groups: [
        {
          title: t("Leagues", "Ligen", "Ligas"),
          links: LEAGUES.map((l) => ({
            href: p.league(l.slug),
            label: l.name,
            hint: country(locale, l.country),
          })),
        },
        {
          title: t("Europe", "Europa", "Europa"),
          links: [
            {
              href: p.strongestTeam,
              label: t(
                "Strongest team in Europe",
                "Stärkste Mannschaft Europas",
                "Mejor equipo de Europa",
              ),
              hint: t("Number one since 2024", "Nummer 1 seit 2024", "Número 1 desde 2024"),
            },
            { href: p.championsLeague, label: "Champions League" },
            {
              href: p.scorers,
              label: t("Top scorers", "Torjäger", "Máximos goleadores"),
              hint: t("Top 100 of every league", "Top 100 jeder Liga", "Top 100 de cada liga"),
            },
            {
              href: p.scorerIndex,
              label: t(
                "Scorer power ranking",
                "Torjäger-Power-Ranking",
                "Power ranking de goleadores",
              ),
              hint: t(
                "Europe's best scorers on one scale",
                "Europas beste Torjäger auf einer Skala",
                "Los mejores goleadores de Europa en una escala",
              ),
            },
            ...(blog.uefa
              ? [
                  {
                    href: p.uefaRanking,
                    label: t("UEFA 5-year ranking", "5-Jahres-Wertung", "Ranking UEFA de 5 años"),
                    hint: t("Country coefficients", "Länderkoeffizienten", "Coeficientes por país"),
                  },
                ]
              : []),
            {
              href: p.leagues,
              label: t("All leagues", "Alle Ligen", "Todas las ligas"),
              hint: t(
                "Overview and league strength",
                "Übersicht und Ligastärke",
                "Resumen y fuerza de las ligas",
              ),
            },
          ],
        },
      ],
    },
    {
      label: t("Table vs. strength", "Tabelle vs. Stärke", "Tabla vs. fuerza"),
      href: p.tableVsStrength,
      match: (path) => path.startsWith(p.tableVsStrength),
    },
    ...(blog.show
      ? [
          {
            label: "Blog",
            href: p.blog,
            match: (path: string) => path.startsWith(p.blog),
          },
        ]
      : []),
    {
      label: t("Methodology", "Methodik", "Metodología"),
      href: p.methodology,
      match: (path) => path.startsWith(p.methodology),
    },
  ];
}

/**
 * Links to the same page in the other languages. Blog posts without a translation
 * link to the other language's blog overview instead. Spanish only shows where
 * a Spanish version of the page exists.
 */
function LanguageSwitch({
  locale,
  pathname,
  postCounterparts,
  className = "",
}: {
  locale: Locale;
  pathname: string;
  postCounterparts: Record<string, string>;
  className?: string;
}) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const targets = (["en", "de", "es"] as const).filter((l) => l !== locale);
  const links = targets.flatMap((other): { other: Locale; href: string }[] => {
    if (other === "es") {
      const en = locale === "en" ? path : counterpart(path, "en");
      const es = spanishPath(en);
      return es ? [{ other, href: es }] : [];
    }
    const isPost =
      locale !== "es" && path.startsWith(paths(locale).blog) && path !== paths(locale).blog;
    // German posts can have their own slug, so posts use the explicit mapping.
    const href = isPost
      ? (postCounterparts[path] ?? paths(other).blog)
      : counterpart(pathname, other);
    return [{ other, href }];
  });
  const label: Record<Locale, string> = {
    en: "English version",
    de: "Deutsche Version",
    es: "Versión en español",
  };
  return (
    <>
      {links.map(({ other, href }) => (
        <a
          key={other}
          href={href}
          hrefLang={other}
          lang={other}
          className={className}
          aria-label={label[other]}
        >
          {other.toUpperCase()}
        </a>
      ))}
    </>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
    >
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function pillClass(active: boolean): string {
  return `flex items-center gap-1.5 rounded-full px-4 py-2 whitespace-nowrap transition ${
    active
      ? "bg-foreground text-inverse shadow-sm"
      : "text-muted hover:bg-background hover:text-foreground"
  }`;
}

/**
 * Main navigation.
 * Desktop: pill bar; "Predictions" and "Leagues" open a dropdown on click,
 * hover or keyboard. Phones: a menu button opens a full-width panel.
 * All links are always in the HTML (hidden with CSS), so crawlers see them.
 */
export function MainNav({ locale, blog }: { locale: Locale; blog: BlogNav }) {
  const pathname = usePathname() ?? "/";
  const NAV = buildNav(locale, blog);
  const [open, setOpen] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Mobile accordion: the section of the current page starts open.
  const activeSection = NAV.find((item) => item.groups && item.match(pathname))?.label ?? null;
  const [mobileSection, setMobileSection] = useState<string | null>(activeSection);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close menus after navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
    setMobileOpen(false);
    setMobileSection(activeSection);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setMobileOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  // Keep the page from scrolling behind the open mobile menu.
  useEffect(() => {
    document.documentElement.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [mobileOpen]);

  const hoverOpen = (label: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(label);
  };
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 120);
  };

  return (
    <div ref={rootRef}>
      {/* Desktop */}
      <div className="hidden items-center gap-2 lg:flex">
        <nav aria-label={tr(locale, "Main", "Hauptnavigation", "Principal")}>
          <ul className="flex items-center gap-1 rounded-full bg-surface p-1 text-sm font-semibold">
            {NAV.map((item) => {
              const active = item.match(pathname);
              if (!item.groups) {
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={pillClass(active)}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              }
              const isOpen = open === item.label;
              const panelId = `nav-${item.label.toLowerCase()}`;
              return (
                <li
                  key={item.label}
                  className="relative"
                  onMouseEnter={() => hoverOpen(item.label)}
                  onMouseLeave={hoverClose}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : item.label)}
                    className={pillClass(active)}
                  >
                    {item.label}
                    <Chevron open={isOpen} />
                  </button>
                  <div
                    id={panelId}
                    className={`absolute top-full right-0 z-30 pt-2 ${isOpen ? "block" : "hidden"}`}
                  >
                    <div
                      className={`grid ${item.groups.length > 2 ? "w-[42rem] grid-cols-3" : "w-[30rem] grid-cols-2"} gap-6 rounded-3xl border border-line/70 bg-background p-5 shadow-xl shadow-black/5`}
                    >
                      {item.groups.map((group) => (
                        <div key={group.title}>
                          <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted uppercase">
                            {group.title}
                          </p>
                          <ul className="space-y-0.5">
                            {group.links.map((link) => (
                              <li key={link.href}>
                                <Link
                                  href={link.href}
                                  aria-current={pathname === link.href ? "page" : undefined}
                                  className={`block rounded-2xl px-3 py-2 transition hover:bg-surface ${
                                    pathname === link.href ? "bg-surface" : ""
                                  }`}
                                >
                                  <span className="block font-semibold text-foreground">
                                    {link.label}
                                  </span>
                                  {link.hint && (
                                    <span className="block text-xs font-medium text-muted">
                                      {link.hint}
                                    </span>
                                  )}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>
        <LanguageSwitch
          locale={locale}
          pathname={pathname}
          postCounterparts={blog.counterparts}
          className="rounded-full bg-surface px-3.5 py-2 text-sm font-semibold text-muted transition hover:bg-foreground hover:text-inverse"
        />
      </div>

      {/* Phones and tablets */}
      <div className="flex items-center gap-2 lg:hidden">
        <LanguageSwitch
          locale={locale}
          pathname={pathname}
          postCounterparts={blog.counterparts}
          className="rounded-full bg-surface px-3.5 py-2 text-sm font-semibold text-muted"
        />
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4">
            {mobileOpen ? (
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            )}
          </svg>
          {tr(locale, "Menu", "Menü", "Menú")}
        </button>
        <nav
          id="mobile-nav"
          aria-label={tr(locale, "Main", "Hauptnavigation", "Principal")}
          className={`absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-b border-line/70 bg-background px-5 pt-1 pb-6 shadow-xl shadow-black/5 sm:px-6 ${
            mobileOpen ? "block" : "hidden"
          }`}
        >
          <ul className="divide-y divide-line/70">
            {NAV.map((item) => {
              const active = item.match(pathname);
              if (!item.groups) {
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className="flex items-center justify-between px-1 py-4 font-display text-xl font-extrabold tracking-[-0.02em]"
                    >
                      {item.label}
                      {active && <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />}
                    </Link>
                  </li>
                );
              }
              const expanded = mobileSection === item.label;
              const panelId = `mobile-${item.label.toLowerCase().replace(/[^a-z]/g, "")}`;
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setMobileSection(expanded ? null : item.label)}
                    className="flex w-full items-center justify-between px-1 py-4 text-left font-display text-xl font-extrabold tracking-[-0.02em]"
                  >
                    <span className="flex items-center gap-2">
                      {item.label}
                      {active && <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface">
                      <Chevron open={expanded} />
                    </span>
                  </button>
                  <div id={panelId} className={`space-y-5 pb-5 ${expanded ? "block" : "hidden"}`}>
                    {item.groups.map((group) => {
                      const compact = group.links.length > 3;
                      return (
                        <div key={group.title}>
                          <p className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">
                            {group.title}
                          </p>
                          <ul className={compact ? "grid grid-cols-2 gap-2" : "space-y-2"}>
                            {group.links.map((link) => {
                              const current = pathname === link.href;
                              return (
                                <li key={link.href}>
                                  <Link
                                    href={link.href}
                                    aria-current={current ? "page" : undefined}
                                    className={`block rounded-2xl px-4 py-3 transition ${
                                      current ? "bg-foreground text-inverse" : "bg-surface"
                                    }`}
                                  >
                                    <span className="block text-[15px] font-semibold">
                                      {link.label}
                                    </span>
                                    {link.hint && (
                                      <span
                                        className={`block text-xs ${current ? "opacity-70" : "text-muted"}`}
                                      >
                                        {link.hint}
                                      </span>
                                    )}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
