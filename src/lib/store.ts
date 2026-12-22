import { create } from "zustand";
import { persist } from "zustand/middleware";
import { deletePortrait } from "./portraitStore";
import { evalFormula } from "./formula";
import {
  AdvantageEntry,
  Character,
  createCharacter,
  Effect,
  HomebrewAbility,
  HomebrewClass,
  HomebrewSpell,
  InventoryItem,
  LevelEntry,
  modifier,
  Resource,
  SpeedModifier,
  SpellSlotTier,
  StatKey,
  Stats,
} from "./types";

export type SavedEffect = Omit<Effect, "id"> & { id: string };

interface State {
  characters: Character[];
  activeId: string | null;
  savedEffects: SavedEffect[];
  addCharacter: (name?: string) => string;
  importCharacter: (data: Partial<Character>) => string;
  removeCharacter: (id: string) => void;
  setActive: (id: string) => void;
  update: (id: string, patch: Partial<Character>) => void;
  setStat: (id: string, stat: StatKey, value: number) => void;
  toggleSave: (id: string, stat: StatKey) => void;
  toggleSkill: (id: string, skill: string) => void;
  cycleSkill: (id: string, skill: string) => void;
  addEffect: (id: string, e: Omit<Effect, "id">) => string | null;
  removeEffect: (id: string, eid: string) => void;
  addSpeedModifiersForEffect: (
    id: string,
    effectId: string,
    rows: { label: string; op: "add" | "mult"; value: number }[],
  ) => void;
  addAdvantagesForEffect: (
    id: string,
    effectId: string,
    rows: { kind: "advantage" | "disadvantage"; roll: string }[],
  ) => void;
  addJumpModifiersForEffect: (
    id: string,
    effectId: string,
    rows: { label: string; op: "add" | "mult"; value: number }[],
  ) => void;
  saveEffectToLibrary: (e: Omit<Effect, "id">) => void;
  removeSavedEffect: (sid: string) => void;
  addSpell: (id: string, s: Omit<HomebrewSpell, "id">) => void;
  removeSpell: (id: string, sid: string) => void;
  updateSpell: (id: string, sid: string, patch: Partial<HomebrewSpell>) => void;
  addSpellSlotTier: (id: string, level: number) => void;
  syncClassSlots: (
    id: string,
    desired: { level: number; type: string; total: number }[],
  ) => void;
  updateSpellSlotTier: (
    id: string,
    tierId: string,
    patch: Partial<Pick<SpellSlotTier, "total" | "used" | "type">>,
  ) => void;
  removeSpellSlotTier: (id: string, tierId: string) => void;
  addAbility: (id: string, a: Omit<HomebrewAbility, "id">) => void;
  removeAbility: (id: string, aid: string) => void;
  addResource: (id: string, resource: Omit<Resource, "id">) => void;
  updateResource: (
    id: string,
    rid: string,
    patch: Partial<Omit<Resource, "id">>,
  ) => void;
  removeResource: (id: string, rid: string) => void;
  addSpeedModifier: (id: string) => void;
  updateSpeedModifier: (
    id: string,
    mid: string,
    patch: Partial<Omit<SpeedModifier, "id">>,
  ) => void;
  removeSpeedModifier: (id: string, mid: string) => void;
  moveSpeedModifier: (id: string, mid: string, dir: -1 | 1) => void;
  addJumpModifier: (id: string) => void;
  updateJumpModifier: (
    id: string,
    mid: string,
    patch: Partial<Omit<SpeedModifier, "id">>,
  ) => void;
  removeJumpModifier: (id: string, mid: string) => void;
  moveJumpModifier: (id: string, mid: string, dir: -1 | 1) => void;
  addAdvantage: (id: string) => void;
  updateAdvantage: (
    id: string,
    aid: string,
    patch: Partial<Omit<AdvantageEntry, "id">>,
  ) => void;
  removeAdvantage: (id: string, aid: string) => void;
  addItem: (id: string, item: Omit<InventoryItem, "id">) => boolean;
  removeItem: (id: string, iid: string) => void;
  updateItem: (id: string, iid: string, patch: Partial<InventoryItem>) => void;
  equipItem: (id: string, slotId: string, itemId: string) => void;
  unequipSlot: (id: string, slotId: string) => void;
  addClass: (id: string, c: Omit<HomebrewClass, "id">) => void;
  removeClass: (id: string, cid: string) => void;
  setLevelTable: (id: string, table: LevelEntry[]) => void;
}

