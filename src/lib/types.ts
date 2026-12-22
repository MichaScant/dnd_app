export type StatKey = "str" | "dex" | "con" | "int" | "wis" | "cha";

export const STAT_KEYS: StatKey[] = ["str", "dex", "con", "int", "wis", "cha"];
export const STAT_LABELS: Record<StatKey, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export type Stats = Record<StatKey, number>;
export type SavingThrows = Record<StatKey, boolean>;

export const DEFAULT_SKILLS = [
  "Acrobatics",
  "Animal Handling",
  "Arcana",
  "Athletics",
  "Deception",
  "History",
  "Insight",
  "Intimidation",
  "Investigation",
  "Medicine",
  "Nature",
  "Perception",
  "Performance",
  "Persuasion",
  "Religion",
  "Sleight of Hand",
  "Stealth",
  "Survival",
] as const;

export interface HomebrewClass {
  id: string;
  name: string;
  description: string;
  hitDie: string;
  primaryStat?: StatKey;
}

export interface HomebrewSpell {
  id: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  duration: string;
  description: string;
  prepared?: boolean;
  modifiers?: StatModifier[]; // optional; "cast" turns these into an active effect
  concentration?: boolean; // the spell's effect requires concentration
  resourceId?: string; // a custom front-sheet Resource this spell costs to cast (instead of a slot)
  resourceCost?: number; // how much of that resource one cast consumes
}

export interface HomebrewAbility {
  id: string;
  name: string;
  source: string;
  uses?: string;
  description: string;
}

/**
 * A bonus to walking speed shown on the sheet's Speed calculator — a flat add
 * (e.g. +10 Tabaxi) or a multiplier (e.g. ×2 Haste).
 */
export interface SpeedModifier {
  id: string;
  label: string;
  op: "add" | "mult";
  value: number;
  source?: string; // effect id when injected by a cast spell (auto-removed on end)
}

/** An advantage/disadvantage the character has on some roll (tracking only). */
export interface AdvantageEntry {
  id: string;
  kind: "advantage" | "disadvantage";
  roll: string; // what it applies to, e.g. "Dexterity saving throws"
  source?: string; // effect id when injected by a cast spell (auto-removed on end)
}

/**
 * A custom, campaign-specific resource pool shown on the front sheet — mana,
 * ki, grit, sorcery points, item charges, etc. `max` undefined = uncapped.
 */
export interface Resource {
  id: string;
  name: string;
  current: number;
  max?: number;
}

/**
 * One group of spell slots. A character can have several groups at the same
 * spell level — e.g. separate Wizard and Bard pools — so each carries its own
 * id, level, and (optional) caster class.
 */
export interface SpellSlotTier {
  id: string;
  level: number; // spell tier (1-9)
  total: number;
  used: number;
  type?: string; // caster class the slots belong to, e.g. "Wizard" (optional)
  auto?: boolean; // provisioned & kept in sync from the leveling track (not hand-edited)
}

/** Which equipment slot an item fits (undefined = not slot-equippable). */
export type SlotKind =
  | "Head"
  | "Cloak"
  | "Chest"
  | "Gloves"
  | "Pants"
  | "Boots"
  | "Ring"
  | "Weapon"
  | "Shield"
  | "Miscellaneous";

export type ArmorWeight = "Light" | "Medium" | "Heavy";

export interface WeaponStats {
  category?: string; // e.g. "Martial Melee", "Simple Ranged"
  type?: string; // specific weapon, e.g. "Longsword" (or a homebrew name)
  damage?: string; // damage dice, e.g. "1d8"
  damageType?: string; // e.g. "Slashing"
  range?: string; // e.g. "5 ft" or "80/320"
  versatileDamage?: string; // two-handed damage when Versatile, e.g. "1d10"
  properties?: string[]; // Finesse, Light, Two-Handed, Versatile, …
}

export interface InventoryItem {
  id: string;
  name: string;
  kind: "gear" | "magic" | "custom";
  category: string; // e.g. "Weapon", "Armor", "Wondrous Items"
  rarity?: string; // magic items only
  quantity: number;
  weight?: string; // display string, e.g. "3 lb."
  cost?: string; // display string, e.g. "15 gp"
  description: string;
  slot?: SlotKind; // the equipment slot this item fits
  strengthReq?: number; // minimum Strength score to use without penalty
  armorWeight?: ArmorWeight; // set when the item is armor
  weapon?: WeaponStats; // set when the item is a weapon
  shieldType?: string; // "Light" | "Heavy" — set when the item is a shield
  shieldAc?: number; // AC granted while the shield is equipped
  consumable?: boolean; // potions, scrolls, ammo… — listed apart from the pack
  modifiers?: StatModifier[]; // applied to the character while equipped
}

export type ModTarget =
  | "stat"
  | "ac"
  | "dc"
  | "spellAttack"
  | "weaponAttack"
  | "damage"
  | "save"
  | "skill"
  | "extraAction"
  | "bonusAction"
  | "speed"
  | "jump"
  | "advantage"
  | "spellSlot";

