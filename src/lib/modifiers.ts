import {
  STAT_KEYS,
  STAT_LABELS,
  StatKey,
  StatModifier,
  ModTarget,
} from "@/lib/types";

// Internal draft uses "all" sentinel for stat to mean "all six stats".
// It is expanded into one modifier per stat when committed.
export type StatChoice = StatKey | "all";
export type DraftMod = Omit<StatModifier, "stat"> & { stat?: StatChoice };

export const TARGET_OPTIONS: ModTarget[] = [
  "stat",
  "ac",
  "dc",
  "weaponAttack",
  "spellAttack",
  "damage",
  "save",
  "skill",
  "extraAction",
  "bonusAction",
  "speed",
  "jump",
  "advantage",
  "spellSlot",
];

/** Expand any { stat: "all" } draft into one entry per ability score. */
export function expandMods(mods: DraftMod[]): StatModifier[] {
  const out: StatModifier[] = [];
  for (const m of mods) {
    const target = m.target ?? "stat";
    if ((target === "stat" || target === "save") && m.stat === "all") {
      for (const k of STAT_KEYS) {
        out.push({ target, stat: k, delta: m.delta, note: m.note });
      }
    } else {
      out.push({
        target,
        stat: m.stat === "all" ? undefined : (m.stat as StatKey | undefined),
        skill: m.skill,
        delta: m.delta,
        note: m.note,
        op: m.op,
        plusStat: m.plusStat,
        advantage: m.advantage,
        spellLevel: m.spellLevel,
        formula: m.formula,
      });
    }
  }
  return out;
}

/** Short human label for a committed modifier, used for chips. */
export function modifierLabel(m: StatModifier): string {
  const target = m.target ?? "stat";
  // A still-unresolved formula modifier shows its expression; once active it's
  // resolved to a number (formula stripped) and shows the numeric delta.
  const sign = m.formula
    ? `ƒ ${m.formula}`
    : m.delta >= 0
      ? `+${m.delta}`
      : `${m.delta}`;
  switch (target) {
    case "stat":
      return `${(STAT_LABELS[m.stat ?? "str"] ?? "STR").slice(0, 3).toUpperCase()} ${sign}`;
    case "save":
      return `${(STAT_LABELS[m.stat ?? "str"] ?? "STR").slice(0, 3).toUpperCase()} SAVE ${sign}`;
    case "skill":
      return `${m.skill ?? "Skill"} ${sign}`;
    case "ac":
      if (m.op === "set")
        return `AC =${m.delta}${m.plusStat ? "+" + m.plusStat.toUpperCase() : ""}`;
      return `AC ${sign}`;
    case "dc":
      return `DC ${sign}`;
    case "spellAttack":
      return `Spell Hit ${sign}`;
    case "weaponAttack":
      return `Weapon Hit ${sign}`;
    case "damage":
      return `DMG ${sign}`;
    case "extraAction":
      return `Action ${sign}`;
    case "bonusAction":
      return `Bonus Action ${sign}`;
    case "speed":
      return m.op === "mult" ? `Speed ×${m.delta}` : `Speed ${sign}`;
    case "jump":
      return m.op === "mult" ? `Jump ×${m.delta}` : `Jump ${sign}`;
    case "advantage":
      return `${m.advantage === "disadvantage" ? "Disadv" : "Adv"}: ${m.note || "roll"}`;
    case "spellSlot":
      return `L${m.spellLevel ?? 1} slot ${sign}`;
  }
}
