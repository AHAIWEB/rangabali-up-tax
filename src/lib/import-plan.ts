// Pure rules for turning an uploaded sheet into beneficiary rows. No server imports: tests run these directly.
import { normalizeSearchText, toAsciiDigits } from "@/lib/tax";

export const IMPORT_FIELDS = ["name", "guardianName", "nidNo", "mobile", "ward", "village", "cardNo", "notes"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** For each field, the index of the sheet column it is read from; a missing field is not in the sheet. */
export type ColumnMapping = Partial<Record<ImportField, number>>;

export interface MappedRow {
  name: string;
  guardianName: string | null;
  nidNo: string | null;
  mobile: string | null;
  ward: number;
  village: string | null;
  cardNo: string | null;
  notes: string | null;
}

export interface ImportIssue {
  /** 1-based row number in the sheet's data rows. */
  row: number;
  kind: "invalid" | "duplicate";
  reason: "missing_name" | "missing_ward" | "duplicate_in_file" | "already_on_list";
}

const HEADER_HINTS: Record<ImportField, readonly string[]> = {
  name: ["নাম", "name", "ভাতাভোগী", "উপকারভোগী", "beneficiary"],
  guardianName: ["পিতা", "স্বামী", "father", "husband", "guardian"],
  nidNo: ["nid", "এনআইডি", "জাতীয় পরিচয়", "পরিচয়পত্র", "জন্মনিবন্ধন", "national id"],
  mobile: ["মোবাইল", "mobile", "phone", "ফোন"],
  ward: ["ওয়ার্ড", "ওয়ার্ড", "ward"],
  village: ["গ্রাম", "village", "মহল্লা", "ঠিকানা", "address"],
  cardNo: ["কার্ড", "card", "বই নং", "ক্রমিক", "serial"],
  notes: ["মন্তব্য", "notes", "remarks", "note"],
};

/** Guesses which sheet column feeds each field from the header text; staff correct it before submitting. */
export function suggestMapping(headers: readonly string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const index = headers.findIndex((header, position) => {
      if (used.has(position)) return false;
      const text = header.toLowerCase();
      // "পিতার নাম" is the guardian column, not the name column.
      if (field === "name" && HEADER_HINTS.guardianName.some((hint) => text.includes(hint))) return false;
      if (field === "name" && /মাতা|mother/.test(text)) return false;
      return HEADER_HINTS[field].some((hint) => text.includes(hint));
    });
    if (index >= 0) {
      mapping[field] = index;
      used.add(index);
    }
  }
  return mapping;
}

/** Finds the header row (the first of the fullest rows near the top) and returns it with the rows below it. */
export function splitHeader(table: readonly (readonly unknown[])[]): { headers: string[]; rows: string[][] } {
  const cell = (value: unknown) => (value === null || value === undefined ? "" : String(value).trim());
  const cleaned = table.map((row) => row.map(cell));
  let headerIndex = 0;
  let best = 0;
  cleaned.slice(0, 10).forEach((row, index) => {
    const filled = row.filter(Boolean).length;
    if (filled > best) {
      best = filled;
      headerIndex = index;
    }
  });
  const headers = (cleaned[headerIndex] ?? []).map((header, index) => header || `কলাম ${index + 1}`);
  const rows = cleaned
    .slice(headerIndex + 1)
    .filter((row) => row.some(Boolean))
    .map((row) => headers.map((_, index) => row[index] ?? ""));
  return { headers, rows };
}

function parseWard(text: string): number | null {
  const match = toAsciiDigits(text).match(/\d+/);
  const ward = match ? Number(match[0]) : NaN;
  return ward >= 1 && ward <= 9 ? ward : null;
}

/**
 * Applies the mapping. A row needs a name and a ward (its own, or the upload's default ward).
 * A row whose NID repeats inside the file, or is already on the list, is a duplicate and is left out.
 */
export function planImport(
  rows: readonly (readonly string[])[],
  mapping: ColumnMapping,
  defaultWard: number | null,
  existingNids: ReadonlySet<string>,
): { mapped: MappedRow[]; issues: ImportIssue[] } {
  const mapped: MappedRow[] = [];
  const issues: ImportIssue[] = [];
  const seen = new Set<string>();
  const read = (row: readonly string[], field: ImportField) => {
    const index = mapping[field];
    const value = index === undefined ? "" : (row[index] ?? "").trim().replace(/\s+/g, " ");
    return value || null;
  };
  rows.forEach((row, position) => {
    const number = position + 1;
    const name = read(row, "name");
    if (!name) return void issues.push({ row: number, kind: "invalid", reason: "missing_name" });
    const wardText = read(row, "ward");
    const ward = (wardText ? parseWard(wardText) : null) ?? defaultWard;
    if (ward === null) return void issues.push({ row: number, kind: "invalid", reason: "missing_ward" });
    const nidText = read(row, "nidNo");
    const nidNo = nidText ? normalizeSearchText(nidText).replace(/[\s-]/g, "") : null;
    if (nidNo) {
      if (seen.has(nidNo)) return void issues.push({ row: number, kind: "duplicate", reason: "duplicate_in_file" });
      if (existingNids.has(nidNo)) return void issues.push({ row: number, kind: "duplicate", reason: "already_on_list" });
      seen.add(nidNo);
    }
    const mobile = read(row, "mobile");
    mapped.push({
      name,
      guardianName: read(row, "guardianName"),
      nidNo,
      mobile: mobile ? normalizeSearchText(mobile) : null,
      ward,
      village: read(row, "village"),
      cardNo: read(row, "cardNo"),
      notes: read(row, "notes"),
    });
  });
  return { mapped, issues };
}
