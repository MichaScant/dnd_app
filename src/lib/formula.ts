/**
 * Safely evaluate a user-entered arithmetic formula. Variable names (word-
 * boundary matched, case-insensitive) are substituted with their numeric
 * values; then only digits, the operators + - * / ( ) . , and the functions
 * floor/ceil/round/min/max are allowed to remain — anything else fails the
 * whitelist and returns null. So the `new Function` can only ever do math.
 *
 *   evalFormula("(20 - int) * 4", { int: 18 })  // => 8
 *
 * Returns the raw number (may be negative/fractional) or null when the formula
 * is empty or contains something outside the whitelist. Callers clamp/round.
 */
export function evalFormula(
  formula: string,
  vars: Record<string, number>,
): number | null {
  if (!formula.trim()) return null;
  let expr = ` ${formula.toLowerCase()} `;
  for (const [k, v] of Object.entries(vars)) {
    expr = expr.replace(new RegExp(`\\b${k}\\b`, "g"), `(${v})`);
  }
  expr = expr.replace(/\b(floor|ceil|round|min|max)\b/g, "Math.$1");
  // After substitution only numbers, operators, parens and Math.* may remain.
  const stripped = expr.replace(/Math\.(floor|ceil|round|min|max)/g, "");
  if (!/^[\d\s+\-*/().,]*$/.test(stripped)) return null;
  try {
    const fn = new Function(`"use strict"; return (${expr});`);
    const val = fn();
    return typeof val === "number" && isFinite(val) ? val : null;
  } catch {
    return null;
  }
}
