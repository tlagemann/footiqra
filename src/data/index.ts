import { ELO_MODEL_ID } from "@/ranking";
import {
  computeScorerIndex,
  leagueScorers,
  type LeagueScorer,
  type LeagueScorers,
  type ScorerIndex,
  type ScorerIndexRow,
} from "./scorers";
import "server-only";
import { dataDir, listHistoryDates, readHistoryFile, readTitleRaceFile } from "@/store/fs";
import { loadUefaRanking, type UefaRanking } from "@/uefa";
import { buildTitleRace, playedBefore, type TitleRace, type TitleRaceFile } from "./title-race";
import {
  referenceDate,
  scorerKey,
  utcDay,
  type HistoryFile,
  type HistoryScorer,
  type HistoryTeam,
} from "./history";
import { upcomingForecasts, type MatchForecast } from "./forecasts";
import { loadSnapshotFromDisk } from "./load";
import { computeNumberOneHistory, type NumberOneHistory } from "./number-one";
import { rankChanges, rankHistories, type RankChange, type RankPoint } from "./rank-history";
import { ratingHistory, type RatingPoint } from "./rating-history";
import {
  leagueProjection,
  type LeagueProjection,
  type MatchStakes,
  type ProjectionRow,
  type ZoneChances,
} from "./projection";
import { matchDetail, type MatchDetail } from "./match-detail";
import {
  championsLeagueCalculator,
  tableCalculator,
  type TableCalculatorData,
} from "./table-calculator";
import { LEAGUES } from "@/config/leagues";
import { computePowerRanking, type PowerRanking, type PowerRankingRow } from "./power-ranking";
import {
  archivedMatchIds,
  allLeagueTeams,
  findTeamBySlug,
  competitionMatches,
  competitionTable,
  crestPath,
  leagueTable,
  MATCH_PAGE_WINDOW,
  matchSlugs,
  teamMatches,
  teamsOfLeague,
  type LeagueTable,
  type MatchView,
  type Snapshot,
  type TableRow,
  type TeamSummary,
} from "./repository";
import { highlights, tableVsStrength, type PerformanceGap } from "./table-vs-strength";

/**
 * Read layer used by pages. Pages never call the football API; they read the
 * JSON files committed by the ingestion job, at build time.
 *
 * Missing data is reported as "unavailable" instead of being filled with
 * invented numbers.
 */

export type DataResult<T> =
  { status: "ok"; data: T; lastUpdatedUtc: string } | { status: "unavailable"; reason: string };

export type { HistoryScorer, HistoryTeam, PerformanceGap };
export { scorerKey };
export { MIN_HIGHLIGHT_GAP, topAcrossLeagues } from "./table-vs-strength";
export type { LeagueTable, MatchView, TableRow, TeamSummary, PowerRanking, PowerRankingRow };

const NO_DATA = "No match data has been imported yet.";

let snapshotPromise: Promise<Snapshot> | undefined;

/** Loads all data once per build. */
function loadSnapshot(): Promise<Snapshot> {
  snapshotPromise ??= loadSnapshotFromDisk(dataDir(), process.cwd());
  return snapshotPromise;
}

function ok<T>(snapshot: Snapshot, data: T): DataResult<T> {
  const updated = snapshot.meta.lastSuccessfulRunUtc;
  return updated
    ? { status: "ok", data, lastUpdatedUtc: updated }
    : { status: "unavailable", reason: NO_DATA };
}

let rankingPromise: Promise<PowerRanking> | undefined;

async function loadRanking(): Promise<PowerRanking> {
  rankingPromise ??= loadSnapshot().then(computePowerRanking);
  return rankingPromise;
}

export async function getPowerRanking(): Promise<DataResult<PowerRanking>> {
  const snapshot = await loadSnapshot();
  const ranking = await loadRanking();
  return ranking.matchesUsed > 0
    ? ok(snapshot, ranking)
    : { status: "unavailable", reason: NO_DATA };
}

