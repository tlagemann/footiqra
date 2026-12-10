import type { Metadata } from "next";
import { getSiteUrl, SITE, SOCIAL, OWNER } from "@/config/site";
import { spanishPath, type Locale } from "@/i18n";

/** Longest page title that still shows in full in Google results (roughly). */
export const MAX_TITLE_LENGTH = 60;
const BRAND_SUFFIX = ` | ${SITE.name}`;

/**
 * The brand suffix from the root layout's title template is only added when the
 * whole title still fits; otherwise the page title is used on its own.
 */
export function documentTitle(title: string): Metadata["title"] {
  return title.length + BRAND_SUFFIX.length <= MAX_TITLE_LENGTH ? title : { absolute: title };
}

/**
 * Per-page metadata: canonical URL, hreflang alternates (en, de, x-default)
 * and Open Graph defaults.
 *
 * `paths` holds the page's path in both languages. `image` is the social
 * preview image (see src/og/images.tsx); both languages share it.
 */
export function pageMetadata({
  locale = "en",
  title,
  description,
  path,
  paths,
  noIndex = false,
  image,
}: {
  locale?: Locale;
  title: string;
  description: string;
  /** Path of this page with leading and trailing slash. Defaults to paths[locale]. */
  path?: string;
  /**
   * The page in English and German; omit for pages that exist in one language only.
   * The Spanish version is added automatically where one exists (see spanishPath).
   */
  paths?: { en: string; de: string; es?: string };
  noIndex?: boolean;
  /** Path of the 1200 x 630 preview image, e.g. "/og/team/arsenal-fc.png". */
  image?: string;
}): Metadata {
  const site = getSiteUrl();
  const es = paths ? (paths.es ?? spanishPath(paths.en) ?? undefined) : undefined;
  const all = paths ? { ...paths, ...(es ? { es } : {}) } : undefined;
  const own = path ?? all?.[locale] ?? "/";
  const url = `${site}${own}`;
  const languages = all
    ? {
        en: `${site}${all.en}`,
        de: `${site}${all.de}`,
        ...(all.es ? { es: `${site}${all.es}` } : {}),
        "x-default": `${site}${all.en}`,
      }
    : undefined;
  const images = image ? [{ url: `${site}${image}`, width: 1200, height: 630 }] : undefined;
  return {
    title: documentTitle(title),
    description,
    alternates: { canonical: url, ...(languages ? { languages } : {}) },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE.name,
      type: "website",
      locale: { en: "en_GB", de: "de_DE", es: "es_ES" }[locale],
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(images ? { images: images.map((i) => i.url) } : {}),
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** schema.org BreadcrumbList as JSON-LD. */
export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  const base = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${base}${item.path}`,
    })),
  };
}

/** schema.org Organization (name, URL, logo, social profiles) for the home pages. */
export function organizationJsonLd() {
  const base = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: `${base}/`,
    logo: `${base}/icon.svg`,
    sameAs: Object.values(SOCIAL).map((s) => s.url),
    founder: { "@type": "Person", name: OWNER.name, url: OWNER.url },
    parentOrganization: {
      "@type": "Organization",
      name: OWNER.business.name,
      url: OWNER.business.url,
    },
  };
}
