import { SPANISH_LEAGUES } from "@/i18n";
import {
  leaguePredictionsMetadata,
  leaguePredictionsStaticParams,
  LeaguePredictionsView,
} from "@/views/league-predictions";

type Props = { params: Promise<{ league: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return leaguePredictionsStaticParams().filter((p) => SPANISH_LEAGUES.has(p.league));
}

export async function generateMetadata({ params }: Props) {
  return leaguePredictionsMetadata("es", (await params).league);
}

export default async function Page({ params }: Props) {
  return <LeaguePredictionsView locale="es" slug={(await params).league} />;
}