const patchChar = (
  chars: Character[],
  id: string,
  fn: (c: Character) => Character,
) => chars.map((c) => (c.id === id ? fn(c) : c));

/**
 * Coerce persisted spell-slot data into the current array shape. Handles the
 * earlier `Record<level, {total,used,type}>` form (one group per level) by
 * turning each entry into a tier, and tolerates missing/garbage values.
 */
const normalizeSpellSlots = (raw: unknown): SpellSlotTier[] => {
  if (Array.isArray(raw)) {
    return (raw as Partial<SpellSlotTier>[]).map((t, i) => ({
      id: t.id ?? `slot-${t.level ?? 0}-${i}`,
      level: t.level ?? 0,
      total: t.total ?? 0,
      used: t.used ?? 0,
      type: t.type,
    }));
  }
  if (raw && typeof raw === "object") {
    const entries = Object.entries(
      raw as Record<string, { total?: number; used?: number; type?: string }>,
    );
    return entries.map(([level, t]) => ({
      id: `slot-${level}`,
      level: Number(level),
      total: t?.total ?? 0,
      used: t?.used ?? 0,
      type: t?.type,
    }));
  }
  return [];
};

/**
 * Keep a resource sane: a non-positive/undefined max means "uncapped"; current
 * is never negative and never exceeds a real max.
 */
const clampResource = (r: Resource): Resource => {
  const max = r.max != null && r.max > 0 ? r.max : undefined;
  let current = Math.max(0, r.current || 0);
  if (max != null) current = Math.min(current, max);
  return { ...r, max, current };
};