export const MOD_TARGET_LABELS: Record<ModTarget, string> = {
  stat: "Ability Score",
  ac: "Armor Class",
  dc: "Spell Save DC",
  spellAttack: "Spell Attack",
  weaponAttack: "Weapon Attack (Hit)",
  damage: "Damage",
  save: "Saving Throw",
  skill: "Skill Check",
  extraAction: "Extra Action",
  bonusAction: "Bonus Action",
  speed: "Speed",
  jump: "Jump",
  advantage: "Advantage",
  spellSlot: "Spell Slots",
};

export interface StatModifier {
  target?: ModTarget; // defaults to "stat" for legacy entries
  stat?: StatKey; // used when target = "stat" or "save"
  skill?: string; // used when target = "skill"
  delta: number; // can be negative
  note?: string;
  op?: "add" | "set" | "mult"; // "set" overrides AC; "mult" multiplies speed; default "add"
  plusStat?: StatKey; // for op="set" on AC: value = delta + modifier(plusStat), e.g. Mage Armor 13+DEX
  advantage?: "advantage" | "disadvantage"; // for target="advantage"; note holds what it applies to
  spellLevel?: number; // for target="spellSlot": which tier (1-9); delta = how many slots
  formula?: string; // when set, delta is computed from this expression (e.g. "(20 - int) * 4")
}

export const SKILL_ABILITY: Record<string, StatKey> = {
  Acrobatics: "dex",
  "Animal Handling": "wis",
  Arcana: "int",
  Athletics: "str",
  Deception: "cha",
  History: "int",
  Insight: "wis",
  Intimidation: "cha",
  Investigation: "int",
  Medicine: "wis",
  Nature: "int",
  Perception: "wis",
  Performance: "cha",
  Persuasion: "cha",
  Religion: "int",
  "Sleight of Hand": "dex",
  Stealth: "dex",
  Survival: "wis",
};

export interface Effect {
  id: string;
  name: string;
  kind: "buff" | "debuff";
  description: string;
  duration?: string;
  modifiers: StatModifier[];
  concentration?: boolean; // true when this character is concentrating on it
}

export interface LevelEntry {
  className: string;
  level: number; // this class's level = how many levels taken in this class
}

export interface Character {
  id: string;
  name: string;
  portrait?: string; // legacy inline image; migrated to IndexedDB (portraitStore)
  race: string;
  classSummary: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  ac: number;
  speed: number;
  stats: Stats;
  savingThrows: SavingThrows;
  skillProficiencies: string[];
  skillExpertise: string[];
  proficiencyBonus: number;
  spellAbility?: StatKey; // spellcasting ability for Save DC / attack (optional)
  spellDcBase?: number; // base for Spell Save DC (default 8)
  jumpBase?: number; // base long-jump distance (default = Strength score)
  preparedFormula?: string; // custom max-prepared formula; blank = standard 5e
  concentrationMax: number; // max simultaneous concentration spells (default 1)
  classes: HomebrewClass[];
  subclasses?: Record<string, string>; // className -> chosen subclass (leveling track)
  spells: HomebrewSpell[];
  spellSlots: SpellSlotTier[]; // slot groups across tiers (see SpellSlotTier)
  resources: Resource[]; // custom campaign resource pools
  speedModifiers: SpeedModifier[]; // bonuses feeding the Speed calculator
  jumpModifiers: SpeedModifier[]; // bonuses feeding the Jump calculator
  advantages: AdvantageEntry[]; // advantage/disadvantage tracker
  abilities: HomebrewAbility[];
  inventory: InventoryItem[];
  equipment: Record<string, string>; // slot id -> equipped item id
  effects: Effect[];
  levelTable: LevelEntry[];
  notes: string;
}

export const blankStats = (): Stats => ({
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
});
export const blankSaves = (): SavingThrows => ({
  str: false,
  dex: false,
  con: false,
  int: false,
  wis: false,
  cha: false,
});

export const createCharacter = (name = "New Adventurer"): Character => ({
  id: crypto.randomUUID(),
  name,
  race: "",
  classSummary: "",
  level: 1,
  xp: 0,
  hp: 10,
  maxHp: 10,
  ac: 10,
  speed: 30,
  stats: blankStats(),
  savingThrows: blankSaves(),
  skillProficiencies: [],
  skillExpertise: [],
  proficiencyBonus: 2,
  concentrationMax: 1,
  classes: [],
  subclasses: {},
  spells: [],
  spellSlots: [],
  resources: [],
  speedModifiers: [],
  jumpModifiers: [],
  advantages: [],
  abilities: [],
  inventory: [],
  equipment: {},
  effects: [],
  levelTable: [],
  notes: "",
});

export const modifier = (score: number) => Math.floor((score - 10) / 2);
export const formatMod = (m: number) => (m >= 0 ? `+${m}` : `${m}`);