/** Rank and rating of one team, if it is ranked. */
export async function getTeamRanking(slug: string): Promise<PowerRankingRow | undefined> {
  const ranking = await loadRanking();
  return ranking.matchesUsed > 0 ? ranking.rows.find((r) => r.team.slug === slug) : undefined;
}

export async function getLeagueTeams(leagueSlug: string): Promise<DataResult<TeamSummary[]>> {
  const snapshot = await loadSnapshot();
  const teams = teamsOfLeague(snapshot, leagueSlug);
  return teams.length > 0 ? ok(snapshot, teams) : { status: "unavailable", reason: NO_DATA };
}

export interface TeamProfile {
  team: TeamSummary;
  results: MatchView[];
  fixtures: MatchView[];
}

export async function getTeam(slug: string): Promise<DataResult<TeamProfile>> {
  const snapshot = await loadSnapshot();
  const team = findTeamBySlug(snapshot, slug);
  if (!team) return { status: "unavailable", reason: "Team not found." };
  // Reference time for "upcoming" = the data snapshot, so builds are reproducible.
  const asOf = new Date(snapshot.meta.lastSuccessfulRunUtc ?? Date.now());
  return ok(snapshot, { team, ...teamMatches(snapshot, slug, asOf) });
}

/** Slugs to prerender at build time. */
export async function getAllTeamSlugs(): Promise<string[]> {
  return allLeagueTeams(await loadSnapshot()).map((t) => t.slug);
}

export async function getLastUpdated(): Promise<string | null> {
  return (await loadSnapshot()).meta.lastSuccessfulRunUtc;
}

/** Official league table, if one has been fetched. */
export async function getLeagueTable(leagueSlug: string): Promise<LeagueTable | undefined> {
  return leagueTable(await loadSnapshot(), leagueSlug);
}

export interface LeaguePerformance {
  leagueSlug: string;
  gaps: PerformanceGap[];
  over: PerformanceGap[];
  under: PerformanceGap[];
}

/** Table vs. strength for one league, if both a table and ratings exist. */
export async function getTableVsStrength(
  leagueSlug: string,
  limit = 3,
): Promise<LeaguePerformance | undefined> {
  const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
  const table = leagueTable(snapshot, leagueSlug);
  if (!table || ranking.matchesUsed === 0) return undefined;
  const gaps = tableVsStrength(leagueSlug, table, ranking.rows);
  if (gaps.length === 0) return undefined;
  return { leagueSlug, gaps, ...highlights(gaps, limit) };
}

/** Table vs. strength for all covered leagues that have data. */
export async function getAllTableVsStrength(limit = 3): Promise<LeaguePerformance[]> {
  const all = await Promise.all(LEAGUES.map((l) => getTableVsStrength(l.slug, limit)));
  return all.filter((x): x is LeaguePerformance => x !== undefined);
}

/** Ranking history from about a week before the current data, if recorded. */
export interface HistoryReference {
  date: string;
  teams: ReadonlyMap<string, HistoryTeam>;
  /** Scorer power ranking of that day by scorerKey(); undefined before it was recorded. */
  scorers?: ReadonlyMap<string, HistoryScorer>;
}

let referencePromise: Promise<HistoryReference | undefined> | undefined;

export function getWeekAgo(): Promise<HistoryReference | undefined> {
  referencePromise ??= (async () => {
    const snapshot = await loadSnapshot();
    const current = snapshot.meta.lastSuccessfulRunUtc;
    if (!current) return undefined;
    const date = referenceDate(await listHistoryDates(dataDir()), utcDay(current), 7);
    if (!date) return undefined;
    const file = await readHistoryFile<HistoryFile>(dataDir(), date);
    // Ranks from another rating model are not comparable.
    if (file && file.model !== ELO_MODEL_ID) return undefined;
    return file
      ? {
          date,
          teams: new Map(file.teams.map((t) => [t.slug, t])),
          scorers: file.scorers
            ? new Map(file.scorers.map((s) => [scorerKey(s.leagueSlug, s.playerId), s]))
            : undefined,
        }
      : undefined;
  })();
  return referencePromise;
}

