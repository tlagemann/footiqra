import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DataNotice } from "@/components/data-notice";
import { ForecastList } from "@/components/forecast-list";
import { JsonLd } from "@/components/json-ld";
import { LastUpdated } from "@/components/match-list";
import { Eyebrow, SectionHeading } from "@/components/ui";
import { getLeagueBySlug, LEAGUES } from "@/config/leagues";
import {
  getForecastRecord,
  getLastUpdated,
  getLeagueTable,
  getUpcomingForecasts,
  type MatchForecast,
} from "@/data";
import { fmtDate, fmtPercent, paths, seasonLabel, tr, type Locale } from "@/i18n";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { ogImage } from "@/og/images";

/**
 * Predictions of one league: /leagues/{slug}/predictions/ and /de/ligen/{slug}/prognosen/
 * Shows the next two matchdays, with the most likely outcome of every match as the tip.
 */

export function leaguePredictionsStaticParams() {
  return LEAGUES.map((league) => ({ league: league.slug }));
}

export interface MatchdayGroup {
  /** null when the provider has no matchday number. */
  matchday: number | null;
  forecasts: MatchForecast[];
}

/**
 * The next `count` matchdays of a league. Postponed single matches of earlier
 * rounds are kept with the round they are played in, not shown as a matchday of their own.
 */
export function nextMatchdays(
  forecasts: readonly MatchForecast[],
  leagueSlug: string,
  count = 2,
): MatchdayGroup[] {
  const own = forecasts.filter((f) => f.leagueSlug === leagueSlug);
  const byDay = new Map<number | null, MatchForecast[]>();
  for (const f of own) byDay.set(f.matchday, [...(byDay.get(f.matchday) ?? []), f]);
  const time = (f: MatchForecast) => Date.parse(f.utcDate);
  const byTime = (a: MatchForecast, b: MatchForecast) => time(a) - time(b) || a.id - b.id;
  const groups = [...byDay].map(([matchday, list]) => ({
    matchday,
    forecasts: [...list].sort(byTime),
  }));
  // A round is dated by its median kickoff, so single matches brought forward or postponed
  // (e.g. for the Spanish Supercup) do not move the whole round.
  const median = (g: MatchdayGroup) => time(g.forecasts[Math.floor((g.forecasts.length - 1) / 2)]!);
  groups.sort((a, b) => median(a) - median(b));
  const rounds = groups.filter((g) => g.forecasts.length >= 3).slice(0, count);
  if (rounds.length === 0) return groups.slice(0, count);
  const end = (r: MatchdayGroup) => Math.max(...r.forecasts.map(time));
  const lastEnd = end(rounds.at(-1)!);
  // Single matches of other rounds played within the window join the round on the same dates.
  const extra = new Map<MatchdayGroup, MatchForecast[]>();
  for (const g of groups) {
    if (rounds.includes(g)) continue;
    for (const f of g.forecasts) {
      if (time(f) > lastEnd) continue;
      const host = rounds.find((r) => time(f) <= end(r)) ?? rounds.at(-1)!;
      extra.set(host, [...(extra.get(host) ?? []), f]);
    }
  }
  for (const [host, list] of extra) host.forecasts = [...host.forecasts, ...list].sort(byTime);
  return rounds;
}

/** Outcome with the highest probability. */
export function tipOf(f: MatchForecast): "home" | "draw" | "away" {
  const p = f.probabilities;
  return p.home >= p.away
    ? p.home >= p.draw
      ? "home"
      : "draw"
    : p.away >= p.draw
      ? "away"
      : "draw";
}

function tipText(locale: Locale, f: MatchForecast): string {
  const tip = tipOf(f);
  const pct = fmtPercent(locale, f.percentages[tip]);
  if (tip === "draw") return tr(locale, `draw (${pct})`, `Remis (${pct})`, `empate (${pct})`);
  const team = tip === "home" ? f.home.name : f.away.name;
  return tr(locale, `${team} win (${pct})`, `Sieg ${team} (${pct})`, `gana ${team} (${pct})`);
}