export const useStore = create<State>()(
  persist(
    (set) => ({
      characters: [],
      activeId: null,
      savedEffects: [],
      addCharacter: (name) => {
        const c = createCharacter(name);
        set((s) => ({ characters: [...s.characters, c], activeId: c.id }));
        return c.id;
      },
      // Insert a fully- or partially-formed character (e.g. from an import).
      // Merges over createCharacter's defaults so every required field exists,
      // always assigns a fresh id, and sanitizes the tricky nested arrays.
      importCharacter: (data) => {
        const base = createCharacter(data.name ?? "Imported Hero");
        const c: Character = {
          ...base,
          ...data,
          id: base.id, // never trust an incoming id
          spellSlots: normalizeSpellSlots(data.spellSlots ?? base.spellSlots),
          resources: (data.resources ?? base.resources).map(clampResource),
          equipment: data.equipment ?? {},
        };
        set((s) => ({ characters: [...s.characters, c], activeId: c.id }));
        return c.id;
      },
      removeCharacter: (id) => {
        deletePortrait(id).catch(() => {}); // drop the portrait from IndexedDB
        set((s) => {
          const remaining = s.characters.filter((c) => c.id !== id);
          return {
            characters: remaining,
            activeId:
              s.activeId === id ? (remaining[0]?.id ?? null) : s.activeId,
          };
        });
      },
      setActive: (id) => set({ activeId: id }),
      update: (id, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({ ...c, ...patch })),
        })),
      setStat: (id, stat, value) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            stats: { ...c.stats, [stat]: value } as Stats,
          })),
        })),
      toggleSave: (id, stat) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            savingThrows: { ...c.savingThrows, [stat]: !c.savingThrows[stat] },
          })),
        })),
      toggleSkill: (id, skill) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            skillProficiencies: c.skillProficiencies.includes(skill)
              ? c.skillProficiencies.filter((k) => k !== skill)
              : [...c.skillProficiencies, skill],
          })),
        })),
      cycleSkill: (id, skill) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const prof = c.skillProficiencies.includes(skill);
            const exp = (c.skillExpertise ?? []).includes(skill);
            // none -> proficient -> expertise -> none
            if (!prof && !exp) {
              return {
                ...c,
                skillProficiencies: [...c.skillProficiencies, skill],
              };
            }
            if (prof && !exp) {
              return {
                ...c,
                skillExpertise: [...(c.skillExpertise ?? []), skill],
              };
            }
            return {
              ...c,
              skillProficiencies: c.skillProficiencies.filter(
                (k) => k !== skill,
              ),
              skillExpertise: (c.skillExpertise ?? []).filter(
                (k) => k !== skill,
              ),
            };
          }),
        })),
      addEffect: (id, e) => {
        // Refuse to apply the same effect twice (matched by name, case-insensitive).
        let newId: string | null = null;
        const key = e.name.trim().toLowerCase();
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            if (c.effects.some((ex) => ex.name.trim().toLowerCase() === key))
              return c;
            newId = crypto.randomUUID();
            return {
              ...c,
              effects: [...c.effects, { ...e, id: newId }],
            };
          }),
        }));
        return newId;
      },
      removeEffect: (id, eid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            effects: c.effects.filter((e) => e.id !== eid),
            // Drop any Speed/Jump rows & advantages this effect (a cast spell) injected.
            speedModifiers: (c.speedModifiers ?? []).filter(
              (m) => m.source !== eid,
            ),
            jumpModifiers: (c.jumpModifiers ?? []).filter(
              (m) => m.source !== eid,
            ),
            advantages: (c.advantages ?? []).filter((a) => a.source !== eid),
          })),
        })),
      addSpeedModifiersForEffect: (id, effectId, rows) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            speedModifiers: [
              ...(c.speedModifiers ?? []),
              ...rows.map((r) => ({
                id: crypto.randomUUID(),
                label: r.label,
                op: r.op,
                value: r.value,
                source: effectId,
              })),
            ],
          })),
        })),
      addAdvantagesForEffect: (id, effectId, rows) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            advantages: [
              ...(c.advantages ?? []),
              ...rows.map((r) => ({
                id: crypto.randomUUID(),
                kind: r.kind,
                roll: r.roll,
                source: effectId,
              })),
            ],
          })),
        })),
      addJumpModifiersForEffect: (id, effectId, rows) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            jumpModifiers: [
              ...(c.jumpModifiers ?? []),
              ...rows.map((r) => ({
                id: crypto.randomUUID(),
                label: r.label,
                op: r.op,
                value: r.value,
                source: effectId,
              })),
            ],
          })),
        })),
      saveEffectToLibrary: (e) =>
        set((s) => ({
          savedEffects: [...s.savedEffects, { ...e, id: crypto.randomUUID() }],
        })),
      removeSavedEffect: (sid) =>
        set((s) => ({
          savedEffects: s.savedEffects.filter((e) => e.id !== sid),
        })),
      addSpell: (id, sp) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spells: [...c.spells, { ...sp, id: crypto.randomUUID() }],
          })),
        })),
      removeSpell: (id, sid) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spells: c.spells.filter((x) => x.id !== sid),
          })),
        })),
      updateSpell: (id, sid, patch) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spells: c.spells.map((x) =>
              x.id === sid ? { ...x, ...patch } : x,
            ),
          })),
        })),
      addSpellSlotTier: (id, level) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spellSlots: [
              ...(c.spellSlots ?? []),
              { id: crypto.randomUUID(), level, total: 0, used: 0, type: "" },
            ],
          })),
        })),
      // Reconcile the auto-managed (class-granted) slot pools to `desired`:
      // keep hand-made pools untouched, create/resize/remove auto pools to
      // match, and carry each pool's `used` across (clamped to the new total).
      // Returns the character unchanged when nothing differs (avoids a loop,
      // since this runs from a render effect).
      syncClassSlots: (id, desired) =>
        set((st) => {
          const char = st.characters.find((c) => c.id === id);
          if (!char) return st;
          const manual = (char.spellSlots ?? []).filter((t) => !t.auto);
          const prevAuto = (char.spellSlots ?? []).filter((t) => t.auto);
          const nextAuto = desired.map((d) => {
            const prev = prevAuto.find(
              (t) => t.type === d.type && t.level === d.level,
            );
            return {
              id: prev?.id ?? crypto.randomUUID(),
              level: d.level,
              total: d.total,
              used: Math.min(prev?.used ?? 0, d.total),
              type: d.type,
              auto: true,
            };
          });
          const next = [...manual, ...nextAuto];
          // Nothing changed → return the SAME state object so Zustand skips the
          // update and the render-effect that calls this doesn't loop.
          if (JSON.stringify(char.spellSlots ?? []) === JSON.stringify(next))
            return st;
          return {
            characters: patchChar(st.characters, id, (c) => ({
              ...c,
              spellSlots: next,
            })),
          };
        }),
      updateSpellSlotTier: (id, tierId, patch) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spellSlots: (c.spellSlots ?? []).map((t) => {
              if (t.id !== tierId) return t;
              const next: SpellSlotTier = { ...t, ...patch };
              // Keep values sane: non-negative, and used never exceeds total.
              next.total = Math.max(0, next.total);
              next.used = Math.max(0, Math.min(next.total, next.used));
              return next;
            }),
          })),
        })),
      removeSpellSlotTier: (id, tierId) =>
        set((st) => ({
          characters: patchChar(st.characters, id, (c) => ({
            ...c,
            spellSlots: (c.spellSlots ?? []).filter((t) => t.id !== tierId),
          })),
        })),
      addAbility: (id, a) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            abilities: [...c.abilities, { ...a, id: crypto.randomUUID() }],
          })),
        })),
      removeAbility: (id, aid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            abilities: c.abilities.filter((x) => x.id !== aid),
          })),
        })),
      addResource: (id, resource) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            resources: [
              ...(c.resources ?? []),
              clampResource({ ...resource, id: crypto.randomUUID() }),
            ],
          })),
        })),
      updateResource: (id, rid, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            resources: (c.resources ?? []).map((r) =>
              r.id === rid ? clampResource({ ...r, ...patch }) : r,
            ),
          })),
        })),
      removeResource: (id, rid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            resources: (c.resources ?? []).filter((r) => r.id !== rid),
          })),
        })),
      addSpeedModifier: (id) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            speedModifiers: [
              ...(c.speedModifiers ?? []),
              { id: crypto.randomUUID(), label: "", op: "add", value: 0 },
            ],
          })),
        })),
      updateSpeedModifier: (id, mid, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            speedModifiers: (c.speedModifiers ?? []).map((m) =>
              m.id === mid ? { ...m, ...patch } : m,
            ),
          })),
        })),
      removeSpeedModifier: (id, mid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            speedModifiers: (c.speedModifiers ?? []).filter(
              (m) => m.id !== mid,
            ),
          })),
        })),
      moveSpeedModifier: (id, mid, dir) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const mods = [...(c.speedModifiers ?? [])];
            const i = mods.findIndex((m) => m.id === mid);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= mods.length) return c;
            [mods[i], mods[j]] = [mods[j], mods[i]];
            return { ...c, speedModifiers: mods };
          }),
        })),
      addJumpModifier: (id) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            jumpModifiers: [
              ...(c.jumpModifiers ?? []),
              { id: crypto.randomUUID(), label: "", op: "add", value: 0 },
            ],
          })),
        })),
      updateJumpModifier: (id, mid, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            jumpModifiers: (c.jumpModifiers ?? []).map((m) =>
              m.id === mid ? { ...m, ...patch } : m,
            ),
          })),
        })),
      removeJumpModifier: (id, mid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            jumpModifiers: (c.jumpModifiers ?? []).filter((m) => m.id !== mid),
          })),
        })),
      moveJumpModifier: (id, mid, dir) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const mods = [...(c.jumpModifiers ?? [])];
            const i = mods.findIndex((m) => m.id === mid);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= mods.length) return c;
            [mods[i], mods[j]] = [mods[j], mods[i]];
            return { ...c, jumpModifiers: mods };
          }),
        })),
      addAdvantage: (id) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            advantages: [
              ...(c.advantages ?? []),
              { id: crypto.randomUUID(), kind: "advantage", roll: "" },
            ],
          })),
        })),
      updateAdvantage: (id, aid, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            advantages: (c.advantages ?? []).map((a) =>
              a.id === aid ? { ...a, ...patch } : a,
            ),
          })),
        })),
      removeAdvantage: (id, aid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            advantages: (c.advantages ?? []).filter((a) => a.id !== aid),
          })),
        })),
      addItem: (id, item) => {
        // Refuse to add the same item twice (matched by name, case-insensitive).
        let added = false;
        const key = item.name.trim().toLowerCase();
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const inv = c.inventory ?? [];
            if (inv.some((it) => it.name.trim().toLowerCase() === key))
              return c;
            added = true;
            return {
              ...c,
              inventory: [...inv, { ...item, id: crypto.randomUUID() }],
            };
          }),
        }));
        return added;
      },
      removeItem: (id, iid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            // Drop the item and clear it out of any slot it was equipped in.
            const equipment = { ...(c.equipment ?? {}) };
            for (const k of Object.keys(equipment))
              if (equipment[k] === iid) delete equipment[k];
            return {
              ...c,
              inventory: (c.inventory ?? []).filter((it) => it.id !== iid),
              equipment,
            };
          }),
        })),
      updateItem: (id, iid, patch) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const inventory = (c.inventory ?? []).map((it) =>
              it.id === iid ? { ...it, ...patch } : it,
            );
            // An item that's no longer equippable (no slot, or now a
            // consumable) can't remain assigned to an equipment slot.
            const updated = inventory.find((it) => it.id === iid);
            let equipment = c.equipment ?? {};
            if (updated && (!updated.slot || updated.consumable)) {
              equipment = { ...equipment };
              for (const k of Object.keys(equipment))
                if (equipment[k] === iid) delete equipment[k];
            }
            return { ...c, inventory, equipment };
          }),
        })),
      equipItem: (id, slotId, itemId) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const equipment = { ...(c.equipment ?? {}) };
            // An item lives in one slot at a time — free it from any other slot.
            for (const k of Object.keys(equipment))
              if (equipment[k] === itemId) delete equipment[k];
            equipment[slotId] = itemId;
            return { ...c, equipment };
          }),
        })),
      unequipSlot: (id, slotId) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => {
            const equipment = { ...(c.equipment ?? {}) };
            delete equipment[slotId];
            return { ...c, equipment };
          }),
        })),
      addClass: (id, cl) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            classes: [...c.classes, { ...cl, id: crypto.randomUUID() }],
          })),
        })),
      removeClass: (id, cid) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            classes: c.classes.filter((x) => x.id !== cid),
          })),
        })),
      setLevelTable: (id, table) =>
        set((s) => ({
          characters: patchChar(s.characters, id, (c) => ({
            ...c,
            levelTable: table,
          })),
        })),
    }),
    {
      name: "grimoire-characters-v1",
      version: 1,
      // v1: spellSlots went from Record<level, tier> to a flat tier array.
      migrate: (persisted) => {
        const state = persisted as {
          characters?: Record<string, unknown>[];
        } & Record<string, unknown>;
        if (Array.isArray(state.characters)) {
          state.characters = state.characters.map((c) => ({
            ...c,
            spellSlots: normalizeSpellSlots(c.spellSlots),
          }));
        }
        return state as unknown as State;
      },
    },
  ),
);

