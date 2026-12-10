import type { Metadata } from "next";
import Link from "next/link";
import { DataNotice } from "@/components/data-notice";
import { JsonLd } from "@/components/json-ld";
import { RankingTable } from "@/components/ranking-table";
import { Crest, Eyebrow, SectionHeading } from "@/components/ui";
import { getLeagueBySlug, LEAGUES } from "@/config/leagues";
import { getSiteUrl } from "@/config/site";
import {
  getNumberOneHistory,
  getPowerRanking,
  getRankChanges,
  type NumberOneHistory,
  type NumberOneReign,
} from "@/data";
import { fmtDate, fmtInt, paths, seasonLabel, tr, type Locale } from "@/i18n";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { ogImage } from "@/og/images";

/**
 * "Who is the strongest team in Europe right now?": /strongest-team-in-europe/,
 * /de/staerkste-mannschaft-europas/, /es/mejor-equipo-de-europa/.
 * Every sentence with a club or a number is built from the data, so the page is
 * current after every update without editing.
 */

/** Colours for the clubs with the most weeks at number one (others are grey). */
const PALETTE = [
  "#e11d48",
  "#2563eb",
  "#f59e0b",
  "#059669",
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#65a30d",
];
const OTHER = "#9ca3af";

const day = (locale: Locale, iso: string) =>
  fmtDate(locale, iso, { day: "numeric", month: "long", year: "numeric" });
const shortDay = (locale: Locale, iso: string) =>
  fmtDate(locale, iso, { day: "numeric", month: "short", year: "numeric" });
const weeksText = (locale: Locale, n: number) =>
  tr(
    locale,
    `${n} week${n === 1 ? "" : "s"}`,
    `${n} ${n === 1 ? "Woche" : "Wochen"}`,
    `${n} ${n === 1 ? "semana" : "semanas"}`,
  );

/** Time of the newest rated match: ratings only change after matches. */
function lastRatedUtc(timelines: { timeline: readonly { kickoffUtc: string }[] }[]) {
  const times = timelines.flatMap((s) => s.timeline.map((e) => Date.parse(e.kickoffUtc)));
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
}

/** Club with the most (non-provisional) weeks at number one in a season. */
function seasonLeader(history: NumberOneHistory, season: number) {
  const count = new Map<number, { reign: NumberOneReign; weeks: number }>();
  for (const r of history.reigns) {
    if (r.season !== season || r.provisional) continue;
    const c = count.get(r.team.id);
    count.set(r.team.id, { reign: r, weeks: (c?.weeks ?? 0) + r.weeks });
  }
  return [...count.values()].sort((a, b) => b.weeks - a.weeks)[0] ?? null;
}

export async function strongestTeamMetadata(locale: Locale): Promise<Metadata> {
  const ranking = await getPowerRanking();
  const top = ranking.status === "ok" ? ranking.data.rows[0] : undefined;
  const month =
    ranking.status === "ok"
      ? fmtDate(locale, ranking.lastUpdatedUtc, { month: "long", year: "numeric" })
      : null;
  const name = top ? top.team.shortName || top.team.name : "";
  return pageMetadata({
    locale,
    title: tr(
      locale,
      `Strongest team in Europe right now${month ? ` (${month})` : ""}`,
      `Stärkste Mannschaft Europas aktuell${month ? ` (${month})` : ""}`,
      `Mejor equipo de Europa ahora mismo${month ? ` (${month})` : ""}`,
    ),
    description: top
      ? tr(
          locale,
          `${name} are Europe's strongest team in the Footiqra power ranking of the seven top leagues. Top 10, number one of every league and every week's number one since 2024.`,
          `${name} ist die stärkste Mannschaft Europas im Footiqra Power-Ranking der sieben Topligen. Top 10, Nummer 1 jeder Liga und die Nummer 1 jeder Woche seit 2024.`,
          `${name} es el mejor equipo de Europa en el power ranking de Footiqra de las siete grandes ligas. Top 10, el número 1 de cada liga y el número 1 de cada semana desde 2024.`,
        )
      : tr(
          locale,
          "Europe's strongest football team right now, from the Footiqra power ranking.",
          "Die stärkste Fußballmannschaft Europas aktuell, aus dem Footiqra Power-Ranking.",
          "El mejor equipo de fútbol de Europa ahora mismo, según el power ranking de Footiqra.",
        ),
    paths: { en: paths("en").strongestTeam, de: paths("de").strongestTeam },
    image: ogImage.home,
  });
}

