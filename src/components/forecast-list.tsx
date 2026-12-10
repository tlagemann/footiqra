import Link from "next/link";
import { LEAGUES } from "@/config/leagues";
import type { MatchForecast } from "@/data";
import { fmtPercent, INTL_LOCALE, paths, tr, type Locale } from "@/i18n";
import { LocalTime } from "./local-time";
import { Crest } from "./ui";

const COMPETITION_LABEL: Record<string, string> = {
  ...Object.fromEntries(LEAGUES.map((l) => [l.providerCodes.footballData, l.name])),
  CL: "Champions League",
};

function TeamName({
  team,
  align,
  locale,
}: {
  team: MatchForecast["home"];
  align: "left" | "right";
  locale: Locale;
}) {
  return (
    <Link
      href={paths(locale).team(team.slug)}
      className={`flex min-w-0 items-center gap-2.5 font-display font-bold tracking-[-0.01em] hover:underline hover:underline-offset-4 ${
        align === "right" ? "flex-row-reverse text-right" : ""
      }`}
    >
      <Crest src={team.crest} name={team.name} size={28} />
      <span className="truncate">{team.name}</span>
    </Link>
  );
}

/** Three-part bar: home win, draw, away win. */
export function ProbabilityBar({
  percentages: p,
  labels,
  large = false,
  locale = "en",
}: {
  percentages: MatchForecast["percentages"];
  labels?: { home: string; draw: string; away: string };
  locale?: Locale;
  large?: boolean;
}) {
  const l = labels ?? {
    home: tr(locale, "home", "Heim", "local"),
    draw: tr(locale, "draw", "Remis", "empate"),
    away: tr(locale, "away", "Gast", "visitante"),
  };
  const favourite =
    p.home >= p.away ? (p.home >= p.draw ? "home" : "draw") : p.away >= p.draw ? "away" : "draw";
  const seg = (key: "home" | "draw" | "away", color: string) => (
    <span
      className={`h-full ${color} ${favourite === key ? "" : "opacity-40"}`}
      style={{ width: `${p[key]}%` }}
    />
  );
  return (
    <div>
      <div
        aria-hidden="true"
        className={`flex gap-0.5 overflow-hidden rounded-full ${large ? "h-3" : "h-2"}`}
      >
        {seg("home", "bg-foreground")}
        {seg("draw", "bg-neutral")}
        {seg("away", "bg-brand")}
      </div>
      <div
        className={`tabular mt-1.5 flex justify-between gap-3 font-semibold ${large ? "text-base" : "text-xs"}`}
      >
        <span>
          {fmtPercent(locale, p.home)} <span className="font-medium text-muted">{l.home}</span>
        </span>
        <span className="text-center">
          {fmtPercent(locale, p.draw)} <span className="font-medium text-muted">{l.draw}</span>
        </span>
        <span className="text-right">
          {fmtPercent(locale, p.away)} <span className="font-medium text-muted">{l.away}</span>
        </span>
      </div>
    </div>
  );
}

/** Most likely outcome as a short tip: "Tipp: Sieg Bayern" / "Tip: Bayern win". */
function TipLine({ forecast, locale }: { forecast: MatchForecast; locale: Locale }) {
  const pr = forecast.probabilities;
  const tip =
    pr.home >= pr.away
      ? pr.home >= pr.draw
        ? "home"
        : "draw"
      : pr.away >= pr.draw
        ? "away"
        : "draw";
  const team = tip === "home" ? forecast.home.name : forecast.away.name;
  const text =
    tip === "draw"
      ? tr(locale, "Draw", "Remis", "Empate")
      : tr(locale, `${team} win`, `Sieg ${team}`, `gana ${team}`);
  return (
    <p className="mt-3 text-sm">
      <span className="font-medium text-muted">{tr(locale, "Tip", "Tipp", "Pronóstico")}: </span>
      <span className="font-semibold">{text}</span>
    </p>
  );
}