export const useActiveCharacter = () => {
  const characters = useStore((s) => s.characters);
  const activeId = useStore((s) => s.activeId);
  return characters.find((c) => c.id === activeId) ?? null;
};

/** Number of active effects this character is concentrating on. */
export const concentrationCount = (effects: Effect[]): number =>
  effects.filter((e) => e.concentration).length;

/** Item ids currently assigned to an equipment slot. */
export const equippedItemIds = (c: Character): Set<string> =>
  new Set(Object.values(c.equipment ?? {}));

/** Inventory items currently equipped (in any slot). */
export const equippedItems = (c: Character): InventoryItem[] => {
  const ids = equippedItemIds(c);
  return (c.inventory ?? []).filter((it) => ids.has(it.id));
};

/** Equipped inventory items that carry modifiers, expressed as effect sources. */
export const equippedGearEffects = (c: Character): Effect[] => {
  const ids = equippedItemIds(c);
  const out: Effect[] = [];
  for (const it of c.inventory ?? []) {
    if (!ids.has(it.id)) continue;
    const modifiers = [...(it.modifiers ?? [])];
    // A shield's AC bonus applies while equipped, like an AC modifier.
    if (it.slot === "Shield" && it.shieldAc)
      modifiers.push({ target: "ac", delta: it.shieldAc });
    if (modifiers.length === 0) continue;
    out.push({
      id: it.id,
      name: it.name,
      kind: "buff" as const,
      description: it.description,
      modifiers,
    });
  }
  return out;
};