export type { MatchForecast, RankChange };
export { RANK_CHANGE_DAYS } from "./rank-history";

let numberOnePromise: Promise<NumberOneHistory | null> | undefined;

/** Europe's number one week by week since the first season in the data (see number-one.ts). */
export function getNumberOneHistory(): Promise<NumberOneHistory | null> {
  numberOnePromise ??= (async () => {
    const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
    const asOf = snapshot.meta.lastSuccessfulRunUtc;
    if (!asOf || ranking.matchesUsed === 0) return null;
    const teams = { ...snapshot.archivedTeams, ...snapshot.teams.teams };
    return computeNumberOneHistory(ranking, teams, asOf);
  })();
  return numberOnePromise;
}

export type { NumberOneHistory, NumberOneReign, NumberOneWeek } from "./number-one";

let rankChangesPromise: Promise<Map<number, RankChange>> | undefined;

/** Change of every club's power ranking position over 7 and 30 days, by team id. */
export function getRankChanges(): Promise<Map<number, RankChange>> {
  rankChangesPromise ??= (async () => {
    const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
    const asOf = snapshot.meta.lastSuccessfulRunUtc;
    if (!asOf || ranking.matchesUsed === 0) return new Map();
    return rankChanges(ranking, asOf);
  })();
  return rankChangesPromise;
}

let forecastsPromise: Promise<MatchForecast[]> | undefined;

/** All upcoming forecasts after the current data timestamp (reproducible builds). */
export function getUpcomingForecasts(): Promise<MatchForecast[]> {
  forecastsPromise ??= (async () => {
    const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
    const asOf = snapshot.meta.lastSuccessfulRunUtc;
    if (!asOf || ranking.matchesUsed === 0) return [];
    return upcomingForecasts(snapshot, ranking, new Date(asOf));
  })();
  return forecastsPromise;
}

export async function getForecastRecord() {
  return (await loadRanking()).forecastRecord;
}

export { biggestMatches, nextWindow } from "./forecasts";

export type { MatchDetail };

/**
 * Match pages with the time their content last changed, for the sitemap.
 * Upcoming matches change with every data update (forecast, form, table);
 * played matches last changed when the result came in, about 3 hours after kickoff.
 */
export async function getMatchSitemapEntries(): Promise<{ slug: string; lastModified: string }[]> {
  const snapshot = await loadSnapshot();
  const asOf = snapshot.meta.lastSuccessfulRunUtc;
  if (!asOf) return [];
  const slugs = matchSlugs(snapshot);
  const hour = 3600 * 1000;
  const isPlayed = (status: string) => status === "FINISHED" || status === "AWARDED";
  // Last time each club played: its form, rating and table change then, and with
  // them the content of its upcoming match pages.
  const lastPlayed = new Map<number, number>();
  for (const file of snapshot.matchFiles) {
    for (const m of file.matches) {
      if (!isPlayed(m.status)) continue;
      const t = Date.parse(m.utcDate) + 3 * hour;
      for (const id of [m.homeTeamId, m.awayTeamId]) {
        if (t > (lastPlayed.get(id) ?? 0)) lastPlayed.set(id, t);
      }
    }
  }
  const asOfMs = Date.parse(asOf);
  const entries: { slug: string; lastModified: string }[] = [];
  for (const file of snapshot.matchFiles) {
    for (const m of file.matches) {
      const slug = slugs.get(m.id);
      if (!slug) continue;
      const kickoff = Date.parse(m.utcDate);
      // The provider touches lastUpdated of every match daily, so it is no use here.
      // Upcoming pages are rebuilt every few hours, but only count as changed when the
      // page appeared or one of the two clubs played: a lastmod that moves on every
      // run teaches search engines to ignore it.
      const changed = isPlayed(m.status)
        ? kickoff + 3 * hour
        : Math.max(
            kickoff - MATCH_PAGE_WINDOW.futureDays * 24 * hour,
            Math.min(lastPlayed.get(m.homeTeamId) ?? 0, kickoff),
            Math.min(lastPlayed.get(m.awayTeamId) ?? 0, kickoff),
          );
      entries.push({ slug, lastModified: new Date(Math.min(changed, asOfMs)).toISOString() });
    }
  }
  return entries;
}

