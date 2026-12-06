import { tableCalculatorIndexMetadata, TableCalculatorIndexView } from "@/views/table-calculator";

export function generateMetadata() {
  return tableCalculatorIndexMetadata("en");
}

export default function Page() {
  return <TableCalculatorIndexView locale="en" />;
}
