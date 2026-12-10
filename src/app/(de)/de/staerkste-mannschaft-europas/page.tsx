import { strongestTeamMetadata, StrongestTeamView } from "@/views/strongest-team";

export async function generateMetadata() {
  return strongestTeamMetadata("de");
}

export default function Page() {
  return <StrongestTeamView locale="de" />;
}
