import { paths, tr, type Locale } from "@/i18n";
import Link from "next/link";
import { getLeagueBySlug } from "@/config/leagues";
import type { PowerRankingRow, RankChange } from "@/data";
import { Crest, FormGuide, HeaderHint } from "./ui";

/** Places gained or lost; "·" when unchanged, "new" when the club was not ranked then. */
function ChangeCell({
  value,
  period,
  className,
  locale,
}: {
  value: number | null;
  period: "week" | "month";
  className: string;
  locale: Locale;
}) {
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const base = `tabular py-3 pr-3 text-right text-sm font-semibold whitespace-nowrap ${className}`;
  const since =
    period === "week"
      ? t("in the last 7 days", "in 7 Tagen", "en los últimos 7 días")
      : t("in the last 30 days", "in 30 Tagen", "en los últimos 30 días");
  if (value === null)
    return <td className={`${base} text-brand-ink`}>{t("new", "neu", "nuevo")}</td>;
  if (value === 0)
    return (
      <td
        className={`${base} text-muted`}
        aria-label={t(`unchanged ${since}`, `unverändert ${since}`, `sin cambios ${since}`)}
      >
        ·
      </td>
    );
  const up = value > 0;
  const n = Math.abs(value);
  return (
    <td
      className={`${base} ${up ? "text-positive" : "text-negative"}`}
      aria-label={
        up
          ? t(
              `up ${n} ${since}`,
              `${n} ${n === 1 ? "Platz" : "Plätze"} hoch ${since}`,
              `sube ${n} ${since}`,
            )
          : t(
              `down ${n} ${since}`,
              `${n} ${n === 1 ? "Platz" : "Plätze"} runter ${since}`,
              `baja ${n} ${since}`,
            )
      }
    >
      <span aria-hidden="true">
        {up ? "▲" : "▼"}
        {n}
      </span>
    </td>
  );
}

/**
 * Power ranking as a semantic table, server-rendered so every row is in the HTML.
 * Optional `ratingScale` draws a bar per row relative to the shown range.
 */
