import { Boxes, ChevronDown, Droplets, Expand, SlidersHorizontal, Thermometer, type LucideIcon } from "lucide-react";
import styles from "./KqWarehousePostHarvest.module.css";

const icons: Record<string, LucideIcon> = { air: Droplets, climate: Thermometer, trial: SlidersHorizontal, extension: Expand, equipment: Boxes };

export function KqDryerDisclosureHeading({ kind, title, value }: {
  kind: "air" | "climate" | "trial" | "extension" | "equipment";
  title: string;
  value?: string;
}) {
  const Icon = icons[kind];
  return <summary className={styles.dryerDisclosureHeading} data-dryer-heading={kind}>
    <span className={styles.dryerHeadingIcon}><Icon size={17} aria-hidden="true" /></span>
    <strong>{title}</strong>
    {value && <span className={styles.dryerHeadingValue}>{value}</span>}
    <ChevronDown className={styles.dryerChevron} size={16} aria-hidden="true" />
  </summary>;
}
