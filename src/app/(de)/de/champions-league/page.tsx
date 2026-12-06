import { championsLeagueMetadata, ChampionsLeagueView } from "@/views/champions-league";

export function generateMetadata() {
  return championsLeagueMetadata("de");
}

export default function Page() {
  return <ChampionsLeagueView locale="de" />;
}