function roundLabel(locale: Locale, matchday: number | null): string {
  return matchday === null
    ? tr(locale, "next matches", "nächste Spiele", "próximos partidos")
    : tr(locale, `matchday ${matchday}`, `${matchday}. Spieltag`, `la jornada ${matchday}`);
}

/** "all 9 matches" for a full round, "the remaining 3 matches" once part of it is played. */
function matchCount(locale: Locale, n: number, perRound: number): string {
  if (perRound > 0 && n < perRound)
    return tr(
      locale,
      `the remaining ${n} matches`,
      `die restlichen ${n} Spiele`,
      `los ${n} partidos restantes`,
    );
  return tr(locale, `all ${n} matches`, `alle ${n} Spiele`, `los ${n} partidos`);
}

/** Clearest favourite and the most even match of a round. */
function highlights(list: readonly MatchForecast[]) {
  const strength = (f: MatchForecast) => Math.max(f.probabilities.home, f.probabilities.away);
  const sorted = [...list].sort((a, b) => strength(b) - strength(a) || a.id - b.id);
  return { favourite: sorted[0], closest: sorted.at(-1) };
}

async function load(slug: string) {
  const league = getLeagueBySlug(slug);
  if (!league) return undefined;
  const [all, table] = await Promise.all([getUpcomingForecasts(), getLeagueTable(league.slug)]);
  const rounds = nextMatchdays(all, league.slug);
  const perRound = table ? Math.floor(table.rows.length / 2) : 0;
  return { league, rounds, season: table?.season ?? null, perRound };
}

export async function leaguePredictionsMetadata(locale: Locale, slug: string): Promise<Metadata> {
  const data = await load(slug);
  if (!data) return {};
  const { league, rounds, season, perRound } = data;
  const round = rounds[0];
  const s = season ? ` ${seasonLabel(season)}` : "";
  const fav = round ? highlights(round.forecasts).favourite : undefined;
  const label = round ? roundLabel(locale, round.matchday) : null;
  return pageMetadata({
    locale,
    title:
      round && round.matchday !== null
        ? tr(
            locale,
            `${league.name} predictions and tips: matchday ${round.matchday}${s}`,
            `${league.name} Prognosen: Spieltipps zum ${round.matchday}. Spieltag${s}`,
            `Pronósticos de ${league.name}: jornada ${round.matchday}${s}`,
          )
        : tr(
            locale,
            `${league.name} predictions and tips${s}`,
            `${league.name} Prognosen: Spieltipps${s}`,
            `Pronósticos de ${league.name}${s}`,
          ),
    description:
      round && fav
        ? tr(
            locale,
            `Win, draw and loss chances for ${matchCount(locale, round.forecasts.length, perRound)} of ${label} in the ${league.name}. Biggest favourite: ${fav.home.name} vs ${fav.away.name}, tip ${tipText(locale, fav)}. From the Footiqra power ratings.`,
            `Sieg-, Remis- und Niederlagenchancen für ${matchCount(locale, round.forecasts.length, perRound)} der ${league.name} am ${label}. Größter Favorit: ${fav.home.name} gegen ${fav.away.name}, Tipp ${tipText(locale, fav)}. Aus den Footiqra Power-Ratings.`,
            `Probabilidades de victoria, empate y derrota para ${matchCount(locale, round.forecasts.length, perRound)} de ${label} de ${league.name}. Gran favorito: ${fav.home.name} vs ${fav.away.name}, pronóstico ${tipText(locale, fav)}. Según el power rating de Footiqra.`,
          )
        : tr(
            locale,
            `Win, draw and loss chances for the next ${league.name} matches, from the Footiqra power ratings.`,
            `Sieg-, Remis- und Niederlagenchancen für die nächsten Spiele der ${league.name}, aus den Footiqra Power-Ratings.`,
            `Probabilidades de victoria, empate y derrota para los próximos partidos de ${league.name}, según el power rating de Footiqra.`,
          ),
    paths: {
      en: paths("en").leaguePredictions(league.slug),
      de: paths("de").leaguePredictions(league.slug),
    },
    image: ogImage.league(league.slug),
  });
}

