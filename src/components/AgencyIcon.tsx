"use client";
import { Building2, Construction, Droplets, HardHat, Landmark, Leaf, Route, Siren, Trash2, Waves, Zap } from "lucide-react";
import type { ComponentType } from "react";

type IconType = ComponentType<{ size?: number | string; "aria-hidden"?: boolean; strokeWidth?: number | string }>;
type Visual = { Icon: IconType; color: string };

/** One recognisable icon and colour per agency, so tiles and cards can be told apart at a glance. */
const BY_CODE: Record<string, Visual> = {
  FERMA:   { Icon: Route,        color: "#5b6ee1" }, // federal roads
  MOW:     { Icon: HardHat,      color: "#4f6f95" }, // ministry of works
  KWARMA:  { Icon: Construction, color: "#b9772f" }, // state road maintenance
  KWEPA:   { Icon: Leaf,         color: "#2e9d73" }, // environmental protection
  WASTE:   { Icon: Trash2,       color: "#7a8793" }, // waste management
  KWWC:    { Icon: Droplets,     color: "#2f7fe0" }, // state water corporation
  RUWASSA: { Icon: Waves,        color: "#17a2b8" }, // rural water and sanitation
  LGC:     { Icon: Landmark,     color: "#8e5bd6" }, // local government councils
  SEMA:    { Icon: Siren,        color: "#d6455d" }, // emergency management
  DISCO:   { Icon: Zap,          color: "#c9a227" }, // electricity distribution
};

// If an agency is added later (or a code changes), fall back to its name so it still gets a sensible icon.
const BY_NAME: [RegExp, Visual][] = [
  [/water|sanitation/i, BY_CODE.KWWC],
  [/emergency|disaster/i, BY_CODE.SEMA],
  [/environment|forest|park/i, BY_CODE.KWEPA],
  [/waste|refuse|sanitation/i, BY_CODE.WASTE],
  [/electric|power|energy/i, BY_CODE.DISCO],
  [/federal.*road/i, BY_CODE.FERMA],
  [/road|highway/i, BY_CODE.KWARMA],
  [/works|housing|infrastructure/i, BY_CODE.MOW],
  [/council|local government|lga/i, BY_CODE.LGC],
];
const FALLBACK: Visual = { Icon: Building2, color: "#6b7a90" };

export function agencyVisual(code: string | null | undefined, name?: string | null): Visual {
  if (code && BY_CODE[code]) return BY_CODE[code];
  if (name) for (const [re, v] of BY_NAME) if (re.test(name)) return v;
  return FALLBACK;
}

/** The agency's icon in a tinted rounded square. */
export default function AgencyIcon({ code, name, size = 18 }: { code?: string | null; name?: string | null; size?: number }) {
  const { Icon, color } = agencyVisual(code, name);
  return (
    <span aria-hidden style={{ flex: "none", width: size + 16, height: size + 16, borderRadius: 10, display: "inline-grid", placeItems: "center", background: `${color}26`, color }}>
      <Icon size={size} aria-hidden />
    </span>
  );
}
