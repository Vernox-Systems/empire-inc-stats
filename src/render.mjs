import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { activePeaceGroups, balanceGroups, chooseColumnCount } from "./perks.mjs";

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

function fitText(text, maxWidth, fontSize) {
  const estimatedWidth = String(text).length * fontSize * 0.52;
  return estimatedWidth > maxWidth
    ? ` textLength="${Math.floor(maxWidth)}" lengthAdjust="spacingAndGlyphs"`
    : "";
}

function renderColumn(groups, x, width, columnCount) {
  const presets = {
    2: { heading: 25, body: 23, row: 29, headingAdvance: 34, gap: 10, inset: 22 },
    3: { heading: 20, body: 18, row: 23, headingAdvance: 28, gap: 7, inset: 17 },
    4: { heading: 16, body: 14, row: 18, headingAdvance: 22, gap: 5, inset: 13 }
  };
  const preset = presets[columnCount] ?? presets[4];
  const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const nominalHeight = groups.length * (preset.headingAdvance + preset.gap) + itemCount * preset.row;
  const scale = Math.min(1, 218 / Math.max(nominalHeight, 1));
  const headingSize = Math.max(13, Math.floor(preset.heading * scale));
  const bodySize = Math.max(12, Math.floor(preset.body * scale));
  const row = Math.max(15, Math.floor(preset.row * scale));
  const headingAdvance = Math.max(19, Math.floor(preset.headingAdvance * scale));
  const gap = Math.max(3, Math.floor(preset.gap * scale));
  const inset = preset.inset;
  const effectSpace = Math.max(56, Math.min(85, width * 0.3));
  const labelSpace = width - inset * 2 - effectSpace - 8;
  let y = 228;
  let body = "";

  for (const group of groups) {
    if (!group.items.length) continue;
    const headingX = x + inset + (columnCount <= 3 ? 22 : 17);
    body += `${headerIcon(x + inset, y - 6)}
      <text x="${headingX}" y="${y}" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="${headingSize}" font-weight="bold" letter-spacing=".7" fill="#dc79ff" filter="url(#soft)"${fitText(group.name.toUpperCase(), width - (headingX - x) - inset, headingSize)}>${xml(group.name.toUpperCase())}</text>`;
    y += headingAdvance;
    for (const item of group.items) {
      body += `
        <text x="${x + inset}" y="${y}" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="${bodySize}" fill="#f1ecff"${fitText(item.label, labelSpace, bodySize)}>${xml(item.label)}</text>
        <text x="${x + width - inset}" y="${y}" text-anchor="end" font-family="Nimbus Sans Narrow, DejaVu Sans, sans-serif" font-size="${bodySize}" fill="#f1ecff"${fitText(item.effect, effectSpace, bodySize)}>${xml(item.effect)}</text>`;
      y += row;
    }
    y += gap;
  }
  return body;
}

async function peaceOverlay(payload) {
  const groups = await activePeaceGroups(payload);
  if (!groups.length) throw new Error("No active peacetime upgrades were found.");
  const columnCount = chooseColumnCount(groups);
  const columns = balanceGroups(groups, columnCount);
  const panelX = 38;
  const panelWidth = 960;
  const columnWidth = panelWidth / columnCount;
  const dividers = Array.from({ length: columnCount - 1 }, (_, index) => {
    const x = panelX + columnWidth * (index + 1);
    return `<line x1="${x}" y1="194" x2="${x}" y2="458" stroke="#765080" stroke-width="2" stroke-opacity=".8"/>`;
  }).join("\n");
  const renderedColumns = columns.map((column, index) =>
    renderColumn(column, panelX + columnWidth * index + 5, columnWidth - 10, columnCount)
  ).join("\n");
  const activeCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  console.log(`Rendering ${activeCount} active peacetime upgrades in ${columnCount} columns.`);
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    ${defs()}
    ${shell("PEACETIME LOADOUT")}
    <rect x="38" y="194" width="960" height="264" rx="4" fill="#05050c" fill-opacity=".77" stroke="#8a3cc5" stroke-opacity=".75" stroke-width="2"/>
    ${dividers}
    ${renderedColumns}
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