/** Slugs of all match pages. */
export async function getAllMatchSlugs(): Promise<string[]> {
  return [...matchSlugs(await loadSnapshot()).values()];
}

/** Slugs of match pages that are not archive pages (these get their own social image). */
export async function getCurrentMatchSlugs(): Promise<string[]> {
  const snapshot = await loadSnapshot();
  const archived = archivedMatchIds(snapshot);
  return [...matchSlugs(snapshot)].filter(([id]) => !archived.has(id)).map(([, slug]) => slug);
}

export async function getMatch(slug: string): Promise<MatchDetail | undefined> {
  const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
  const asOf = new Date(snapshot.meta.lastSuccessfulRunUtc ?? Date.now());
  return matchDetail(snapshot, ranking, slug, asOf);
}

export type { LeagueProjection, MatchStakes, ProjectionRow, ZoneChances };

const projectionCache = new Map<string, Promise<LeagueProjection | undefined>>();

/** Simulated final table of a league, computed once per build. */
export function getLeagueProjection(leagueSlug: string): Promise<LeagueProjection | undefined> {
  let cached = projectionCache.get(leagueSlug);
  if (!cached) {
    cached = Promise.all([loadSnapshot(), loadRanking()]).then(([snapshot, ranking]) =>
      leagueProjection(snapshot, ranking, leagueSlug),
    );
    projectionCache.set(leagueSlug, cached);
  }
  return cached;
}

export interface ChampionsLeagueData {
  season: number | null;
  table: LeagueTable | undefined;
  results: MatchView[];
  fixtures: MatchView[];
  /** Covered clubs that play in the competition, in power ranking order. */
  clubs: PowerRankingRow[];
}

