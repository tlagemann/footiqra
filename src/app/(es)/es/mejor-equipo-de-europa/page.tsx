import { strongestTeamMetadata, StrongestTeamView } from "@/views/strongest-team";

export async function generateMetadata() {
  return strongestTeamMetadata("es");
}

export default function Page() {
  return <StrongestTeamView locale="es" />;
}
