import { RootShell, rootMetadata, rootViewport } from "@/views/root-layout";

export const metadata = rootMetadata("es");
export const viewport = rootViewport;

/** Spanish test pages: home, La Liga, its predictions and table calculator, Champions League calculator. */
export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return <RootShell locale="es">{children}</RootShell>;
}
