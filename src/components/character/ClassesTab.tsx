import { useState } from "react";
import {
  Character,
  STAT_KEYS,
  STAT_LABELS,
  StatKey,
  LevelEntry,
} from "@/lib/types";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Crown, TrendingUp } from "lucide-react";
import { CollapsibleCard } from "@/components/character/CollapsibleCard";
import { PickOrType } from "@/components/character/PickOrType";
import {
  CLASS_NAMES,
  featuresAtLevel,
  subclassInfo,
  subclassOptions,
  subclassFeaturesAt,
} from "@/lib/classes";
import { SELECT_BASE, SELECT_CLASS } from "@/components/character/FormField";

const ROW_SELECT = `h-8 w-full ${SELECT_BASE} px-2 text-sm`;

/** The "Features unlocked" cell for a class row: the subclass picker (once the
 *  choice level is reached) and, by default, only the features gained at the
 *  CURRENT level — earlier levels collapse behind a toggle so long progressions
 *  stay compact. */
function LevelFeatures({
  className,
  level,
  subclass,
  onSubclassChange,
}: {
  className: string;
  level: number;
  subclass: string;
  onSubclassChange: (v: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const info = className ? subclassInfo(className) : undefined;
  const opts = info ? subclassOptions(className) : [];

  // One merged line per level: base-class features + chosen-subclass features.
  const byLevel = new Map<number, string[]>();
  const add = (n: number, f: string) => {
    if (f) byLevel.set(n, [...(byLevel.get(n) ?? []), f]);
  };
  for (let n = 1; n <= level; n++) add(n, featuresAtLevel(className, n));
  if (info && opts.includes(subclass))
    for (let n = info.level; n <= level; n++)
      add(n, subclassFeaturesAt(className, subclass, n));

  const lines = [...byLevel.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, fs]) => ({ n, f: fs.join(", ") }));
  const current = lines.filter((l) => l.n === level);
  const earlier = lines.filter((l) => l.n < level);

  const line = ({ n, f }: { n: number; f: string }) => (
    <div key={n}>
      <span className="text-muted-foreground tabular-nums mr-1">L{n}</span>
      {f}
    </div>
  );

  return (
    <div className="space-y-1 text-xs">
      {info && level >= info.level && (
        <PickOrType
          options={opts}
          value={subclass}
          onChange={onSubclassChange}
          placeholder={`Choose ${info.label}…`}
          customPlaceholder="Subclass name"
          selectClassName={`${SELECT_BASE} h-7 w-full px-2 text-xs`}
          inputClassName="h-7"
        />
      )}
      {current.length > 0 ? (
        current.map(line)
      ) : lines.length === 0 && !info ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <span className="text-muted-foreground">
          No new features at level {level}
        </span>
      )}
      {earlier.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[11px] text-muted-foreground hover:text-primary"
          >
            {showAll
              ? "▾ Hide earlier levels"
              : `▸ Show earlier levels (${earlier.length})`}
          </button>
          {showAll && (
            <div className="space-y-1 opacity-80">{earlier.map(line)}</div>
          )}
        </>
      )}
    </div>
  );
}

