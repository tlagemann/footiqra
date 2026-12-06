import { tableCalculatorIndexMetadata, TableCalculatorIndexView } from "@/views/table-calculator";

export function generateMetadata() {
  return tableCalculatorIndexMetadata("de");
}

export default function Page() {
  return <TableCalculatorIndexView locale="de" />;
}
