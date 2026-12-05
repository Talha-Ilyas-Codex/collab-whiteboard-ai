import { initials } from "../lib/user";

export function Avatar({ name, color, size = 30, ring = false }: { name: string; color: string; size?: number; ring?: boolean }) {
  return (
    <span
      className={ring ? "avatar avatar-ring" : "avatar"}
      style={{ background: color, width: size, height: size, fontSize: size * 0.4 }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
