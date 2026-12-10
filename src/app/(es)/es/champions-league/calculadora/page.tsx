import {
  championsLeagueCalculatorMetadata,
  ChampionsLeagueCalculatorView,
} from "@/views/table-calculator";

export async function generateMetadata() {
  return championsLeagueCalculatorMetadata("es");
}

export default function Page() {
  return <ChampionsLeagueCalculatorView locale="es" />;
}
