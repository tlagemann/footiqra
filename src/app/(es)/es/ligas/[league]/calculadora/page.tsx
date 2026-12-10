import { SPANISH_LEAGUES } from "@/i18n";
import {
  tableCalculatorMetadata,
  tableCalculatorStaticParams,
  TableCalculatorView,
} from "@/views/table-calculator";

type Props = { params: Promise<{ league: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return tableCalculatorStaticParams().filter((p) => SPANISH_LEAGUES.has(p.league));
}

export async function generateMetadata({ params }: Props) {
  return tableCalculatorMetadata("es", (await params).league);
}

export default async function Page({ params }: Props) {
  return <TableCalculatorView locale="es" slug={(await params).league} />;
}