/**
 * Every active modifier source for stat/AC/save/skill math: buffs & debuffs
 * plus equipped gear. Concentration and the "active effects" tally stay on
 * `c.effects` alone — gear isn't a buff.
 */
/** Variables a modifier formula can reference: base ability SCORES (not the
 *  buffed ones — using base avoids a formula feeding back into the stat it
 *  modifies), their ability modifiers (…mod), plus level and proficiency. */
const modifierVars = (c: Character): Record<string, number> => ({
  level: c.level || 1,
  pb: c.proficiencyBonus,
  str: c.stats.str,
  dex: c.stats.dex,
  con: c.stats.con,
  int: c.stats.int,
  wis: c.stats.wis,
  cha: c.stats.cha,
  strmod: modifier(c.stats.str),
  dexmod: modifier(c.stats.dex),
  conmod: modifier(c.stats.con),
  intmod: modifier(c.stats.int),
  wismod: modifier(c.stats.wis),
  chamod: modifier(c.stats.cha),
});

/** All effects acting on the character (buffs/debuffs + equipped gear), with any
 *  formula-driven modifiers resolved to concrete numeric deltas up front — so
 *  every consumer below just reads `delta` and needs no formula awareness. */
export const activeEffects = (c: Character): Effect[] => {
  const vars = modifierVars(c);
  const resolve = (e: Effect): Effect =>
    e.modifiers.some((m) => m.formula)
      ? {
          ...e,
          modifiers: e.modifiers.map((m) =>
            m.formula
              ? {
                  ...m,
                  delta: evalFormula(m.formula, vars) ?? 0,
                  formula: undefined,
                }
              : m,
          ),
        }
      : e;
  return [...c.effects, ...equippedGearEffects(c)].map(resolve);
};

