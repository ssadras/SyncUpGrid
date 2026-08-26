// Generates weekly_availability_template.csv from the same column-naming
// rules as src/lib/csv.ts, so the shipped template can never drift from
// what a real export produces. Run with: node scripts/generate-template.mjs
import { writeFileSync } from "node:fs";

const ALL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_HOUR = 9;
const END_HOUR = 21;

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

const columns = [];
for (const day of ALL_DAYS) {
  for (let h = START_HOUR; h < END_HOUR; h++) {
    columns.push(`${day}_${pad2(h)}-${pad2(h + 1)}`);
  }
}

const header = ["Name", ...columns];

// One illustrative example row (mirrors the spec's Section 5 example: Alice).
const exampleStates = columns.map((col) => {
  if (col === "Mon_09-10" || col === "Mon_12-13" || col === "Mon_15-16") return "Fully available";
  if (col === "Mon_10-11" || col === "Mon_16-17") return "Not preferable";
  return "Not available";
});

const rows = [header.join(","), ["Alice", ...exampleStates].join(",")];

writeFileSync("weekly_availability_template.csv", rows.join("\r\n") + "\r\n", "utf8");
console.log(`Wrote weekly_availability_template.csv with ${columns.length} slot columns.`);
