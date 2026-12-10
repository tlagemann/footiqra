import { SPANISH_LEAGUES } from "@/i18n";
import { leagueMetadata, leagueStaticParams, LeagueView } from "@/views/league";

type Props = { params: Promise<{ league: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return leagueStaticParams().filter((p) => SPANISH_LEAGUES.has(p.league));
}

export async function generateMetadata({ params }: Props) {
  return leagueMetadata("es", (await params).league);
}

export default async function Page({ params }: Props) {
  return <LeagueView locale="es" slug={(await params).league} />;
}
