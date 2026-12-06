import { championsLeagueMetadata, ChampionsLeagueView } from "@/views/champions-league";

export function generateMetadata() {
  return championsLeagueMetadata("en");
}

export default function Page() {
  return <ChampionsLeagueView locale="en" />;
}
