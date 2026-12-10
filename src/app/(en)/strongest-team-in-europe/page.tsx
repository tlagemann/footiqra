import { strongestTeamMetadata, StrongestTeamView } from "@/views/strongest-team";

export async function generateMetadata() {
  return strongestTeamMetadata("en");
}

export default function Page() {
  return <StrongestTeamView locale="en" />;
}
