import type { StoredTeam } from "@/store/types";
import type { PowerRanking } from "./power-ranking";
import type { TeamSummary } from "./repository";

/**
 * Europe's number one, week by week, since the first season in the data.
 *
 * Each Monday 23:59:59 UTC the club with the highest effective rating is the
 * number one of that week. Ratings come from the season timelines of the
 * power ranking (archived seasons included), so nothing has to be stored.
 * Like the rank history on team pages, a club's rating only changes when it
 * plays; the small drift of league strength between its matches is not replayed.
 */

export interface NumberOneTeam {
  id: number;
  name: string;
  shortName: string;
  /** Present for clubs that are in the current ranking (team page, crest). */
  summary: TeamSummary | null;
}

export interface NumberOneWeek {
  /** End of the week, or the data timestamp for today's point. */
  utcDate: string;
  season: number;
  teamId: number;
  rating: number;
  kind: "week" | "today";
  /**
   * Early weeks of the first season in the data: ratings still lean on the
   * starting values (UEFA coefficients), so the number one is less meaningful.
   */
  provisional: boolean;
}

export interface NumberOneReign {
  team: NumberOneTeam;
  season: number;
  /** First and last point of the reign (both inclusive). */
  fromUtc: string;
  toUtc: string;
  /** Weekly points in the reign (today's point not counted as a week). */
  weeks: number;
  peakRating: number;
  /** Still number one today. */
  current: boolean;
  provisional: boolean;
}

export interface NumberOneHistory {
  weeks: NumberOneWeek[];
  /** Oldest first. A new season always starts a new reign. */
  reigns: NumberOneReign[];
  /** Weeks at number one per club (provisional weeks excluded), most first. */
  totals: { team: NumberOneTeam; weeks: number }[];
  /** Longest reign (provisional weeks excluded). */
  longest: NumberOneReign | null;
  /** Changes at the top between consecutive points within a season. */
  changes: number;
  seasons: number[];
}

const DAY = 24 * 3600 * 1000;
const WEEK = 7 * DAY;
/** Weeks of the first season that count as provisional. */
export const PROVISIONAL_WEEKS = 8;

/** Mondays 23:59:59 UTC from the week of `from` until before `to`. */
function mondays(from: number, to: number): number[] {
  const d = new Date(from);
  d.setUTCHours(23, 59, 59, 0);
  while (d.getUTCDay() !== 1) d.setTime(d.getTime() + DAY);
  const out: number[] = [];
  for (let t = d.getTime(); t < to; t += WEEK) out.push(t);
  return out;
}

export function computeNumberOneHistory(
  ranking: Pick<PowerRanking, "rows" | "seasonTimelines">,
  teams: Readonly<Record<string, StoredTeam>>,
  asOf: string,
): NumberOneHistory {
  const now = Date.parse(asOf);
  const summaries = new Map(ranking.rows.map((r) => [r.team.id, r.team]));
  const teamOf = (id: number): NumberOneTeam => {
    const summary = summaries.get(id) ?? null;
    const stored = teams[String(id)];
    const name = summary?.name ?? stored?.name ?? `#${id}`;
    return {
      id,
      name,
      shortName: summary?.shortName || stored?.shortName || name,
      summary,
    };
  };

  const timelines = [...ranking.seasonTimelines].sort((a, b) => a.season - b.season);
  const current = timelines.at(-1)?.season;
  const firstSeason = timelines[0]?.season;
  let provisionalUntil = -Infinity;

  const weeks: NumberOneWeek[] = [];
  for (const { season, timeline } of timelines) {
    const entries = [...timeline]
      .map((e) => ({ id: Number(e.teamId), t: Date.parse(e.kickoffUtc), rating: e.rating }))
      .sort((a, b) => a.t - b.t);
    if (entries.length === 0) continue;
    const start = entries[0]!.t;
    if (season === firstSeason) provisionalUntil = start + PROVISIONAL_WEEKS * WEEK;
    const end = season === current ? now : entries.at(-1)!.t + DAY;
    // Every club counts from the season start with its carried-over rating (its first
    // timeline entry), not only once it has played: otherwise a club from a league that
    // starts early could lead after a single match.
    const ratings = new Map<number, number>();
    for (const e of entries) if (!ratings.has(e.id)) ratings.set(e.id, e.rating);
    let i = 0;
    for (const t of mondays(start, Math.min(end, now))) {
      while (i < entries.length && entries[i]!.t <= t) {
        ratings.set(entries[i]!.id, entries[i]!.rating);
        i++;
      }
      let best: { id: number; rating: number } | null = null;
      for (const [id, rating] of ratings) {
        if (!best || rating > best.rating) best = { id, rating };
      }
      if (!best) continue;
      weeks.push({
        utcDate: new Date(t).toISOString(),
        season,
        teamId: best.id,
        rating: best.rating,
        kind: "week",
        provisional: t < provisionalUntil,
      });
    }
  }
  // Today: exactly the published ranking.
  const top = ranking.rows[0];
  if (top && current !== undefined) {
    weeks.push({
      utcDate: asOf,
      season: current,
      teamId: top.team.id,
      rating: top.rating,
      kind: "today",
      provisional: false,
    });
  }

  const reigns: NumberOneReign[] = [];
  let changes = 0;
  for (const w of weeks) {
    const last = reigns.at(-1);
    if (last && last.team.id === w.teamId && last.season === w.season) {
      last.toUtc = w.utcDate;
      if (w.kind === "week") last.weeks++;
      last.peakRating = Math.max(last.peakRating, w.rating);
      last.provisional &&= w.provisional;
      continue;
    }
    if (last && last.season === w.season) changes++;
    reigns.push({
      team: teamOf(w.teamId),
      season: w.season,
      fromUtc: w.utcDate,
      toUtc: w.utcDate,
      weeks: w.kind === "week" ? 1 : 0,
      peakRating: w.rating,
      current: false,
      provisional: w.provisional,
    });
  }
  const latest = reigns.at(-1);
  if (latest && weeks.at(-1)?.kind === "today") latest.current = true;

  const counted = new Map<number, number>();
  for (const w of weeks) {
    if (w.kind === "week" && !w.provisional)
      counted.set(w.teamId, (counted.get(w.teamId) ?? 0) + 1);
  }
  const totals = [...counted]
    .map(([id, n]) => ({ team: teamOf(id), weeks: n }))
    .sort((a, b) => b.weeks - a.weeks || a.team.name.localeCompare(b.team.name));
  const longest =
    reigns
      .filter((r) => !r.provisional)
      .reduce<NumberOneReign | null>((acc, r) => (!acc || r.weeks > acc.weeks ? r : acc), null) ??
    null;

  return {
    weeks,
    reigns,
    totals,
    longest,
    changes,
    seasons: [...new Set(weeks.map((w) => w.season))],
  };
}
