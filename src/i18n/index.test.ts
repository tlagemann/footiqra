import { describe, expect, it } from "vitest";
import {
  counterpart,
  fmtChance,
  fmtInt,
  fromSpanishPath,
  ordinal,
  paths,
  signed,
  spanishPath,
  tr,
} from "./index";

describe("paths", () => {
  it("builds English paths at the root and German paths under /de/", () => {
    expect(paths("en").projection("bundesliga")).toBe("/leagues/bundesliga/projection/");
    expect(paths("de").projection("bundesliga")).toBe("/de/ligen/bundesliga/tabellenprognose/");
    expect(paths("de").team("fc-bayern-munchen")).toBe("/de/vereine/fc-bayern-munchen/");
    expect(paths("de").home).toBe("/de/");
  });
});

describe("counterpart", () => {
  const cases: [string, string][] = [
    ["/", "/de/"],
    ["/leagues/", "/de/ligen/"],
    ["/leagues/serie-a/", "/de/ligen/serie-a/"],
    ["/leagues/serie-a/projection/", "/de/ligen/serie-a/tabellenprognose/"],
    ["/leagues/serie-a/predictions/", "/de/ligen/serie-a/prognosen/"],
    ["/teams/arsenal-fc/", "/de/vereine/arsenal-fc/"],
    ["/matches/a-vs-b-2026-27/", "/de/spiele/a-vs-b-2026-27/"],
    ["/leagues/serie-a/top-scorers/", "/de/ligen/serie-a/torjaeger/"],
    ["/top-scorers/", "/de/torjaeger/"],
    ["/table-calculator/", "/de/tabellenrechner/"],
    ["/leagues/serie-a/table-calculator/", "/de/ligen/serie-a/tabellenrechner/"],
    ["/champions-league/table-calculator/", "/de/champions-league/tabellenrechner/"],
    ["/top-scorers/power-ranking/", "/de/torjaeger/power-ranking/"],
    ["/top-matches/", "/de/topspiele/"],
    ["/predictions/", "/de/prognosen/"],
    ["/table-vs-strength/", "/de/tabelle-vs-staerke/"],
    ["/methodology/", "/de/methodik/"],
    ["/champions-league/", "/de/champions-league/"],
    ["/legal-notice/", "/de/impressum/"],
    ["/privacy/", "/de/datenschutz/"],
    ["/blog/", "/de/blog/"],
    ["/title-race/", "/de/titelrennen/"],
    ["/uefa-coefficients/", "/de/5-jahres-wertung/"],
    ["/blog/how-the-power-ranking-works/", "/de/blog/how-the-power-ranking-works/"],
  ];
  it.each(cases)("%s <-> %s", (en, de) => {
    expect(counterpart(en, "de")).toBe(de);
    expect(counterpart(de, "en")).toBe(en);
  });
  it("falls back to the home page for unknown paths", () => {
    expect(counterpart("/nope/", "de")).toBe("/de/");
  });
});

describe("formatting", () => {
  it("formats numbers per language", () => {
    expect(fmtInt("en", 10000)).toBe("10,000");
    expect(fmtInt("de", 10000)).toBe("10.000");
    expect(ordinal("en", 2)).toBe("2nd");
    expect(ordinal("en", 13)).toBe("13th");
    expect(ordinal("de", 2)).toBe("2.");
    expect(fmtChance("en", 0.356)).toBe("36%");
    expect(fmtChance("de", 0.356)).toBe("36 %");
    expect(fmtChance("en", 0.001)).toBe("<1%");
    expect(signed(4.4)).toBe("+4");
    expect(signed(-2.6)).toBe("−3");
    expect(signed(16.94, 1, "de")).toBe("+16,9");
  });
});

describe("Spanish test pages", () => {
  it("maps the Spanish pages and nothing else", () => {
    expect(spanishPath("/")).toBe("/es/");
    expect(spanishPath("/leagues/la-liga/")).toBe("/es/ligas/la-liga/");
    expect(spanishPath("/leagues/la-liga/predictions/")).toBe("/es/ligas/la-liga/pronosticos/");
    expect(spanishPath("/leagues/la-liga/table-calculator/")).toBe(
      "/es/ligas/la-liga/calculadora/",
    );
    expect(spanishPath("/champions-league/table-calculator/")).toBe(
      "/es/champions-league/calculadora/",
    );
    expect(spanishPath("/leagues/serie-a/")).toBeNull();
    expect(spanishPath("/teams/fc-barcelona/")).toBeNull();
    expect(fromSpanishPath("/es/ligas/la-liga/calculadora/")).toBe(
      "/leagues/la-liga/table-calculator/",
    );
  });

  it("links Spanish pages to English ones where no Spanish page exists", () => {
    const p = paths("es");
    expect(p.home).toBe("/es/");
    expect(p.league("la-liga")).toBe("/es/ligas/la-liga/");
    expect(p.league("serie-a")).toBe("/leagues/serie-a/");
    expect(p.team("fc-barcelona")).toBe("/teams/fc-barcelona/");
  });

  it("switches between all three languages", () => {
    expect(counterpart("/es/ligas/la-liga/pronosticos/", "de")).toBe(
      "/de/ligen/la-liga/prognosen/",
    );
    expect(counterpart("/es/ligas/la-liga/", "en")).toBe("/leagues/la-liga/");
    expect(counterpart("/de/ligen/la-liga/tabellenrechner/", "es")).toBe(
      "/es/ligas/la-liga/calculadora/",
    );
  });

  it("uses the Spanish argument, else English", () => {
    expect(tr("es", "Table", "Tabelle", "Clasificación")).toBe("Clasificación");
    expect(tr("es", "Table", "Tabelle")).toBe("Table");
    expect(ordinal("es", 3)).toBe("3.º");
    expect(fmtChance("es", 0.356)).toBe("36 %");
  });
});
