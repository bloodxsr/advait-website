export type DivisionTheme = {
  accent: string;
  soft: string;
  border: string;
};

const THEMES: Record<string, DivisionTheme> = {
  RED: { accent: "#ff5c5c", soft: "rgba(255,92,92,.14)", border: "rgba(255,92,92,.55)" },
  OPS: { accent: "#55c2ff", soft: "rgba(85,194,255,.14)", border: "rgba(85,194,255,.55)" },
  EVED: { accent: "#ffb84d", soft: "rgba(255,184,77,.14)", border: "rgba(255,184,77,.55)" },
  Creatives: { accent: "#b78cff", soft: "rgba(183,140,255,.14)", border: "rgba(183,140,255,.55)" },
  GameVeda: { accent: "#55dc9b", soft: "rgba(85,220,155,.14)", border: "rgba(85,220,155,.55)" },
};

export function getDivisionTheme(division?: string | null): DivisionTheme {
  if (!division) return THEMES.RED;
  return THEMES[division] || {
    accent: "#7dd3fc",
    soft: "rgba(125,211,252,.14)",
    border: "rgba(125,211,252,.55)",
  };
}

export function getPointsBadge(points: number): { label: string; tier: string } {
  if (points >= 1000) return { label: "Top Builder", tier: "Tier 1" };
  if (points >= 700) return { label: "Core Member", tier: "Tier 2" };
  if (points >= 400) return { label: "Skilled Builder", tier: "Tier 3" };
  if (points >= 200) return { label: "Active Builder", tier: "Tier 4" };
  if (points >= 100) return { label: "New Member", tier: "Tier 5" };
  return { label: "New Builder", tier: "Starter" };
}
