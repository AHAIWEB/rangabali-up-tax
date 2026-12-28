import { describe, expect, it } from "vitest";

import { computeTaxBalance, fiscalYearFor, isPaymentAllowed, normalizeSearchText } from "@/lib/tax";

describe("holding tax balance", () => {
  it("adds previous due to the assessed tax and subtracts the discount", () => {
    expect(computeTaxBalance({ assessedTax: 500, previousDue: 200, discount: 50, paid: 0 })).toEqual({
      payable: 650,
      due: 650,
    });
  });

  it("subtracts what was paid from the payable amount", () => {
    expect(computeTaxBalance({ assessedTax: 500, previousDue: 200, discount: 50, paid: 400 })).toEqual({
      payable: 650,
      due: 250,
    });
    expect(computeTaxBalance({ assessedTax: 100.1, previousDue: 0.2, discount: 0, paid: 100.3 }).due).toBe(0);
  });
});

describe("tax payment limit", () => {
  it("allows a payment up to the remaining due", () => {
    expect(isPaymentAllowed(250, 250)).toBe(true);
    expect(isPaymentAllowed(100, 250)).toBe(true);
  });

  it("refuses a payment above the remaining due, or of zero", () => {
    expect(isPaymentAllowed(250.01, 250)).toBe(false);
    expect(isPaymentAllowed(0, 250)).toBe(false);
  });
});

describe("fiscal year", () => {
  it("starts on 1 July", () => {
    expect(fiscalYearFor(new Date(Date.UTC(2026, 11, 29)))).toBe("2026-2027");
    expect(fiscalYearFor(new Date(Date.UTC(2027, 5, 30)))).toBe("2026-2027");
    expect(fiscalYearFor(new Date(Date.UTC(2027, 6, 1)))).toBe("2027-2028");
  });
});

describe("search text", () => {
  it("matches a voter number typed in Bengali digits", () => {
    expect(normalizeSearchText(" ৭৮০৮৪২৩৫৯৪৬০ ")).toBe("780842359460");
  });
});