function ForecastItem({
  forecast,
  locale,
  rank,
  showTip = false,
}: {
  forecast: MatchForecast;
  locale: Locale;
  rank?: number;
  showTip?: boolean;
}) {
  const p = forecast.percentages;
  return (
    <li className="rounded-2xl bg-background px-4 py-4 sm:px-5">
      <p className="mb-3 flex flex-wrap items-baseline gap-x-2 text-xs font-medium text-muted">
        {rank !== undefined && (
          <span className="tabular mr-1 font-display text-lg leading-none font-extrabold text-foreground">
            #{rank}
          </span>
        )}
        <LocalTime utc={forecast.utcDate} locale={locale} />
        <span aria-hidden="true">·</span>
        <span>{COMPETITION_LABEL[forecast.competition] ?? forecast.competition}</span>
        {forecast.slug && (
          <Link
            href={paths(locale).match(forecast.slug)}
            className="ml-auto font-semibold text-foreground hover:underline hover:underline-offset-4"
          >
            {tr(locale, "Preview", "Vorschau", "Previa")}
          </Link>
        )}
      </p>
      <div className="grid gap-3 md:grid-cols-[1fr_minmax(14rem,18rem)_1fr] md:items-center md:gap-5">
        <div className="flex items-center justify-between gap-3 md:contents">
          <div className="min-w-0 md:order-1 md:justify-self-end">
            <TeamName team={forecast.home} align="left" locale={locale} />
          </div>
          <span className="text-xs font-medium text-muted md:hidden">vs</span>
          <div className="min-w-0 md:order-3">
            <TeamName team={forecast.away} align="left" locale={locale} />
          </div>
        </div>
        <div className="md:order-2">
          <ProbabilityBar percentages={forecast.percentages} locale={locale} />
        </div>
      </div>
      {showTip && <TipLine forecast={forecast} locale={locale} />}
      <p className="sr-only">
        {tr(
          locale,
          `Forecast: ${forecast.home.name} win ${p.home}%, draw ${p.draw}%, ${forecast.away.name} win ${p.away}%.`,
          `Prognose: Sieg ${forecast.home.name} ${fmtPercent(locale, p.home)}, Unentschieden ${fmtPercent(locale, p.draw)}, Sieg ${forecast.away.name} ${fmtPercent(locale, p.away)}.`,
          `Pronóstico: gana ${forecast.home.name} ${fmtPercent(locale, p.home)}, empate ${fmtPercent(locale, p.draw)}, gana ${forecast.away.name} ${fmtPercent(locale, p.away)}.`,
        )}
      </p>
    </li>
  );
}

/** Forecasts grouped by kick-off day (UTC). */
export function ForecastList({
  forecasts,
  grouped = true,
  locale = "en",
  firstRank,
  showTip = false,
}: {
  forecasts: readonly MatchForecast[];
  grouped?: boolean;
  locale?: Locale;
  /** Show the most likely outcome below each match. */
  showTip?: boolean;
  /** Ungrouped lists only: number the items from this rank. */
  firstRank?: number;
}) {
  if (!grouped) {
    return (
      <ol className="space-y-2 rounded-3xl bg-surface p-3 sm:p-4" start={firstRank}>
        {forecasts.map((f, i) => (
          <ForecastItem
            key={f.id}
            forecast={f}
            locale={locale}
            rank={firstRank === undefined ? undefined : firstRank + i}
            showTip={showTip}
          />
        ))}
      </ol>
    );
  }
  const days = new Map<string, MatchForecast[]>();
  for (const f of forecasts) {
    const day = f.utcDate.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), f]);
  }
  const dayLabel = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (
    <div className="space-y-8">
      {[...days].map(([day, list]) => (
        <section key={day} aria-label={dayLabel.format(new Date(`${day}T12:00:00Z`))}>
          <h3 className="mb-3 font-display text-xl font-extrabold tracking-[-0.02em]">
            {dayLabel.format(new Date(`${day}T12:00:00Z`))}
          </h3>
          <ol className="space-y-2 rounded-3xl bg-surface p-3 sm:p-4">
            {list.map((f) => (
              <ForecastItem key={f.id} forecast={f} locale={locale} showTip={showTip} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
