import { Boxes, Warehouse, Wind } from "lucide-react";
import board from "./KqWarehousePilotage.module.css";

const rooms = [
  { id: "warehouse", label: "Entrepôt", href: "/arene/placard?view=workshop", Icon: Warehouse },
  { id: "drying", label: "Séchoir", href: "/arene/placard?view=workshop&section=drying", Icon: Wind },
  { id: "storage", label: "Stockage", href: "/arene/placard?view=workshop&section=storage", Icon: Boxes },
] as const;

export type KqFarmRoomId = typeof rooms[number]["id"];

export function KqFarmRoomSwitch({ current, busy = false, roomLinks }: { current: KqFarmRoomId; busy?: boolean; roomLinks?: Partial<Record<KqFarmRoomId, string>> }) {
  return <nav className={board.farmRoomSwitch} data-farm-room-switch data-kq-palette="choices" aria-label="Changer de pièce">
    {rooms.map(({ id, label, href, Icon }) => {
      const content = <><Icon size={16} aria-hidden="true" /><span>{label}</span></>;
      if (id === current) return <span key={id} className={board.control} data-primary aria-current="page" data-farm-room={id}>{content}</span>;
      if (busy) return <span key={id} className={board.control} aria-disabled="true" data-farm-room={id}>{content}</span>;
      return <a key={id} className={board.control} href={roomLinks?.[id] ?? href} data-farm-room={id}>{content}</a>;
    })}
  </nav>;
}