export function ClassesTab({ c }: { c: Character }) {
  const { addClass, removeClass, setLevelTable, update } = useStore();
  const [form, setForm] = useState({
    name: "",
    description: "",
    hitDie: "d8",
    primaryStat: "str" as StatKey,
  });

  const submit = () => {
    if (!form.name.trim()) return;
    addClass(c.id, { ...form, name: form.name.trim() });
    setForm({ name: "", description: "", hitDie: "d8", primaryStat: "str" });
  };

  const classOptions = [
    ...CLASS_NAMES,
    ...c.classes
      .map((cl) => cl.name)
      .filter((n) => n && !CLASS_NAMES.includes(n)),
  ];
  // Classes already placed in the track — each can only be taken once.
  const usedClasses = new Set(
    c.levelTable.map((r) => r.className).filter(Boolean),
  );

  const updateRow = (i: number, patch: Partial<LevelEntry>) =>
    setLevelTable(
      c.id,
      c.levelTable.map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    );

  const addRow = () =>
    setLevelTable(c.id, [...c.levelTable, { className: "", level: 1 }]);
  const removeRow = (i: number) => {
    setLevelTable(
      c.id,
      c.levelTable.filter((_, idx) => idx !== i),
    );
  };

  // Subclass chosen per class (className -> subclass), stored on the character.
  const setSubclass = (cls: string, value: string) =>
    update(c.id, { subclasses: { ...(c.subclasses ?? {}), [cls]: value } });

  return (
    <div className="space-y-6">
      <CollapsibleCard
        storageId="classes-form"
        title={
          <>
            <Crown className="h-4 w-4 text-primary" /> Forge homebrew class
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <Label className="text-xs uppercase text-muted-foreground">
              Class name
            </Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ember Walker"
            />
          </div>
          <div>
            <Label className="text-xs uppercase text-muted-foreground">
              Hit die
            </Label>
            <Input
              value={form.hitDie}
              onChange={(e) => setForm({ ...form, hitDie: e.target.value })}
              placeholder="d10"
            />
          </div>
          <div>
            <Label className="text-xs uppercase text-muted-foreground">
              Primary stat
            </Label>
            <select
              value={form.primaryStat}
              onChange={(e) =>
                setForm({ ...form, primaryStat: e.target.value as StatKey })
              }
              className={SELECT_CLASS}
            >
              {STAT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {STAT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <Label className="text-xs uppercase text-muted-foreground">
              Description
            </Label>
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
        </div>
        <Button onClick={submit} className="mt-4">
          <Plus className="h-4 w-4 mr-1.5" /> Add class
        </Button>

        {c.classes.length > 0 && (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            {c.classes.map((cl) => (
              <div
                key={cl.id}
                className="border border-border rounded-md p-3 bg-background/40"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-display">{cl.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {cl.hitDie} ·{" "}
                      {cl.primaryStat && STAT_LABELS[cl.primaryStat]}
                    </div>
                  </div>
                  <button
                    onClick={() => removeClass(c.id, cl.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {cl.description && (
                  <p className="text-sm mt-2 text-muted-foreground whitespace-pre-wrap">
                    {cl.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CollapsibleCard>

      <CollapsibleCard
        storageId="leveling-track"
        title={
          <>
            <TrendingUp className="h-4 w-4 text-primary" /> Custom leveling
            track
          </>
        }
        right={
          <Button size="sm" variant="outline" onClick={addRow}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Add class
          </Button>
        }
      >
        {c.levelTable.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            Add each class and set its level — features fill in automatically.
          </p>
        ) : (
          <>
            <div className="text-xs text-muted-foreground mb-3">
              Total character level:{" "}
              <span className="text-primary font-display">
                {c.levelTable.reduce((sum, r) => sum + (r.level || 0), 0)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-widest text-muted-foreground border-b border-border">
                    <th className="py-2 px-2 w-44">Class</th>
                    <th className="py-2 px-2 w-20">Level</th>
                    <th className="py-2 px-2">Features unlocked</th>
                    <th className="py-2 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {c.levelTable.map((r, i) => (
                    <tr key={i} className="border-b border-border/60 align-top">
                      <td className="py-1.5 px-1">
                        <PickOrType
                          options={classOptions.filter(
                            (n) => n === r.className || !usedClasses.has(n),
                          )}
                          value={r.className}
                          onChange={(v) => updateRow(i, { className: v })}
                          placeholder="Select…"
                          customPlaceholder="Class name"
                          selectClassName={ROW_SELECT}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        {/* Level isn't typed — step it as you gain/undo levels. */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateRow(i, { level: Math.max(1, r.level - 1) })
                            }
                            className="h-6 w-6 rounded border border-border text-muted-foreground hover:text-primary disabled:opacity-40"
                            disabled={r.level <= 1}
                            aria-label="Remove a level"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-display tabular-nums">
                            {r.level}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateRow(i, { level: r.level + 1 })}
                            className="h-6 w-6 rounded border border-border text-muted-foreground hover:text-primary"
                            aria-label="Level up"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-1.5 px-1">
                        <LevelFeatures
                          className={r.className}
                          level={r.level}
                          subclass={c.subclasses?.[r.className] ?? ""}
                          onSubclassChange={(v) => setSubclass(r.className, v)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <button
                          onClick={() => removeRow(i)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CollapsibleCard>
    </div>
  );
}
