import raw from "@/data/class-features.json";
import subRaw from "@/data/subclass-features.json";
import slotRaw from "@/data/class-slots.json";

/**
 * Feature-by-level data for the standard 5e classes, from the SRD (via the
 * dnd5eapi). Shape: { "Wizard": { "1": "Spellcasting, Arcane Recovery", … } }.
 */
const CLASS_FEATURES = raw as Record<string, Record<string, string>>;

/** Standard classes we have leveling data for, in display order. */
export const CLASS_NAMES = Object.keys(CLASS_FEATURES);

/** The "type your own" sentinel used by the leveling-track class picker. */
export const CUSTOM_CLASS = "Custom";

/** Features unlocked at `level` for a standard class ("" when none/unknown). */
export const featuresAtLevel = (className: string, level: number): string =>
  CLASS_FEATURES[className]?.[String(level)] ?? "";

// className -> { classLevel -> { spellLevel -> slot count } }. Full casters,
// half-casters (Paladin/Ranger), and Warlock pact magic. Non-casters absent.
const CLASS_SLOTS = slotRaw as Record<
  string,
  Record<string, Record<string, number>>
>;

/** Spell slots a spellcasting class grants at `classLevel`, as
 *  { spellLevel: count }. Empty object for non-casters or levels with none. */
export const classSpellSlots = (
  className: string,
  classLevel: number,
): Record<number, number> => {
  const byLevel = CLASS_SLOTS[className];
  if (!byLevel) return {};
  // The highest table row at or below this class level (0 = none apply yet).
  const key = Math.max(
    0,
    ...Object.keys(byLevel)
      .map(Number)
      .filter((n) => n <= classLevel),
  );
  const row = byLevel[String(key)];
  if (!row) return {};
  const out: Record<number, number> = {};
  for (const [sp, n] of Object.entries(row)) out[Number(sp)] = n;
  return out;
};

const FULL_CASTERS = new Set(["Bard", "Cleric", "Druid", "Sorcerer", "Wizard"]);
const HALF_CASTERS = new Set(["Paladin", "Ranger"]);

/**
 * Spell-slot pools granted by a set of class levels, following 5e multiclass
 * rules: a single caster uses its own class table; multiple casters share ONE
 * pool sized by combined caster level (full levels + half levels ÷2) via the
 * full-caster table; Warlock pact magic is always a separate pool.
 */
export const multiclassSlots = (
  levels: { name: string; level: number }[],
): { level: number; type: string; total: number }[] => {
  const out: { level: number; type: string; total: number }[] = [];
  const push = (type: string, slots: Record<number, number>) => {
    for (const [sp, n] of Object.entries(slots))
      out.push({ level: Number(sp), type, total: n });
  };

  const nonWarlock = levels.filter(
    (x) => FULL_CASTERS.has(x.name) || HALF_CASTERS.has(x.name),
  );
  if (nonWarlock.length === 1) {
    const { name, level } = nonWarlock[0];
    push(name, classSpellSlots(name, level)); // single class → its own table
  } else if (nonWarlock.length > 1) {
    const combined = nonWarlock.reduce(
      (sum, { name, level }) =>
        sum + (FULL_CASTERS.has(name) ? level : Math.floor(level / 2)),
      0,
    );
    // Full-caster table doubles as the multiclass spellcaster table.
    push("Multiclass", classSpellSlots("Wizard", combined));
  }

  const warlock = levels.find((x) => x.name === "Warlock");
  if (warlock)
    push("Warlock (Pact)", classSpellSlots("Warlock", warlock.level));

  return out;
};

interface SubclassInfo {
  /** Class level at which this class picks its subclass. */
  level: number;
  /** What the choice is called, e.g. "Arcane Tradition", "Divine Domain". */
  label: string;
  /** subclass name -> { class-level -> features granted }. */
  options: Record<string, Record<string, string>>;
}

const SUBCLASSES = subRaw as Record<string, SubclassInfo>;

/** Subclass metadata for a standard class (choice level, label, options), or
 *  undefined when the class has no subclass data. */
export const subclassInfo = (className: string): SubclassInfo | undefined =>
  SUBCLASSES[className];

/** Names of the subclasses available for a class. */
export const subclassOptions = (className: string): string[] =>
  Object.keys(SUBCLASSES[className]?.options ?? {});

/** Features a chosen subclass grants at a given class level ("" when none). */
export const subclassFeaturesAt = (
  className: string,
  subclass: string,
  classLevel: number,
): string =>
  SUBCLASSES[className]?.options[subclass]?.[String(classLevel)] ?? "";
