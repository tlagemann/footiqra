export const SITE = {
  name: "Footiqra",
  tagline: "Power rankings across Europe's top football leagues",
  description:
    "Data-driven power rankings comparing every club in the Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Primeira Liga and Eredivisie on one scale.",
  locale: "en",
} as const;

/** The person and business behind Footiqra (footer, legal notice, structured data). */
export const OWNER = {
  name: "Tim Lagemann",
  url: "https://tim-lagemann.de/",
  business: { name: "Online Creators", url: "https://online-creators.de/" },
} as const;

/** Public social profiles (linked in the footer and listed as `sameAs` in structured data). */
export const SOCIAL = {
  instagram: { label: "Instagram", url: "https://www.instagram.com/footiqra/" },
} as const;

/** Tagline and description per language. */
export const SITE_TEXT = {
  en: { tagline: SITE.tagline, description: SITE.description },
  de: {
    tagline: "Power-Ranking der Top-Fußballligen Europas",
    description:
      "Datenbasiertes Power-Ranking: jeder Verein aus Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Primeira Liga und Eredivisie auf einer Skala.",
  },
  es: {
    tagline: "Power ranking de las mejores ligas de fútbol de Europa",
    description:
      "Power ranking basado en datos: todos los equipos de la Premier League, LaLiga, la Serie A, la Bundesliga, la Ligue 1, la Primeira Liga y la Eredivisie en una sola escala.",
  },
} as const;

/**
 * Public base URL used for canonical links, sitemap and robots.txt.
 * Not a secret, so it may be read anywhere (also at build time).
 * Falls back to localhost so local builds work without configuration.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