export async function LeaguePredictionsView({ locale, slug }: { locale: Locale; slug: string }) {
  const data = await load(slug);
  if (!data) notFound();
  const { league, rounds, season, perRound } = data;
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const p = paths(locale);
  const [record, lastUpdated] = await Promise.all([getForecastRecord(), getLastUpdated()]);
  const first = rounds[0];
  const hl = first ? highlights(first.forecasts) : undefined;
  const dateRange = (list: readonly MatchForecast[]) => {
    const fmt = (iso: string) => fmtDate(locale, iso, { day: "numeric", month: "long" });
    const a = fmt(list[0]!.utcDate);
    const b = fmt(list.at(-1)!.utcDate);
    return a === b ? a : `${a} ${t("to", "bis", "al")} ${b}`;
  };

  return (
    <div className="space-y-14">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t("Home", "Startseite", "Inicio"), path: p.home },
          { name: league.name, path: p.league(league.slug) },
          {
            name: t("Predictions", "Spieltipps", "Pronósticos"),
            path: p.leaguePredictions(league.slug),
          },
        ])}
      />
      <header>
        <Eyebrow>
          <Link href={p.league(league.slug)} className="hover:underline">
            {league.name}
          </Link>
          {season ? ` · ${seasonLabel(season)}` : ""}
        </Eyebrow>
        <h1 className="mt-4 max-w-4xl font-display text-5xl leading-[0.98] font-extrabold tracking-[-0.045em] sm:text-7xl">
          {first && first.matchday !== null
            ? t(
                `${league.name} predictions: matchday ${first.matchday}`,
                `${league.name} Prognosen: Spieltipps zum ${first.matchday}. Spieltag`,
                `Pronósticos de ${league.name}: jornada ${first.matchday}`,
              )
            : t(
                `${league.name} predictions`,
                `${league.name} Prognosen`,
                `Pronósticos de ${league.name}`,
              )}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          {first && hl?.favourite && hl.closest
            ? t(
                `Our tips for ${matchCount(locale, first.forecasts.length, perRound)} of ${roundLabel(locale, first.matchday)} (${dateRange(first.forecasts)}). The biggest favourite is ${hl.favourite.home.name} vs ${hl.favourite.away.name}: tip ${tipText(locale, hl.favourite)}. The most open match is ${hl.closest.home.name} vs ${hl.closest.away.name}.`,
                `Unsere Tipps für ${matchCount(locale, first.forecasts.length, perRound)} am ${roundLabel(locale, first.matchday)} (${dateRange(first.forecasts)}). Größter Favorit ist ${hl.favourite.home.name} gegen ${hl.favourite.away.name}: Tipp ${tipText(locale, hl.favourite)}. Am offensten ist ${hl.closest.home.name} gegen ${hl.closest.away.name}.`,
                `Nuestros pronósticos para ${matchCount(locale, first.forecasts.length, perRound)} de ${roundLabel(locale, first.matchday)} (${dateRange(first.forecasts)}). El gran favorito es ${hl.favourite.home.name} vs ${hl.favourite.away.name}: pronóstico ${tipText(locale, hl.favourite)}. El partido más abierto es ${hl.closest.home.name} vs ${hl.closest.away.name}.`,
              )
            : t(
                `Win, draw and loss chances for the next ${league.name} matches.`,
                `Sieg-, Remis- und Niederlagenchancen für die nächsten Spiele der ${league.name}.`,
                `Probabilidades de victoria, empate y derrota para los próximos partidos de ${league.name}.`,
              )}
        </p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          <Link href={p.projection(league.slug)} className="hover:underline">
            {t("Predicted final table", "Tabellenprognose", "Clasificación final prevista")}{" "}
            <span aria-hidden>→</span>
          </Link>
          <Link href={p.leagueCalculator(league.slug)} className="hover:underline">
            {t("Table calculator", "Tabellenrechner", "Calculadora de clasificación")}{" "}
            <span aria-hidden>→</span>
          </Link>
          <Link href={p.league(league.slug)} className="hover:underline">
            {t(`${league.name} table`, `Tabelle ${league.name}`, `Clasificación de ${league.name}`)}{" "}
            <span aria-hidden>→</span>
          </Link>
        </p>
      </header>

      {rounds.length > 0 ? (
        rounds.map((round, i) => (
          <section key={`${round.matchday}-${i}`} aria-labelledby={`round-${i}`}>
            <SectionHeading
              id={`round-${i}`}
              title={
                round.matchday !== null
                  ? t(
                      `Matchday ${round.matchday}`,
                      `${round.matchday}. Spieltag`,
                      `Jornada ${round.matchday}`,
                    )
                  : t("Next matches", "Nächste Spiele", "Próximos partidos")
              }
              aside={<span className="text-sm text-muted">{dateRange(round.forecasts)}</span>}
            />
            <ForecastList forecasts={round.forecasts} locale={locale} showTip />
          </section>
        ))
      ) : (
        <DataNotice
          reason={t(
            "No upcoming league matches are stored right now.",
            "Aktuell sind keine anstehenden Ligaspiele gespeichert.",
            "Ahora mismo no hay próximos partidos de liga guardados.",
          )}
          locale={locale}
        />
      )}

      <section aria-labelledby="how" className="max-w-3xl space-y-3 text-muted">
        <h2
          id="how"
          className="font-display text-2xl font-extrabold tracking-[-0.02em] text-foreground"
        >
          {t("How the tips are made", "So entstehen die Tipps", "Cómo se hacen los pronósticos")}
        </h2>
        <p>
          {t(
            `Each tip is the most likely outcome from the Footiqra power ratings of both clubs plus home advantage. Every result in the ${league.name} and in European competition moves the ratings, so the tips are updated several times a day. Model estimates, not betting advice.`,
            `Jeder Tipp ist der wahrscheinlichste Ausgang laut den Footiqra Power-Ratings beider Vereine plus Heimvorteil. Jedes Ergebnis in der ${league.name} und im Europapokal verändert die Ratings, deshalb werden die Tipps mehrmals täglich aktualisiert. Modellschätzungen, keine Wettberatung.`,
            `Cada pronóstico es el resultado más probable según el power rating de Footiqra de ambos clubes más la ventaja de jugar en casa. Cada resultado de ${league.name} y de las competiciones europeas mueve los ratings, así que los pronósticos se actualizan varias veces al día. Son estimaciones de un modelo, no consejos de apuestas.`,
          )}
        </p>
        {record && (
          <p>
            {t(
              `Record this season across all leagues: the model's favourite won ${fmtPercent(locale, Math.round(record.hitRate * 100))} of ${record.matches} matches.`,
              `Bilanz dieser Saison über alle Ligen: Der Favorit des Modells gewann ${fmtPercent(locale, Math.round(record.hitRate * 100))} von ${record.matches} Spielen.`,
              `Balance de esta temporada en todas las ligas: el favorito del modelo ganó ${fmtPercent(locale, Math.round(record.hitRate * 100))} de ${record.matches} partidos.`,
            )}
          </p>
        )}
        <p>
          <Link href={`${p.methodology}#forecasts`} className="underline underline-offset-4">
            {t("Methodology", "Methodik", "Metodología")}
          </Link>
          {" · "}
          <Link href={p.predictions} className="underline underline-offset-4">
            {t(
              "Predictions for all leagues",
              "Prognosen aller Ligen",
              "Pronósticos de todas las ligas",
            )}
          </Link>
        </p>
        <nav aria-label={t("Predictions by league", "Prognosen nach Liga", "Pronósticos por liga")}>
          <ul className="flex flex-wrap gap-2 pt-2">
            {LEAGUES.filter((l) => l.slug !== league.slug).map((l) => (
              <li key={l.slug}>
                <Link
                  href={p.leaguePredictions(l.slug)}
                  className="inline-block rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-surface-strong"
                >
                  {t(`${l.name} predictions`, `${l.name} Prognosen`, `Pronósticos de ${l.name}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
      {lastUpdated && <LastUpdated utc={lastUpdated} locale={locale} />}
    </div>
  );
}
