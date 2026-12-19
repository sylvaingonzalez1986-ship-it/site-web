import { KqLanguageScope } from "@/components/placard/KqLanguage";
import "@/components/placard/kq-estran.css";
import { KqEstranArt } from "@/components/placard/KqPrintedArt";
import type { ReactNode } from "react";

export default function ArenaLayout({ children }: { children: ReactNode }) {
  // The game owns its tutorial in PlacardPlayerShell; arena pages stay independent.
  return <KqEstranArt><KqLanguageScope>{children}</KqLanguageScope></KqEstranArt>;
}
