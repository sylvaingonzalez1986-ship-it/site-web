import Image from "next/image";

/** The same artwork on the actual tasting notebook and its small navigation sign. */
export function ContestNotebookIllustration({decorative = false, className, sizes}: {
  decorative?: boolean; className?: string; sizes?: string;
}) {
  return <Image src="/contest/mascot/tasting/tasting-start.png"
    alt={decorative ? "" : "La mascotte avec son carnet"} width={390} height={463}
    sizes={sizes ?? (decorative ? "110px" : "(max-width: 600px) 140px, 190px")}
    preload={!decorative} className={className} />;
}
