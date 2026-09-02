import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { activePeaceGroups, balanceGroups, chooseColumnCount, effectFor } from "../src/perks.mjs";

test("uses cumulative percentages returned by Torn", () => {
  assert.equal(effectFor({ ability: "Increases strength gym gains by 6%", level: 6 }), "+6%");
  assert.equal(effectFor({ ability: "Reduces drug addiction gain by 10%", level: 5 }), "−10%");
});

test("can derive level-based effects such as travel capacity", () => {
  assert.equal(effectFor(
    { ability: "Increases maximum item capacity while travelling", level: 4 },
    { effectFromLevel: true, unit: "Items" }
  ), "+4 Items");
});

test("uses overrides for recruit-friendly labels", async () => {
  const fixture = JSON.parse(await fs.readFile(new URL("../fixtures/peace.json", import.meta.url)));
  const groups = await activePeaceGroups(fixture);
  assert.equal(groups[0].name, "Training");
  assert.equal(groups[0].items[0].label, "Strength Gym Gains");
  assert.equal(groups[1].items[0].label, "Overseas Item Capacity");
});

test("keeps every active upgrade when balancing adaptive columns", () => {
  const groups = Array.from({ length: 7 }, (_, groupIndex) => ({
    name: `Branch ${groupIndex + 1}`,
    items: Array.from({ length: 4 }, (_, itemIndex) => ({
      label: `Benefit ${groupIndex + 1}.${itemIndex + 1}`,
      effect: "+1%"
    }))
  }));
  const columnCount = chooseColumnCount(groups);
  const columns = balanceGroups(groups, columnCount);
  assert.equal(columnCount, 4);
  assert.equal(columns.flatMap((column) => column).flatMap((group) => group.items).length, 28);
});
