import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { activePeaceGroups, effectFor } from "../src/perks.mjs";

test("multiplies per-level percentage effects", () => {
  assert.equal(effectFor({ ability: "Increases strength gym gains by 1%", level: 6 }), "+6%");
  assert.equal(effectFor({ ability: "Reduces drug addiction gain by 2%", level: 5 }), "−10%");
});

test("formats item capacity", () => {
  assert.equal(effectFor({ ability: "Increases capacity by 1 item", level: 4 }), "+4 Items");
});

test("uses overrides for recruit-friendly labels", async () => {
  const fixture = JSON.parse(await fs.readFile(new URL("../fixtures/peace.json", import.meta.url)));
  const groups = await activePeaceGroups(fixture);
  assert.equal(groups[0].name, "Training");
  assert.equal(groups[0].items[0].label, "Strength Gym Gains");
  assert.equal(groups[1].items[0].label, "Overseas Item Capacity");
});
