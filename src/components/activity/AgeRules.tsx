import type { AgeRule } from "@/lib/types";

function rangeLabel(rule: AgeRule): string {
  const min = rule.minAge;
  const max = rule.maxAge;
  if (min !== undefined && max !== undefined) {
    if (min === 0) return `Under ${max + 1}`;
    return `${min}–${max}`;
  }
  if (min !== undefined) return `${min}+`;
  if (max !== undefined) return `Up to ${max}`;
  return "All ages";
}

function ruleText(rule: AgeRule): string {
  if (rule.kind === "not_admitted") return "not admitted";
  if (rule.kind === "free") return "free";
  return `£${rule.amount.toFixed(rule.amount % 1 ? 2 : 0)}`;
}

export function AgeRules({ rules }: { rules: AgeRule[] }) {
  if (rules.length === 0) return null;
  return (
    <ul className="space-y-1.5 text-sm text-[#4A5C5D]">
      {rules.map((rule, i) => (
        <li key={`${rule.kind}-${i}`}>
          <span className="font-medium text-[#14383A]">{rangeLabel(rule)}</span>
          {" → "}
          {ruleText(rule)}
          {rule.note ? ` (${rule.note})` : ""}
        </li>
      ))}
    </ul>
  );
}