/** Visit every modifier on every active effect (shared by the sum/mult family
 *  below so the double-loop lives in one place). */
const forEachMod = (
  effects: Effect[],
  cb: (m: Effect["modifiers"][number]) => void,
) => {
  for (const e of effects) for (const m of e.modifiers) cb(m);
};

/** Sum the deltas of modifiers matching `pred` across active effects. */
const sumWhere = (
  effects: Effect[],
  pred: (m: Effect["modifiers"][number]) => boolean,
): number => {
  let total = 0;
  forEachMod(effects, (m) => {
    if (pred(m)) total += m.delta;
  });
  return total;
};

export const effectiveStats = (base: Stats, effects: Effect[]): Stats => {
  const out: Stats = { ...base };
  forEachMod(effects, (m) => {
    if ((m.target ?? "stat") === "stat" && m.stat)
      out[m.stat] = (out[m.stat] ?? 0) + m.delta;
  });
  return out;
};

/** Sum additive modifier deltas across active effects for a non-stat target.
 *  "set" modifiers (AC overrides) are handled separately in effectiveAc. */
export const sumEffectBonus = (
  effects: Effect[],
  target:
    | "ac"
    | "dc"
    | "spellAttack"
    | "weaponAttack"
    | "damage"
    | "extraAction"
    | "bonusAction"
    | "speed"
    | "jump",
): number =>
  sumWhere(effects, (m) => m.target === target && (m.op ?? "add") === "add");

