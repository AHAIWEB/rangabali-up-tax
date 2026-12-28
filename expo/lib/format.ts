const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Shows 0-9 as Bengali digits. */
export function bn(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

/** Reads a number typed with Bengali or English digits, commas or spaces; null when it is not a number. */
export function parseAmount(text: string): number | null {
  const ascii = text
    .replace(/[০-৯]/g, (digit) => String(BENGALI_DIGITS.indexOf(digit)))
    .replace(/[,\s৳]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(ascii)) return null;
  return Number(ascii);
}

/** "৳ ১,২৫০" — paisa shown only when there is any. */
export function taka(amount: number): string {
  const fixed = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  const [whole = "0", fraction] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `৳ ${bn(fraction ? `${grouped}.${fraction}` : grouped)}`;
}

/** "2026-05-12" as "১২/০৫/২০২৬". */
export function dateBn(isoDate: string | null): string {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  return bn(`${day}/${month}/${year}`);
}

/** The fiscal year runs from 1 July to 30 June, written as "2026-2027". */
export function currentFiscalYear(now: Date = new Date()): string {
  const year = now.getFullYear();
  const start = now.getMonth() >= 6 ? year : year - 1;
  return `${start}-${start + 1}`;
}

export const WARDS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
