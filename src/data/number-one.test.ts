import { describe, expect, it } from "vitest";
import { computeNumberOneHistory } from "./number-one";
import type { TeamSummary } from "./repository";

const team = (id: number, name: string): StoredTeamLike => ({
  id,
  name,
  shortName: name,
  tla: null,
  crest: null,
  slug: name.toLowerCase(),
});
type StoredTeamLike = {
  id: number;
  name: string;
  shortName: string;
  tla: null;
  crest: null;
  slug: string;
};

// Mondays: 2025-08-11, 2025-08-18, 2025-08-25 ...
const entry = (teamId: number, day: string, rating: number) => ({
  teamId: String(teamId),
  kickoffUtc: `${day}T15:00:00.000Z`,
  rating,
});

describe("computeNumberOneHistory", () => {
  const teams = { "1": team(1, "Alpha"), "2": team(2, "Beta"), "3": team(3, "Gamma") };
  const seasonTimelines = [
    {
      season: 2024,
      timeline: [
        entry(1, "2024-08-10", 1600),
        entry(2, "2024-08-10", 1590),
        entry(1, "2024-09-01", 1605),
      ],
    },
    {
      season: 2025,
      timeline: [
        // Season start ratings: Beta's first match is later, but it counts from the start.
        entry(1, "2025-08-09", 1550),
        entry(1, "2025-08-09", 1545),
        entry(2, "2025-08-16", 1580),
        entry(2, "2025-08-16", 1590),
        entry(1, "2025-08-23", 1600),
      ],
    },
  ];
  const rows = [
    { rank: 1, rating: 1601, team: { id: 1, name: "Alpha", shortName: "Alpha" } as TeamSummary },
  ] as never;

  const h = computeNumberOneHistory({ rows, seasonTimelines }, teams, "2025-08-27T12:00:00.000Z");

  it("finds the number one of every week, counting clubs from the season start", () => {
    const season = h.weeks.filter((w) => w.season === 2025);
    expect(season.map((w) => [w.utcDate.slice(0, 10), w.teamId])).toEqual([
      ["2025-08-11", 2],
      ["2025-08-18", 2],
      ["2025-08-25", 1],
      ["2025-08-27", 1],
    ]);
    expect(season.at(-1)!.kind).toBe("today");
  });

  it("groups weeks into reigns that never span two seasons", () => {
    const names = h.reigns.map((r) => [r.season, r.team.name, r.weeks]);
    expect(names).toEqual([
      [2024, "Alpha", 3],
      [2025, "Beta", 2],
      [2025, "Alpha", 1],
    ]);
    expect(h.reigns.at(-1)!.current).toBe(true);
    expect(h.changes).toBe(1);
  });

  it("marks the first weeks of the first season as provisional and leaves them out of totals", () => {
    expect(h.weeks.find((w) => w.season === 2024)!.provisional).toBe(true);
    expect(h.totals.map((t) => [t.team.name, t.weeks])).toEqual([
      ["Beta", 2],
      ["Alpha", 1],
    ]);
    expect(h.longest?.team.name).toBe("Beta");
  });
});
