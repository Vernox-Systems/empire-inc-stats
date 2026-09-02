import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { activePeaceGroups, balanceGroups } from "./perks.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1036;
const HEIGHT = 506;

function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

function xml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

async function fetchUpgrades() {
  const key = process.env.TORN_API_KEY;
  if (!key) throw new Error("TORN_API_KEY is not set.");

  const response = await fetch("https://api.torn.com/v2/faction/upgrades?comment=EmpireIncFactionPerks", {
    headers: {
      Authorization: `ApiKey ${key}`,
      Accept: "application/json",
      "User-Agent": "EmpireIncFactionPerks/1.0"
    },
    signal: AbortSignal.timeout(30_000)
  });

  if (!response.ok) throw new Error(`Torn API returned HTTP ${response.status}.`);
  const payload = await response.json();
  if (payload?.error) throw new Error(`Torn API error ${payload.error.code}: ${payload.error.error}`);
  return payload;
}

async function loadPayload() {
  const input = option("--input");
  return input
    ? JSON.parse(await fs.readFile(path.resolve(projectRoot, input), "utf8"))
    : fetchUpgrades();
}

function defs() {
  return `
    <defs>
      <linearGradient id="title" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ff6df1"/>
        <stop offset="0.48" stop-color="#c47bff"/>
        <stop offset="1" stop-color="#48bfff"/>
      </linearGradient>
      <linearGradient id="war" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ff4f9a"/>
        <stop offset="1" stop-color="#ffb454"/>
      </linearGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="5" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;
}

function shell(subtitle, subtitleFill = "#71ddff") {
  return `
    <text x="518" y="91" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif"
      font-size="87" font-style="italic" font-weight="bold" letter-spacing="2"
      fill="url(#title)" stroke="#29145b" stroke-width="4" paint-order="stroke" filter="url(#glow)">EMPIRE.INC.</text>
    <text x="518" y="137" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif"
      font-size="37" font-weight="bold" letter-spacing="1.4" fill="#f2d3ff" stroke="#32125f" stroke-width="2" paint-order="stroke" filter="url(#soft)">CURRENT MEMBER PERKS</text>
    <text x="518" y="173" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif"
      font-size="27" font-weight="bold" letter-spacing="1.3" fill="${subtitleFill}" filter="url(#soft)">${xml(subtitle)}</text>`;
}

function headerIcon(x, y) {
  return `<path d="M${x} ${y} l9 -9 l9 9 l-9 9 z" fill="#d77bff" stroke="#ffbaff" stroke-width="1.5" filter="url(#soft)"/>`;
}

function renderColumn(groups, x, width) {
  const maxItems = 7;
  const flatCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const hidden = Math.max(0, flatCount - maxItems);
  let remaining = maxItems;
  let y = 228;
  let body = "";

  for (const group of groups) {
    if (remaining <= 0) break;
    const items = group.items.slice(0, remaining);
    if (!items.length) continue;
    body += `${headerIcon(x + 18, y - 6)}
      <text x="${x + 40}" y="${y}" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="25" font-weight="bold" letter-spacing=".8" fill="#dc79ff" filter="url(#soft)">${xml(group.name.toUpperCase())}</text>`;
    y += 34;
    for (const item of items) {
      body += `
        <text x="${x + 22}" y="${y}" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="23" fill="#f1ecff">${xml(item.label)}</text>
        <text x="${x + width - 18}" y="${y}" text-anchor="end" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="23" fill="#f1ecff">${xml(item.effect)}</text>`;
      y += 29;
    }
    remaining -= items.length;
    y += 10;
  }

  if (hidden > 0) {
    body += `<text x="${x + 22}" y="${Math.min(y, 436)}" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="19" font-style="italic" fill="#bda9d3">+${hidden} more active benefits</text>`;
  }
  return body;
}

async function peaceOverlay(payload) {
  const groups = await activePeaceGroups(payload);
  if (!groups.length) throw new Error("No active peacetime upgrades were found.");
  const [left, right] = balanceGroups(groups);
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    ${defs()}
    ${shell("PEACETIME LOADOUT")}
    <rect x="38" y="194" width="960" height="264" rx="4" fill="#05050c" fill-opacity=".77" stroke="#8a3cc5" stroke-opacity=".75" stroke-width="2"/>
    <line x1="518" y1="194" x2="518" y2="458" stroke="#765080" stroke-width="2" stroke-opacity=".8"/>
    ${renderColumn(left, 43, 470)}
    ${renderColumn(right, 523, 470)}
    <text x="518" y="489" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="22" font-weight="bold" letter-spacing="2" fill="#58d9ff" filter="url(#soft)">LIVE FACTION DATA  •  UPDATED AUTOMATICALLY</text>
  </svg>`;
}

function warOverlay() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    ${defs()}
    ${shell("WAR MODE ACTIVE", "url(#war)")}
    <rect x="95" y="198" width="846" height="256" rx="10" fill="#05040a" fill-opacity=".87" stroke="#ff5d9d" stroke-opacity=".9" stroke-width="3"/>
    <g transform="translate(190 243)" filter="url(#soft)">
      <path d="M54 0 L104 18 V66 C104 108 82 140 54 154 C26 140 4 108 4 66 V18 Z" fill="#41113d" stroke="#ff75ca" stroke-width="4"/>
      <rect x="31" y="58" width="46" height="45" rx="6" fill="#120a1d" stroke="#ffa8dc" stroke-width="3"/>
      <path d="M39 59 V45 C39 25 69 25 69 45 V59" fill="none" stroke="#ffa8dc" stroke-width="6"/>
      <circle cx="54" cy="80" r="5" fill="#ffcfeb"/>
    </g>
    <text x="620" y="286" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="42" font-weight="bold" letter-spacing="1" fill="url(#war)" filter="url(#soft)">FACTION STATS</text>
    <text x="620" y="334" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="42" font-weight="bold" letter-spacing="1" fill="#f5e8ff">ARE CONFIDENTIAL</text>
    <text x="620" y="382" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="22" fill="#cbbbd9">Current wartime upgrades are hidden.</text>
    <text x="620" y="412" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="22" fill="#cbbbd9">Peacetime benefits return automatically after the war.</text>
    <text x="518" y="489" text-anchor="middle" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="22" font-weight="bold" letter-spacing="2" fill="#58d9ff" filter="url(#soft)">LIVE FACTION DATA  •  UPDATED AUTOMATICALLY</text>
  </svg>`;
}

async function main() {
  const payload = await loadPayload();
  const mode = process.env.FORCE_MODE || payload.state;
  if (mode !== "peace" && mode !== "war") throw new Error(`Unexpected faction state: ${mode}`);

  const output = path.resolve(projectRoot, option("--output", "site/faction-perks.png"));
  const background = path.join(projectRoot, "assets", "perks-background.png");
  const overlay = mode === "war" ? warOverlay() : await peaceOverlay(payload);

  await fs.mkdir(path.dirname(output), { recursive: true });
  await sharp(background)
    .resize(WIDTH, HEIGHT, { fit: "cover", position: "centre" })
    .composite([{ input: Buffer.from(overlay) }])
    .png({ compressionLevel: 9, palette: false })
    .toFile(output);

  console.log(`Rendered ${mode} image: ${output}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