export function RankingTable({
  rows,
  caption,
  showLeague = true,
  rankLabel = "#",
  locale = "en",
  changes,
}: {
  rows: PowerRankingRow[];
  /** Rank changes by team id; adds the 7-day and 30-day columns. */
  changes?: ReadonlyMap<number, RankChange>;
  caption: string;
  showLeague?: boolean;
  rankLabel?: string;
  locale?: Locale;
}) {
  const t = (en: string, de: string, es?: string) => tr(locale, en, de, es);
  const p = paths(locale);
  const ratings = rows.map((r) => r.rating);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const width = (rating: number) => (max === min ? 100 : 12 + ((rating - min) / (max - min)) * 88);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-surface">
      <table className="w-full text-[15px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-left text-xs font-medium uppercase tracking-wide text-muted">
          <tr>
            <th
              scope="col"
              className={`${rankLabel.length > 2 ? "w-24 sm:w-28" : "w-12 sm:w-16"} py-4 pl-5 font-medium sm:pl-7`}
            >
              <HeaderHint
                label={rankLabel}
                hint={
                  showLeague
                    ? t(
                        "Position in the power ranking, ordered by rating. Leagues are compared on one scale.",
                        "Platz im Power-Ranking, sortiert nach Rating. Alle Ligen werden auf einer gemeinsamen Skala verglichen.",
                        "Posición en el power ranking, ordenada por rating. Las ligas se comparan en una sola escala.",
                      )
                    : t(
                        "Position within this league, ordered by rating.",
                        "Platz innerhalb dieser Liga, sortiert nach Rating.",
                        "Posición dentro de esta liga, ordenada por rating.",
                      )
                }
              />
            </th>
            <th scope="col" className="py-4 font-medium">
              <HeaderHint
                label={t("Team", "Verein", "Equipo")}
                hint={t(
                  "Click a club for its profile with results, fixtures and rating history.",
                  "Ein Klick auf den Verein öffnet das Profil mit Ergebnissen, Spielplan und Rating-Verlauf.",
                  "Haz clic en un club para ver su perfil con resultados, calendario y evolución del rating.",
                )}
              />
            </th>
            {showLeague && (
              <th scope="col" className="hidden py-4 font-medium md:table-cell">
                <HeaderHint
                  label={t("League", "Liga", "Liga")}
                  hint={t(
                    "Domestic league of the club. Clubs in stronger leagues start with a higher rating.",
                    "Heimatliga des Vereins. Vereine aus stärkeren Ligen starten mit einem höheren Rating.",
                    "Liga nacional del club. Los clubes de ligas más fuertes empiezan con un rating más alto.",
                  )}
                />
              </th>
            )}
            <th scope="col" className="hidden py-4 font-medium lg:table-cell">
              <HeaderHint
                label={t("Form", "Form", "Forma")}
                hint={t(
                  "Results of the last 5 matches, oldest on the left, latest on the right. W = win, D = draw, L = loss.",
                  "Ergebnisse der letzten 5 Spiele, links das älteste, rechts das neueste. S = Sieg, U = Unentschieden, N = Niederlage.",
                  "Resultados de los últimos 5 partidos, el más antiguo a la izquierda y el más reciente a la derecha. V = victoria, E = empate, D = derrota.",
                )}
              />
            </th>
            {changes && (
              <>
                <th scope="col" className="py-4 pr-3 text-right font-medium">
                  <HeaderHint
                    align="right"
                    label={t("7 d", "7 T", "7 d")}
                    hint={t(
                      "Places gained (▲) or lost (▼) in the power ranking over the last 7 days.",
                      "Gewonnene (▲) oder verlorene (▼) Plätze im Power-Ranking in den letzten 7 Tagen.",
                      "Puestos ganados (▲) o perdidos (▼) en el power ranking en los últimos 7 días.",
                    )}
                  />
                </th>
                <th scope="col" className="hidden py-4 pr-3 text-right font-medium sm:table-cell">
                  <HeaderHint
                    align="right"
                    label={t("30 d", "30 T", "30 d")}
                    hint={t(
                      "Places gained (▲) or lost (▼) in the power ranking over the last 30 days.",
                      "Gewonnene (▲) oder verlorene (▼) Plätze im Power-Ranking in den letzten 30 Tagen.",
                      "Puestos ganados (▲) o perdidos (▼) en el power ranking en los últimos 30 días.",
                    )}
                  />
                </th>
              </>
            )}
            <th scope="col" className="py-4 pr-5 text-right font-medium sm:w-56 sm:pr-7">
              <HeaderHint
                align="right"
                label="Rating"
                hint={t(
                  "Elo-based strength rating. 1500 is the average, higher is stronger. It rises with wins against strong opponents and drops with losses.",
                  "Elo-basierte Stärke. 1500 ist der Durchschnitt, höher bedeutet stärker. Das Rating steigt mit Siegen gegen starke Gegner und sinkt bei Niederlagen.",
                  "Rating de fuerza basado en Elo. 1500 es la media; cuanto más alto, más fuerte. Sube con victorias ante rivales fuertes y baja con derrotas.",
                )}
              />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.team.slug}
              className="border-t border-line/80 transition hover:bg-surface-strong/60"
            >
              <td className="tabular py-3 pl-5 font-display text-lg font-bold text-muted sm:pl-7">
                {row.rank}
              </td>
              <th scope="row" className="py-3 pr-3 text-left font-normal">
                <Link
                  href={p.team(row.team.slug)}
                  className="flex items-center gap-3 font-semibold hover:underline hover:underline-offset-4"
                >
                  <Crest src={row.team.crest} name={row.team.name} size={28} />
                  <span className="truncate">{row.team.shortName || row.team.name}</span>
                </Link>
              </th>
              {showLeague && (
                <td className="hidden py-3 text-muted md:table-cell">
                  <Link href={p.league(row.team.leagueSlug)} className="hover:text-foreground">
                    {getLeagueBySlug(row.team.leagueSlug)?.name}
                  </Link>
                </td>
              )}
              <td className="hidden py-3 lg:table-cell">
                <FormGuide form={row.form} locale={locale} />
              </td>
              {changes && (
                <>
                  <ChangeCell
                    value={changes.get(row.team.id)?.week ?? null}
                    period="week"
                    className=""
                    locale={locale}
                  />
                  <ChangeCell
                    value={changes.get(row.team.id)?.month ?? null}
                    period="month"
                    className="hidden sm:table-cell"
                    locale={locale}
                  />
                </>
              )}
              <td className="py-3 pr-5 sm:pr-7">
                <div className="flex items-center justify-end gap-3">
                  <span
                    aria-hidden="true"
                    className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-surface-strong sm:block"
                  >
                    <span
                      className="block h-full rounded-full bg-foreground"
                      style={{ width: `${width(row.rating)}%` }}
                    />
                  </span>
                  <span className="tabular w-12 text-right font-display text-lg font-bold">
                    {Math.round(row.rating)}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
