import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const overridePath = path.join(projectRoot, "config", "perk-overrides.json");

let overrides;

export async function loadOverrides() {
  if (!overrides) {
    overrides = JSON.parse(await fs.readFile(overridePath, "utf8"));
  }
  return overrides;
}

export function normalizeKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function titleCase(value) {
  return String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function findOverride(upgrade, table) {
  const haystack = normalizeKey(`${upgrade.name} ${upgrade.ability}`);
  return Object.entries(table)
    .sort(([a], [b]) => b.length - a.length)
    .find(([needle]) => haystack.includes(normalizeKey(needle)))?.[1];
}

function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

export function effectFor(upgrade, custom = {}) {
  const ability = String(upgrade.ability ?? "");
  const level = Number(upgrade.level) || 0;
  if (custom.effectFromLevel) {
    const unit = custom.unit || "";
    return `+${formatNumber(level)}${unit ? ` ${unit}` : ""}`;
  }
  const match = ability.match(/(\d+(?:\.\d+)?)\s*(%|items?|hours?|minutes?|energy|nerve|points?)/i);

  if (!match) return `Lv ${level}`;

  const total = Number(match[1]);
  const unit = match[2].toLowerCase();
  const negative = /reduce|decrease|less|lower/i.test(ability);
  const sign = negative ? "−" : "+";

  if (unit === "%") return `${sign}${formatNumber(total)}%`;
  if (unit.startsWith("item")) return `${sign}${formatNumber(total)} ${total === 1 ? "Item" : "Items"}`;
  if (unit.startsWith("hour")) return `${sign}${formatNumber(total)} ${total === 1 ? "Hour" : "Hours"}`;
  if (unit.startsWith("minute")) return `${sign}${formatNumber(total)} ${total === 1 ? "Minute" : "Minutes"}`;
  if (unit === "energy") return `${sign}${formatNumber(total)} Energy`;
  if (unit === "nerve") return `${sign}${formatNumber(total)} Nerve`;
  return `${sign}${formatNumber(total)} ${total === 1 ? "Point" : "Points"}`;
}

export async function activePeaceGroups(payload) {
  if (!payload || !payload.upgrades || !Array.isArray(payload.upgrades.peace)) {
    throw new Error("Unexpected Torn response: upgrades.peace is missing.");
  }

  const table = await loadOverrides();
  const grouped = new Map();

  for (const branch of [...payload.upgrades.peace].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    for (const upgrade of branch.upgrades ?? []) {
      if ((Number(upgrade.level) || 0) <= 0) continue;
      const custom = findOverride(upgrade, table);
      const category = custom?.category ?? titleCase(branch.name || "Other Active Specials");
      const item = {
        label: custom?.label ?? titleCase(upgrade.name),
        effect: custom?.effect ?? effectFor(upgrade, custom),
        level: Number(upgrade.level),
        source: upgrade
      };
      if (!grouped.has(category)) grouped.set(category, []);
      grouped.get(category).push(item);
    }
  }

  return [...grouped.entries()].map(([name, items]) => ({ name, items }));
}

export function chooseColumnCount(groups) {
  const weight = groups.reduce((sum, group) => sum + group.items.length + 1.35, 0);
  return Math.max(2, Math.min(4, Math.ceil(weight / 8.5)));
}

export function balanceGroups(groups, columnCount = 2) {
  if (!Number.isInteger(columnCount) || columnCount < 1) {
    throw new Error("columnCount must be a positive integer.");
  }
  const columns = Array.from({ length: columnCount }, () => []);
  const weights = Array(columnCount).fill(0);

  for (const group of groups) {
    const index = weights.indexOf(Math.min(...weights));
    columns[index].push(group);
    weights[index] += group.items.length + 1.35;
  }

  return columns;
}
