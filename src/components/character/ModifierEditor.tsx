import {
  DEFAULT_SKILLS,
  ModTarget,
  MOD_TARGET_LABELS,
  STAT_KEYS,
  STAT_LABELS,
  StatKey,
} from "@/lib/types";
import { DraftMod, StatChoice, TARGET_OPTIONS } from "@/lib/modifiers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, X } from "lucide-react";
import { SELECT_BASE } from "@/components/character/FormField";

const ME_SELECT = `${SELECT_BASE} px-2 py-1.5 text-sm`;

/**
 * Controlled editor for a list of stat modifiers.
 * Shared by EffectsTab (buffs/debuffs) and SpellsTab (homebrew spells).
 */
export function ModifierEditor({
  mods,
  onChange,
  emptyHint = "No modifiers. Add some if this changes ability scores, AC, DC, saves, attack rolls, damage, or skills.",
}: {
  mods: DraftMod[];
  onChange: (mods: DraftMod[]) => void;
  emptyHint?: string;
}) {
  const addMod = () =>
    onChange([...mods, { target: "stat", stat: "str", delta: 0 }]);

  const updateMod = (i: number, patch: Partial<DraftMod>) =>
    onChange(
      mods.map((x, idx) => {
        if (idx !== i) return x;
        const next = { ...x, ...patch };
        if (patch.target) {
          if (patch.target === "stat" || patch.target === "save") {
            next.stat = next.stat ?? "str";
            next.skill = undefined;
          } else if (patch.target === "skill") {
            next.skill = next.skill ?? DEFAULT_SKILLS[0];
            next.stat = undefined;
          } else {
            next.stat = undefined;
            next.skill = undefined;
          }
          // op/plusStat are target-specific — reset when the target changes.
          next.op = undefined;
          next.plusStat = undefined;
          next.advantage =
            patch.target === "advantage"
              ? (next.advantage ?? "advantage")
              : undefined;
        }
        return next;
      }),
    );

  const removeMod = (i: number) => onChange(mods.filter((_, idx) => idx !== i));

  return (
    <>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          Modifiers
        </Label>
        <Button type="button" size="sm" variant="outline" onClick={addMod}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add modifier
        </Button>
      </div>
      <div className="space-y-2">
        {mods.length === 0 && (
          <p className="text-xs text-muted-foreground italic">{emptyHint}</p>
        )}
        {mods.map((m, i) => {
          const target = m.target ?? "stat";
          return (
            <div
              key={i}
              className="flex flex-wrap items-center gap-2 bg-secondary/40 rounded-md p-2 border border-border"
            >
              <select
                value={target}
                onChange={(e) =>
                  updateMod(i, { target: e.target.value as ModTarget })
                }
                className={`${ME_SELECT} flex-1 min-w-[10rem]`}
              >
                {TARGET_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {MOD_TARGET_LABELS[t]}
                  </option>
                ))}
              </select>

              {(target === "stat" || target === "save") && (
                <select
                  value={(m.stat as StatChoice) ?? "str"}
                  onChange={(e) =>
                    updateMod(i, { stat: e.target.value as StatChoice })
                  }
                  className={`${ME_SELECT} flex-1 min-w-[8rem]`}
                >
                  {STAT_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {STAT_LABELS[k]}
                    </option>
                  ))}
                  <option value="all">All Stats</option>
                </select>
              )}

              {target === "skill" && (
                <select
                  value={m.skill ?? DEFAULT_SKILLS[0]}
                  onChange={(e) => updateMod(i, { skill: e.target.value })}
                  className={`${ME_SELECT} flex-1 min-w-[10rem]`}
                >
                  {DEFAULT_SKILLS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              {target === "ac" && (
                <>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground select-none">
                    <input
                      type="checkbox"
                      checked={m.op === "set"}
                      onChange={(e) =>
                        updateMod(i, { op: e.target.checked ? "set" : "add" })
                      }
                    />
                    set
                  </label>
                  {m.op === "set" && (
                    <select
                      value={m.plusStat ?? ""}
                      onChange={(e) =>
                        updateMod(i, {
                          plusStat: (e.target.value || undefined) as
                            | StatKey
                            | undefined,
                        })
                      }
                      className={ME_SELECT}
                    >
                      <option value="">flat</option>
                      {STAT_KEYS.map((k) => (
                        <option key={k} value={k}>
                          +{k.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}

              {(target === "speed" || target === "jump") && (
                <label className="flex items-center gap-1 text-xs text-muted-foreground select-none">
                  <input
                    type="checkbox"
                    checked={m.op === "mult"}
                    onChange={(e) =>
                      updateMod(i, { op: e.target.checked ? "mult" : "add" })
                    }
                  />
                  ×mult
                </label>
              )}

              {target === "advantage" && (
                <>
                  <select
                    value={m.advantage ?? "advantage"}
                    onChange={(e) =>
                      updateMod(i, {
                        advantage: e.target.value as
                          | "advantage"
                          | "disadvantage",
                      })
                    }
                    className={ME_SELECT}
                  >
                    <option value="advantage">Advantage</option>
                    <option value="disadvantage">Disadvantage</option>
                  </select>
                  <Input
                    value={m.note ?? ""}
                    onChange={(e) => updateMod(i, { note: e.target.value })}
                    placeholder="on… (Dex saves, attacks, Stealth)"
                    className="flex-1 min-w-[9rem]"
                  />
                </>
              )}

              {target === "spellSlot" && (
                <select
                  value={m.spellLevel ?? 1}
                  onChange={(e) =>
                    updateMod(i, { spellLevel: +e.target.value || 1 })
                  }
                  className={ME_SELECT}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      Level {lvl}
                    </option>
                  ))}
                </select>
              )}

              {target !== "advantage" &&
                (m.formula != null ? (
                  <Input
                    value={m.formula}
                    onChange={(e) => updateMod(i, { formula: e.target.value })}
                    placeholder="(20 - int) * 4"
                    className="flex-1 min-w-[10rem] font-mono text-xs"
                  />
                ) : (
                  <Input
                    type="number"
                    value={m.delta}
                    onChange={(e) =>
                      updateMod(i, { delta: +e.target.value || 0 })
                    }
                    className="w-24 text-center"
                    placeholder={
                      m.op === "set" ? "AC" : m.op === "mult" ? "×" : "±"
                    }
                  />
                ))}
              {/* ƒ toggles this amount between a fixed number and a formula. */}
              {target !== "advantage" && (
                <button
                  type="button"
                  title={
                    m.formula != null
                      ? "Use a fixed number"
                      : "Use a formula (vars: str, dex, con, int, wis, cha, level, pb; +mod e.g. intmod)"
                  }
                  onClick={() =>
                    updateMod(i, { formula: m.formula != null ? undefined : "" })
                  }
                  className={`h-9 px-2 rounded-md border text-sm italic shrink-0 ${
                    m.formula != null
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground hover:text-primary"
                  }`}
                >
                  ƒ
                </button>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => removeMod(i)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          );
        })}
      </div>
    </>
  );
}
