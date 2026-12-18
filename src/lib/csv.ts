import { GridConfig, GridValue, STATE_CSV_LABEL, allCellKeys, gridColumns, hoursOf, slotColumnName, stateAt } from "./grid";

/** Column headers in export order: column-major (weekday or date), then hour-minor (Section 5). */
export function csvColumns(config: GridConfig): string[] {
  const columns = gridColumns(config);
  const hours = hoursOf(config);
  const cols: string[] = [];
  for (const column of columns) {
    for (const hour of hours) cols.push(slotColumnName(column.key, hour));
  }
  return cols;
}

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Respondent names are user-controlled, and spreadsheet apps evaluate cells
 * starting with these characters as formulas (CSV injection). Prefixing a
 * single quote makes them render as plain text (OWASP guidance).
 */
function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export interface CsvRespondent {
  name: string;
  grid: GridValue;
}

/** Builds the full CSV text (header + one row per respondent) per Section 5. */
export function buildCsv(config: GridConfig, respondents: CsvRespondent[]): string {
  const gridCols = gridColumns(config);
  const hours = hoursOf(config);
  const columns = csvColumns(config);
  const header = ["Name", ...columns];

  const lines: string[] = [header.map(escapeCsvField).join(",")];

  for (const respondent of respondents) {
    const row: string[] = [neutralizeFormula(respondent.name)];
    for (const column of gridCols) {
      for (const hour of hours) {
        const state = stateAt(respondent.grid, column.key, hour);
        row.push(STATE_CSV_LABEL[state]);
      }
    }
    lines.push(row.map(escapeCsvField).join(","));
  }

  // CRLF line endings are the CSV convention and open cleanly in Excel.
  return lines.join("\r\n") + "\r\n";
}

// Re-export for anywhere that just wants every cell key for a config (e.g. seeding an empty grid).
export { allCellKeys };