/**
 * Effective Armor Class: the highest of the manual base AC and any "set" AC
 * from active spells/gear (e.g. Mage Armor 13+DEX, Barkskin 16), plus flat AC
 * bonuses on top. `stats` should be the effective (buffed) ability scores.
 */
export const effectiveAc = (
  c: Character,
  effects: Effect[],
  stats: Stats,
): number => {
  const acMods = effects
    .flatMap((e) => e.modifiers)
    .filter((m) => m.target === "ac");
  const add = acMods
    .filter((m) => (m.op ?? "add") === "add")
    .reduce((sum, m) => sum + m.delta, 0);
  const sets = acMods
    .filter((m) => m.op === "set")
    .map((m) => m.delta + (m.plusStat ? modifier(stats[m.plusStat]) : 0));
  const base = sets.length ? Math.max(c.ac, ...sets) : c.ac;
  return base + add;
};

/** Sum saving-throw bonuses for a specific ability stat across effects. */
export const sumSaveBonus = (effects: Effect[], stat: StatKey): number =>
  sumWhere(effects, (m) => m.target === "save" && m.stat === stat);

/** Sum skill bonuses for a specific skill across effects. */
export const sumSkillBonus = (effects: Effect[], skill: string): number =>
  sumWhere(effects, (m) => m.target === "skill" && m.skill === skill);

/** Extra spell slots of a given tier granted by active effects (buffs/debuffs). */
export const grantedSlots = (effects: Effect[], level: number): number =>
  sumWhere(effects, (m) => m.target === "spellSlot" && m.spellLevel === level);

/** Product of ×multipliers for a movement target from active spells/gear
 *  (e.g. Haste ×2 on speed, the Jump spell ×3 on jump). */
export const effectMult = (
  effects: Effect[],
  target: "speed" | "jump",
): number => {
  let mult = 1;
  forEachMod(effects, (m) => {
    if (m.target === target && m.op === "mult") mult *= m.delta || 1;
  });
  return mult;
};

/**
 * Effective long-jump distance: (base + flat jump bonuses from spells/gear)
 * × their multipliers, then the manual Jump-card modifier rows in order.
 */
export const effectiveJump = (
  base: number,
  modifiers: SpeedModifier[],
  effects: Effect[],
): number =>
  computeEffectiveSpeed(
    base,
    modifiers,
    0,
    sumEffectBonus(effects, "jump"),
    effectMult(effects, "jump"),
  );

/**
 * Effective walking speed: (base − armor penalty + flat spell/gear bonuses)
 * × spell/gear multipliers (Haste), then the manual Speed-card modifiers *in
 * list order* (so ordering matters — +10 then ×2 ≠ ×2 then +10). Floored at 0.
 */
export const computeEffectiveSpeed = (
  base: number,
  modifiers: SpeedModifier[],
  penalty = 0,
  extraAdd = 0,
  extraMult = 1,
): number => {
  let speed = (base + penalty + extraAdd) * extraMult;
  for (const m of modifiers) {
    if (m.op === "add") speed += m.value;
    else if (m.op === "mult") speed *= m.value || 1;
  }
  return Math.max(0, Math.round(speed));
};