export async function StrongestTeamView({ locale }: { locale: Locale }) {
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const p = paths(locale);
  const [ranking, history, changes] = await Promise.all([
    getPowerRanking(),
    getNumberOneHistory(),
    getRankChanges(),
  ]);

  const crumbs = (
    <JsonLd
      data={breadcrumbJsonLd([
        { name: t("Home", "Startseite", "Inicio"), path: p.home },
        {
          name: t(
            "Strongest team in Europe",
            "Stärkste Mannschaft Europas",
            "Mejor equipo de Europa",
          ),
          path: p.strongestTeam,
        },
      ])}
    />
  );
  const heading = (
    <h1 className="mt-4 max-w-4xl font-display text-4xl leading-[1.02] font-extrabold tracking-[-0.045em] sm:text-6xl">
      {t(
        "Who is the strongest team in Europe right now?",
        "Wer ist aktuell die stärkste Mannschaft Europas?",
        "¿Cuál es el mejor equipo de Europa ahora mismo?",
      )}
    </h1>
  );

  if (ranking.status !== "ok" || !history) {
    return (
      <div className="space-y-10">
        {crumbs}
        <header>{heading}</header>
        <DataNotice
          reason={t(
            "The ranking appears after the next data update.",
            "Das Ranking erscheint nach dem nächsten Datenupdate.",
            "El ranking aparecerá tras la próxima actualización de datos.",
          )}
          locale={locale}
        />
      </div>
    );
  }

  const rows = ranking.data.rows;
  const [first, second, third] = rows;
  const nameOf = (r: { team: { shortName?: string | null; name: string } }) =>
    r.team.shortName || r.team.name;
  const asOf = lastRatedUtc(ranking.data.seasonTimelines) ?? ranking.lastUpdatedUtc;
  const current = history.reigns.at(-1);
  const previous = current
    ? [...history.reigns].reverse().find((r) => r.team.id !== current.team.id)
    : undefined;

  // The answer, in one paragraph built from the data.
  const answer = first
    ? t(
        `As of ${day(locale, asOf)}, ${nameOf(first)} are the strongest team in Europe with a rating of ${fmtInt(locale, Math.round(first.rating))}, ahead of ${second ? nameOf(second) : ""}${third ? ` and ${nameOf(third)}` : ""}.`,
        `Stand ${day(locale, asOf)} ist ${nameOf(first)} die stärkste Mannschaft Europas mit einem Rating von ${fmtInt(locale, Math.round(first.rating))}, vor ${second ? nameOf(second) : ""}${third ? ` und ${nameOf(third)}` : ""}.`,
        `A ${day(locale, asOf)}, ${nameOf(first)} es el mejor equipo de Europa con un rating de ${fmtInt(locale, Math.round(first.rating))}, por delante de ${second ? nameOf(second) : ""}${third ? ` y ${nameOf(third)}` : ""}.`,
      )
    : "";
  const since =
    current && current.weeks > 0
      ? t(
          `${current.team.shortName} have been number one since ${day(locale, current.fromUtc)} (${weeksText(locale, current.weeks)}).`,
          `${current.team.shortName} ist seit dem ${day(locale, current.fromUtc)} die Nummer 1 (${weeksText(locale, current.weeks)}).`,
          `${current.team.shortName} es el número 1 desde el ${day(locale, current.fromUtc)} (${weeksText(locale, current.weeks)}).`,
        )
      : current && previous
        ? t(
            `${current.team.shortName} took the top spot from ${previous.team.shortName} this week.`,
            `${current.team.shortName} hat in dieser Woche ${previous.team.shortName} von Platz 1 verdrängt.`,
            `${current.team.shortName} le quitó el primer puesto a ${previous.team.shortName} esta semana.`,
          )
        : "";

  // Number one of every league.
  const leagueLeaders = LEAGUES.flatMap((l) => {
    const row = rows.find((r) => r.team.leagueSlug === l.slug);
    return row ? [{ league: l, row }] : [];
  });

  // Colours: clubs with the most weeks at number one first.
  const colour = new Map(
    history.totals.slice(0, PALETTE.length).map((x, i) => [x.team.id, PALETTE[i]!]),
  );
  const colourOf = (id: number) => colour.get(id) ?? OTHER;
  const legend = [...new Map(history.reigns.map((r) => [r.team.id, r.team])).values()].sort(
    (a, b) => (colour.has(b.id) ? 1 : 0) - (colour.has(a.id) ? 1 : 0),
  );
  const seasons = [...history.seasons].sort((a, b) => b - a);
  const currentSeason = seasons[0]!;
  const seasonChanges = (season: number) =>
    history.reigns.filter((r) => r.season === season).length - 1;
  const mostWeeks = history.totals[0];
  const longest = history.longest;

  // FAQ: questions people search for, answered from the data.
  const faq: { q: string; a: string }[] = [];
  faq.push({
    q: t(
      "Who is the strongest team in Europe right now?",
      "Wer ist aktuell die stärkste Mannschaft Europas?",
      "¿Cuál es el mejor equipo de Europa ahora mismo?",
    ),
    a: `${answer} ${since}`.trim(),
  });
  for (const season of seasons.filter((s) => s !== currentSeason)) {
    const leader = seasonLeader(history, season);
    if (!leader) continue;
    const label = seasonLabel(season);
    faq.push({
      q: t(
        `Who was the strongest team in Europe in ${label}?`,
        `Wer war ${label} die stärkste Mannschaft Europas?`,
        `¿Cuál fue el mejor equipo de Europa en ${label}?`,
      ),
      a: t(
        `${leader.reign.team.shortName}: number one in ${weeksText(locale, leader.weeks)} of the ${label} season in the Footiqra power ranking.`,
        `${leader.reign.team.shortName}: in ${weeksText(locale, leader.weeks)} der Saison ${label} die Nummer 1 im Footiqra Power-Ranking.`,
        `${leader.reign.team.shortName}: número 1 durante ${weeksText(locale, leader.weeks)} de la temporada ${label} en el power ranking de Footiqra.`,
      ),
    });
  }
  if (longest) {
    faq.push({
      q: t(
        "Which club has been number one the longest?",
        "Welcher Verein war am längsten die Nummer 1?",
        "¿Qué club ha sido número 1 durante más tiempo?",
      ),
      a: t(
        `${longest.team.shortName}, for ${weeksText(locale, longest.weeks)} in a row from ${day(locale, longest.fromUtc)}. Most weeks at number one overall: ${mostWeeks ? `${mostWeeks.team.shortName} (${weeksText(locale, mostWeeks.weeks)})` : ""}.`,
        `${longest.team.shortName}, ${weeksText(locale, longest.weeks)} am Stück ab dem ${day(locale, longest.fromUtc)}. Die meisten Wochen auf Platz 1 insgesamt: ${mostWeeks ? `${mostWeeks.team.shortName} (${weeksText(locale, mostWeeks.weeks)})` : ""}.`,
        `${longest.team.shortName}, durante ${weeksText(locale, longest.weeks)} seguidas desde el ${day(locale, longest.fromUtc)}. Más semanas como número 1 en total: ${mostWeeks ? `${mostWeeks.team.shortName} (${weeksText(locale, mostWeeks.weeks)})` : ""}.`,
      ),
    });
  }
  const strongestLeague = ranking.data.leagues[0];
  const strongestLeagueName = strongestLeague
    ? getLeagueBySlug(strongestLeague.leagueSlug)?.name
    : undefined;
  if (strongestLeagueName) {
    faq.push({
      q: t(
        "Which league is the strongest in Europe?",
        "Welche Liga ist die stärkste in Europa?",
        "¿Cuál es la liga más fuerte de Europa?",
      ),
      a: t(
        `${strongestLeagueName}, measured by results between clubs of different leagues in European competition.`,
        `Die ${strongestLeagueName}, gemessen an den Ergebnissen zwischen Vereinen verschiedener Ligen im Europapokal.`,
        `${strongestLeagueName}, según los resultados entre clubes de distintas ligas en las competiciones europeas.`,
      ),
    });
  }

  const site = getSiteUrl();
  return (
    <div className="space-y-16">
      {crumbs}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: t(
            "Strongest team in Europe right now",
            "Stärkste Mannschaft Europas aktuell",
            "Mejor equipo de Europa ahora mismo",
          ),
          url: `${site}${p.strongestTeam}`,
          dateModified: asOf,
          inLanguage: locale,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />

      <header className="grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <Eyebrow>Power Ranking</Eyebrow>
          {heading}
          <p className="mt-6 max-w-2xl text-lg">{answer}</p>
          {since && <p className="mt-3 max-w-2xl text-lg text-muted">{since}</p>}
          <p className="mt-4 text-sm text-muted">
            {t("As of", "Stand", "Actualizado")}: {day(locale, asOf)}
          </p>
        </div>
        {first && (
          <Link
            href={p.team(first.team.slug)}
            className="flex flex-col items-center gap-4 rounded-[2rem] bg-surface p-8 text-center transition hover:bg-surface-strong"
          >
            <span className="text-sm font-semibold text-muted">
              {t("Number 1 in Europe", "Nummer 1 in Europa", "Número 1 de Europa")}
            </span>
            <Crest src={first.team.crest} name={first.team.name} size={96} />
            <span className="font-display text-3xl font-extrabold tracking-[-0.03em]">
              {nameOf(first)}
            </span>
            <span className="text-sm text-muted">
              {getLeagueBySlug(first.team.leagueSlug)?.name} ·{" "}
              <span className="tabular font-semibold text-foreground">
                {fmtInt(locale, Math.round(first.rating))}
              </span>
            </span>
          </Link>
        )}
      </header>

      <section aria-labelledby="top10">
        <SectionHeading
          id="top10"
          title={t(
            "Europe's 10 strongest teams",
            "Die 10 stärksten Mannschaften Europas",
            "Los 10 mejores equipos de Europa",
          )}
          aside={
            <Link
              href={`${p.home}#ranking-section`}
              className="text-sm font-semibold hover:underline"
            >
              {t("Full ranking", "Ganzes Ranking", "Ranking completo")} <span aria-hidden>→</span>
            </Link>
          }
        />
        <RankingTable
          rows={rows.slice(0, 10)}
          caption={t(
            "The ten strongest teams in Europe by Footiqra power rating",
            "Die zehn stärksten Mannschaften Europas nach Footiqra Power-Rating",
            "Los diez mejores equipos de Europa según el power rating de Footiqra",
          )}
          changes={changes.size > 0 ? changes : undefined}
          locale={locale}
        />
      </section>

      <section aria-labelledby="league-leaders">
        <SectionHeading
          id="league-leaders"
          title={t(
            "The strongest team of every league",
            "Die stärkste Mannschaft jeder Liga",
            "El mejor equipo de cada liga",
          )}
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leagueLeaders.map(({ league, row }) => (
            <li key={league.slug}>
              <Link
                href={p.league(league.slug)}
                className="flex items-center gap-4 rounded-3xl bg-surface px-5 py-4 transition hover:bg-surface-strong"
              >
                <Crest src={row.team.crest} name={row.team.name} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-muted">{league.name}</span>
                  <span className="block truncate font-display text-lg font-bold">
                    {nameOf(row)}
                  </span>
                </span>
                <span className="text-right text-sm text-muted">
                  #{row.rank}
                  <span className="tabular block font-display text-lg font-extrabold text-foreground">
                    {fmtInt(locale, Math.round(row.rating))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          {t(
            "# is the club's position across all seven leagues.",
            "# ist der Platz des Vereins über alle sieben Ligen.",
            "# es la posición del club entre las siete ligas.",
          )}
        </p>
      </section>

      <section aria-labelledby="history" className="space-y-6">
        <SectionHeading
          id="history"
          title={t(
            "Europe's number one, week by week",
            "Die Nummer 1 Europas, Woche für Woche",
            "El número 1 de Europa, semana a semana",
          )}
        />
        <p className="-mt-2 max-w-3xl text-muted">
          {t(
            `Every Monday night we look at which club had the highest rating. ${history.seasons.length} seasons, ${history.changes} changes at the top so far.`,
            `Jeden Montagabend schauen wir, welcher Verein das höchste Rating hatte. ${history.seasons.length} Saisons, bisher ${history.changes} Wechsel an der Spitze.`,
            `Cada lunes por la noche miramos qué club tenía el rating más alto. ${history.seasons.length} temporadas y ${history.changes} cambios en lo más alto hasta ahora.`,
          )}
        </p>

        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            mostWeeks && {
              label: t(
                "Most weeks at number one",
                "Meiste Wochen auf Platz 1",
                "Más semanas como número 1",
              ),
              value: mostWeeks.team.shortName,
              note: weeksText(locale, mostWeeks.weeks),
            },
            longest && {
              label: t("Longest run", "Längste Serie", "Racha más larga"),
              value: longest.team.shortName,
              note: `${weeksText(locale, longest.weeks)}, ${seasonLabel(longest.season)}`,
            },
            {
              label: t(
                `Changes at the top ${seasonLabel(currentSeason)}`,
                `Wechsel an der Spitze ${seasonLabel(currentSeason)}`,
                `Cambios en lo más alto ${seasonLabel(currentSeason)}`,
              ),
              value: fmtInt(locale, Math.max(0, seasonChanges(currentSeason))),
              note: t("so far", "bisher", "hasta ahora"),
            },
          ]
            .filter((x): x is { label: string; value: string; note: string } => Boolean(x))
            .map((s) => (
              <div key={s.label} className="rounded-3xl bg-surface px-5 py-4">
                <dt className="text-xs font-medium text-muted">{s.label}</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold tracking-[-0.03em]">
                  {s.value}
                </dd>
                <dd className="text-sm text-muted">{s.note}</dd>
              </div>
            ))}
        </dl>

        <div className="space-y-3 rounded-3xl bg-surface p-5" aria-hidden="true">
          {seasons.map((season) => {
            const weeks = history.weeks.filter((w) => w.season === season && w.kind === "week");
            return (
              <div key={season} className="flex items-center gap-3">
                <span className="tabular w-14 shrink-0 text-xs font-semibold text-muted">
                  {seasonLabel(season)}
                </span>
                <span className="flex flex-1 flex-wrap gap-0.5">
                  {weeks.map((w) => (
                    <span
                      key={w.utcDate}
                      className="h-5 w-2.5 rounded-sm sm:w-3"
                      style={{
                        background: colourOf(w.teamId),
                        opacity: w.provisional ? 0.35 : 1,
                      }}
                    />
                  ))}
                </span>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs text-muted">
            {legend.map((team) => (
              <span key={team.id} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{ background: colourOf(team.id) }}
                />
                {team.shortName}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              {t(
                "Every club that was number one in Europe, with dates",
                "Alle Vereine, die die Nummer 1 Europas waren, mit Zeitraum",
                "Todos los clubes que fueron número 1 de Europa, con fechas",
              )}
            </caption>
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-3 pr-3 font-medium">
                  {t("Season", "Saison", "Temporada")}
                </th>
                <th scope="col" className="py-3 pr-3 font-medium">
                  {t("Number one", "Nummer 1", "Número 1")}
                </th>
                <th scope="col" className="py-3 pr-3 font-medium">
                  {t("From", "Von", "Desde")}
                </th>
                <th scope="col" className="py-3 pr-3 font-medium">
                  {t("Until", "Bis", "Hasta")}
                </th>
                <th scope="col" className="py-3 pr-3 text-right font-medium">
                  {t("Weeks", "Wochen", "Semanas")}
                </th>
                <th scope="col" className="py-3 text-right font-medium">
                  {t("Peak", "Höchstwert", "Máximo")}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...history.reigns].reverse().map((r) => (
                <tr
                  key={`${r.season}-${r.fromUtc}`}
                  className={`border-b border-line/70 ${r.provisional ? "text-muted" : ""}`}
                >
                  <td className="tabular py-3 pr-3 text-muted">{seasonLabel(r.season)}</td>
                  <td className="py-3 pr-3">
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ background: colourOf(r.team.id) }}
                      />
                      {r.team.summary ? (
                        <Link href={p.team(r.team.summary.slug)} className="hover:underline">
                          {r.team.shortName}
                        </Link>
                      ) : (
                        r.team.shortName
                      )}
                      {r.provisional && <span className="text-xs font-normal">*</span>}
                    </span>
                  </td>
                  <td className="tabular py-3 pr-3 whitespace-nowrap">
                    {shortDay(locale, r.fromUtc)}
                  </td>
                  <td className="tabular py-3 pr-3 whitespace-nowrap">
                    {r.current ? t("today", "heute", "hoy") : shortDay(locale, r.toUtc)}
                  </td>
                  <td className="tabular py-3 pr-3 text-right">{r.weeks}</td>
                  <td className="tabular py-3 text-right">
                    {fmtInt(locale, Math.round(r.peakRating))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-3xl text-sm text-muted">
          {t(
            `Dates are the Mondays on which the ranking was taken. A new season always starts a new run; the summer break is left out. * The first ${seasonLabel(history.seasons[0]!)} weeks are provisional: ratings then still leaned on the starting values from the UEFA coefficients, so they do not count for the records.`,
            `Die Daten sind die Montage, an denen das Ranking erhoben wurde. Eine neue Saison beginnt immer eine neue Serie, die Sommerpause ist ausgelassen. * Die ersten Wochen ${seasonLabel(history.seasons[0]!)} sind vorläufig: Die Ratings stützten sich da noch auf die Startwerte aus den UEFA-Koeffizienten, deshalb zählen sie nicht für die Rekorde.`,
            `Las fechas son los lunes en que se tomó el ranking. Cada temporada nueva empieza una racha nueva; el parón de verano no se incluye. * Las primeras semanas de ${seasonLabel(history.seasons[0]!)} son provisionales: los ratings aún dependían de los valores iniciales de los coeficientes UEFA, así que no cuentan para los récords.`,
          )}
        </p>
      </section>

      <section aria-labelledby="how" className="max-w-3xl space-y-3">
        <h2 id="how" className="font-display text-2xl font-extrabold tracking-[-0.03em]">
          {t(
            "How we decide who is strongest",
            "Wie wir die stärkste Mannschaft bestimmen",
            "Cómo decidimos quién es el mejor",
          )}
        </h2>
        <p className="text-muted">
          {t(
            "Points in a domestic table only compare clubs of the same league. The Footiqra power ranking rates every club of the seven top leagues on one scale: each result moves a club's rating by how surprising it was, so a win against a strong opponent counts more than a win against a weak one. Results between clubs of different leagues in European competition also move the strength of whole leagues. A 3-0 against the bottom side of a weaker league therefore counts less than a draw away at a top club in the Champions League.",
            "Punkte in einer Ligatabelle vergleichen nur Vereine derselben Liga. Das Footiqra Power-Ranking bewertet alle Vereine der sieben Topligen auf einer Skala: Jedes Ergebnis verändert das Rating eines Vereins danach, wie überraschend es war. Ein Sieg gegen einen starken Gegner zählt also mehr als einer gegen einen schwachen. Ergebnisse zwischen Vereinen verschiedener Ligen im Europapokal verändern zusätzlich die Stärke ganzer Ligen. Ein 3:0 gegen den Tabellenletzten einer schwächeren Liga zählt deshalb weniger als ein Remis bei einem Topklub in der Champions League.",
            "Los puntos de una liga solo comparan clubes de la misma competición. El power ranking de Footiqra valora a todos los clubes de las siete grandes ligas en una sola escala: cada resultado mueve el rating de un club según lo sorprendente que fue, así que ganar a un rival fuerte cuenta más que ganar a uno débil. Los resultados entre clubes de distintas ligas en las competiciones europeas mueven además la fuerza de ligas enteras. Por eso un 3-0 al colista de una liga más débil cuenta menos que un empate en el campo de un grande en la Champions League.",
          )}
        </p>
        <p className="text-sm font-semibold">
          <Link href={p.methodology} className="underline underline-offset-4">
            {t("Methodology", "Methodik", "Metodología")}
          </Link>
          {" · "}
          <Link href={p.leagues} className="underline underline-offset-4">
            {t("League strength", "Ligastärke", "Fuerza de las ligas")}
          </Link>
          {" · "}
          <Link href={p.titleRace} className="underline underline-offset-4">
            {t("Title race", "Titelrennen", "Carrera por el título")}
          </Link>
        </p>
      </section>

      <section aria-labelledby="faq" className="max-w-3xl">
        <h2 id="faq" className="font-display text-2xl font-extrabold tracking-[-0.03em]">
          FAQ
        </h2>
        <dl className="mt-4 divide-y divide-line">
          {faq.map((f) => (
            <div key={f.q} className="py-4">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
