import { useState } from "react";
import { SRD_CLASSES } from "@/lib/srd-spells";
import { Input } from "@/components/ui/input";
import { RotateCcw, Trash2 } from "lucide-react";
import { SELECT_BASE } from "@/components/character/FormField";

/** 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th", … */
const ordinal = (n: number): string => {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] ?? suffixes[v] ?? suffixes[0]}`;
};

const CLASS_SELECT = `h-7 ${SELECT_BASE} px-2 text-xs`;

/**
 * Spell-slot tracker for a single tier: shows the slot type, total, and how
 * many are used. Each slot is a pip — click to spend it, click again to
 * recover it. Total is editable; Reset frees all (e.g. after a long rest).
 * An optional caster class labels which class the slots belong to.
 */
export function SpellSlotTracker({
  level,
  total,
  used,
  type,
  minTotal = 0,
  auto = false,
  onChangeTotal,
  onChangeUsed,
  onChangeType,
  onRemove,
}: {
  level: number;
  total: number;
  used: number;
  type: string;
  minTotal?: number; // floor on the total — slots guaranteed by active buffs
  auto?: boolean; // class-granted pool: total & type are managed, not editable
  onChangeTotal: (total: number) => void;
  onChangeUsed: (used: number) => void;
  onChangeType: (type: string) => void;
  onRemove: () => void;
}) {
  // Buffs can guarantee a minimum; the shown total never drops below it.
  const effectiveTotal = Math.max(total, minTotal);
  const setUsedTo = (n: number) =>
    onChangeUsed(Math.max(0, Math.min(effectiveTotal, n)));
  const remaining = Math.max(0, effectiveTotal - used);

  // "Custom" holds a homebrew class name that isn't one of the standard casters.
  const [customMode, setCustomMode] = useState(
    type !== "" && !SRD_CLASSES.includes(type),
  );
  const selectClass = (value: string) => {
    if (value === "Custom") {
      setCustomMode(true); // keep any existing custom text
    } else {
      setCustomMode(false);
      onChangeType(value);
    }
  };

  return (
    <div className="flex items-center flex-wrap gap-x-3 gap-y-2 rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="flex items-center gap-1.5">
        {auto ? (
          <span className="text-xs font-display text-primary">{type}</span>
        ) : (
          <>
            <select
              className={CLASS_SELECT}
              value={customMode ? "Custom" : type}
              onChange={(e) => selectClass(e.target.value)}
              aria-label={`${ordinal(level)}-level slot class`}
            >
              <option value="">— type —</option>
              {SRD_CLASSES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="Custom">Custom…</option>
            </select>
            {customMode && (
              <Input
                value={type}
                onChange={(e) => onChangeType(e.target.value)}
                placeholder="Class"
                className="h-7 w-24"
                aria-label="Custom caster class"
              />
            )}
          </>
        )}
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {ordinal(level)}-level slots
        </span>
      </div>

      {effectiveTotal > 0 ? (
        <>
          <div className="flex items-center gap-1">
            {Array.from({ length: effectiveTotal }).map((_, i) => {
              const filled = i < used;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setUsedTo(filled ? i : i + 1)}
                  aria-label={
                    filled ? `Slot ${i + 1} spent` : `Slot ${i + 1} available`
                  }
                  title={filled ? "Spent — click to recover" : "Click to spend"}
                  className={`h-4 w-4 rounded-full border transition-colors ${
                    filled
                      ? "border-primary bg-primary"
                      : "border-primary/50 bg-transparent hover:bg-primary/20"
                  }`}
                />
              );
            })}
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {used}/{effectiveTotal} used · {remaining} left
            {minTotal > 0 ? ` · min ${minTotal} (buffs)` : ""}
          </span>
        </>
      ) : (
        <span className="text-[11px] italic text-muted-foreground">
          No slots yet — set a total.
        </span>
      )}

      <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground ml-auto">
        Total
        {auto ? (
          <span className="font-display tabular-nums text-foreground">
            {effectiveTotal}
          </span>
        ) : (
          <Input
            type="number"
            min={minTotal}
            value={effectiveTotal}
            onChange={(e) =>
              onChangeTotal(Math.max(minTotal, +e.target.value || 0))
            }
            className="h-7 w-14 text-center"
            aria-label={`${ordinal(level)}-level slot total`}
          />
        )}
      </label>

      {used > 0 && (
        <button
          type="button"
          onClick={() => onChangeUsed(0)}
          className="text-[11px] flex items-center gap-1 text-muted-foreground hover:text-primary"
          title="Recover all slots (e.g. after a long rest)"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      )}

      {/* Buff-floored and class-granted pools are managed, not hand-removable. */}
      {minTotal === 0 && !auto && (
        <button
          type="button"
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Remove this slot group"
          title="Remove this slot group"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