/** Champions League overview: table, latest results, next matches. */
export async function getChampionsLeague(): Promise<ChampionsLeagueData> {
  const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
  const files = snapshot.matchFiles.filter((f) => f.competition === "CL");
  const file = files.reduce<(typeof files)[number] | undefined>(
    (a, f) => (!a || f.season > a.season ? f : a),
    undefined,
  );
  if (!file) return { season: null, table: undefined, results: [], fixtures: [], clubs: [] };
  const views = competitionMatches(snapshot, file);
  const asOf = Date.parse(snapshot.meta.lastSuccessfulRunUtc ?? "") || Date.now();
  const results = views
    .filter((m) => m.status === "FINISHED" && m.homeGoals !== null)
    .sort((a, b) => Date.parse(b.utcDate) - Date.parse(a.utcDate) || b.id - a.id);
  const fixtures = views
    .filter(
      (m) => (m.status === "SCHEDULED" || m.status === "TIMED") && Date.parse(m.utcDate) >= asOf,
    )
    .sort((a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate) || a.id - b.id);
  const ids = new Set(file.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
  return {
    season: file.season,
    table: competitionTable(snapshot, "CL"),
    results,
    fixtures,
    clubs: ranking.rows.filter((r) => ids.has(r.team.id)),
  };
}

export type { RatingPoint };

export async function getRatingHistory(teamSlug: string): Promise<RatingPoint[]> {
  const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
  const team = ranking.rows.find((r) => r.team.slug === teamSlug);
  return team
    ? ratingHistory(
        snapshot,
        ranking,
        team.team.id,
        snapshot.meta.lastSuccessfulRunUtc ?? undefined,
      )
    : [];
}

export type { RankPoint };

let rankHistoryPromise: Promise<Map<number, RankPoint[]>> | undefined;

/** Weekly power ranking positions of one club this season. */
export async function getRankHistory(teamSlug: string): Promise<RankPoint[]> {
  rankHistoryPromise ??= Promise.all([loadSnapshot(), loadRanking()]).then(([snapshot, ranking]) =>
    rankHistories(ranking, snapshot.meta.lastSuccessfulRunUtc ?? new Date().toISOString()),
  );
  const ranking = await loadRanking();
  const team = ranking.rows.find((r) => r.team.slug === teamSlug);
  return team ? ((await rankHistoryPromise).get(team.team.id) ?? []) : [];
}

export type { LeagueScorer, LeagueScorers, ScorerIndex, ScorerIndexRow };

/** League top scorers (provider's list, league goals only); shared ranks for equal goals. */
export async function getLeagueScorers(leagueSlug: string): Promise<LeagueScorers | undefined> {
  return leagueScorers(await loadSnapshot(), leagueSlug);
}

/** Scorer power ranking across all leagues (see ranking/scorer-index.ts). */
export async function getScorerIndex(): Promise<ScorerIndex> {
  const [snapshot, ranking] = await Promise.all([loadSnapshot(), loadRanking()]);
  return computeScorerIndex(snapshot, ranking);
}

export type { TableCalculatorData };

/** Official table and all open fixtures of a league, for the table calculator. */
export async function getTableCalculator(
  leagueSlug: string,
): Promise<TableCalculatorData | undefined> {
  const snapshot = await loadSnapshot();
  return tableCalculator(snapshot, matchSlugs(snapshot), leagueSlug);
}

/** Calculator data for the Champions League league phase. */
export async function getChampionsLeagueCalculator(): Promise<TableCalculatorData | undefined> {
  const snapshot = await loadSnapshot();
  return championsLeagueCalculator(snapshot, matchSlugs(snapshot));
}

export type { TitleRace };

const titleRaceCache = new Map<string, Promise<TitleRace | null>>();

/**
 * How the title chances of a league developed this season: the stored weekly
 * checkpoints (npm run title-race) plus today's chances from the predicted table.
 */
export function getTitleRace(leagueSlug: string): Promise<TitleRace | null> {
  let cached = titleRaceCache.get(leagueSlug);
  if (!cached) {
    cached = (async () => {
      const [snapshot, projection] = await Promise.all([
        loadSnapshot(),
        getLeagueProjection(leagueSlug),
      ]);
      if (!projection) return null;
      const file = await readTitleRaceFile<TitleRaceFile>(dataDir(), projection.season);
      if (!file || file.season !== projection.season) return null;
      const idBySlug = new Map(
        Object.entries(snapshot.teams.teams).map(([id, t]) => [t.slug, Number(id)]),
      );
      const league = LEAGUES.find((l) => l.slug === leagueSlug)!;
      const matches =
        snapshot.matchFiles.find(
          (f) =>
            f.competition === league.providerCodes.footballData && f.season === projection.season,
        )?.matches ?? [];
      const at = Date.parse(snapshot.meta.lastSuccessfulRunUtc ?? "");
      const live = Number.isNaN(at)
        ? null
        : {
            at,
            played: playedBefore(matches, Infinity),
            chances: new Map(
              projection.rows
                .filter((r) => idBySlug.has(r.team.slug))
                .map((r) => [idBySlug.get(r.team.slug)!, r.title]),
            ),
          };
      return buildTitleRace(leagueSlug, file, live, (id) => {
        const t = snapshot.teams.teams[String(id)];
        return t
          ? { slug: t.slug, name: t.shortName || t.name, crest: crestPath(snapshot, id) }
          : undefined;
      });
    })();
    titleRaceCache.set(leagueSlug, cached);
  }
  return cached;
}

export type { UefaRanking };

let uefaPromise: Promise<UefaRanking | null> | undefined;

/** UEFA five-season association ranking from content/uefa (see src/uefa/index.ts). */
export function getUefaRanking(): Promise<UefaRanking | null> {
  uefaPromise ??= loadSnapshot().then((snapshot) =>
    loadUefaRanking(
      (season) => snapshot.matchFiles.find((f) => f.competition === "CL" && f.season === season),
      (id) => snapshot.teams.teams[String(id)]?.name ?? `team ${id}`,
    ),
  );
  return uefaPromise;
}
