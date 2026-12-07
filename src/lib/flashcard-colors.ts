export const FLASHCARD_COLORS = [
  "blue",
  "emerald",
  "amber",
  "purple",
  "rose",
  "cyan",
] as const;

export type FlashcardColor = (typeof FLASHCARD_COLORS)[number];

export interface FlashcardColorMeta {
  id: FlashcardColor;
  label: string;
  meaning: string;
  hex: string;
  bgSoft: string;
  borderSoft: string;
  icon: string;
}

export const FLASHCARD_COLOR_MAP: Record<FlashcardColor, FlashcardColorMeta> = {
  blue: {
    id: "blue",
    label: "Core Concept",
    meaning: "Definitions, key principles & mental models",
    hex: "#3b82f6",
    bgSoft: "rgba(59, 130, 246, 0.08)",
    borderSoft: "rgba(59, 130, 246, 0.35)",
    icon: "fa-solid fa-cube",
  },
  emerald: {
    id: "emerald",
    label: "Fact & Example",
    meaning: "Concrete examples, evidence & real-world cases",
    hex: "#10b981",
    bgSoft: "rgba(16, 185, 129, 0.08)",
    borderSoft: "rgba(16, 185, 129, 0.35)",
    icon: "fa-solid fa-seedling",
  },
  amber: {
    id: "amber",
    label: "Formula & Rule",
    meaning: "Equations, syntax, laws & must-know steps",
    hex: "#f59e0b",
    bgSoft: "rgba(245, 158, 11, 0.09)",
    borderSoft: "rgba(245, 158, 11, 0.38)",
    icon: "fa-solid fa-bolt",
  },
  purple: {
    id: "purple",
    label: "Process & Flow",
    meaning: "How things work, mechanisms & cause-effect",
    hex: "#8b5cf6",
    bgSoft: "rgba(139, 92, 246, 0.08)",
    borderSoft: "rgba(139, 92, 246, 0.35)",
    icon: "fa-solid fa-diagram-project",
  },
  rose: {
    id: "rose",
    label: "Pitfall & Trap",
    meaning: "Common mistakes, exceptions & exam warnings",
    hex: "#f43f5e",
    bgSoft: "rgba(244, 63, 94, 0.08)",
    borderSoft: "rgba(244, 63, 94, 0.35)",
    icon: "fa-solid fa-triangle-exclamation",
  },
  cyan: {
    id: "cyan",
    label: "Compare & Link",
    meaning: "Contrasts, analogies & cross-topic connections",
    hex: "#06b6d4",
    bgSoft: "rgba(6, 182, 212, 0.08)",
    borderSoft: "rgba(6, 182, 212, 0.35)",
    icon: "fa-solid fa-code-compare",
  },
};

export function isFlashcardColor(val: unknown): val is FlashcardColor {
  return typeof val === "string" && (FLASHCARD_COLORS as readonly string[]).includes(val);
}

/**
 * Resolves a card's color: uses its stored color if valid, otherwise infers a
 * semantic memory color from its text/tags so legacy decks are also color-coded.
 */
export function resolveCardColor(
  card: { color?: string | null; front?: string; back?: string; tags?: string[] },
  fallbackIndex = 0
): FlashcardColor {
  if (isFlashcardColor(card.color)) return card.color;

  const text = `${card.front ?? ""} ${card.back ?? ""} ${(card.tags ?? []).join(" ")}`.toLowerCase();
  if (/\b(avoid|trap|mistake|error|warning|never|exception|pitfall|wrong)\b/.test(text)) return "rose";
  if (/\b(formula|equation|rule|law|syntax|calculate|compute|o\(|complexity)\b/.test(text)) return "amber";
  if (/\b(compare|versus|vs\.?|difference|contrast|similar|analogy|between)\b/.test(text)) return "cyan";
  if (/\b(process|step|stage|cycle|flow|how does|mechanism|pipeline|pathway)\b/.test(text)) return "purple";
  if (/\b(example|for instance|e\.g\.|case|fact|year|value|number)\b/.test(text)) return "emerald";

  return FLASHCARD_COLORS[Math.abs(fallbackIndex) % FLASHCARD_COLORS.length];
}
