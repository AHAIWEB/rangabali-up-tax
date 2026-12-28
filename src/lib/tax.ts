// Tax arithmetic shared by the routes and their tests. Amounts are taka with two decimals.

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface TaxAmounts {
  assessedTax: number;
  previousDue: number;
  discount: number;
  paid: number;
}

/** Payable = assessed tax + previous due − discount; due = payable − paid. */
export function computeTaxBalance({ assessedTax, previousDue, discount, paid }: TaxAmounts): {
  payable: number;
  due: number;
} {
  const payable = round2(assessedTax + previousDue - discount);
  return { payable, due: round2(payable - paid) };
}

/** A payment must be more than zero and never more than the remaining due. */
export function isPaymentAllowed(amount: number, due: number): boolean {
  return amount > 0 && round2(amount) <= round2(due);
}

/** The fiscal year runs from 1 July to 30 June, written as "2026-2027". */
export function fiscalYearFor(date: Date): string {
  const year = date.getUTCFullYear();
  const start = date.getUTCMonth() >= 6 ? year : year - 1;
  return `${start}-${start + 1}`;
}

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Turns Bengali digits into 0-9 so numbers match however staff type them. */
export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String(BENGALI_DIGITS.indexOf(digit)));
}

/** Search text as stored: trimmed, single-spaced, digits in 0-9. */
export function normalizeSearchText(text: string): string {
  return toAsciiDigits(text).trim().replace(/\s+/g, " ");
}
