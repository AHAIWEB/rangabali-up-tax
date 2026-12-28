import { describe, expect, it } from "vitest";

import { planImport, splitHeader, suggestMapping } from "@/lib/import-plan";

describe("upload column mapping", () => {
  it("guesses the columns from Bengali headers and keeps the father's name out of the name column", () => {
    expect(suggestMapping(["ক্রমিক", "পিতার নাম", "ভাতাভোগীর নাম", "NID নম্বর", "ওয়ার্ড", "মোবাইল"])).toEqual({
      cardNo: 0,
      guardianName: 1,
      name: 2,
      nidNo: 3,
      ward: 4,
      mobile: 5,
    });
  });

  it("skips title rows above the header", () => {
    const { headers, rows } = splitHeader([["বয়স্ক ভাতা তালিকা"], [], ["নাম", "ওয়ার্ড"], ["রহিম", "৩"], [null, null]]);
    expect(headers).toEqual(["নাম", "ওয়ার্ড"]);
    expect(rows).toEqual([["রহিম", "৩"]]);
  });
});

describe("upload duplicate and validity review", () => {
  const mapping = { name: 0, nidNo: 1, ward: 2 };

  it("leaves out a row whose NID repeats in the file or is already on the list", () => {
    const { mapped, issues } = planImport(
      [
        ["রহিম", "১২৩৪৫৬৭৮৯০", "৩"],
        ["রহিম উদ্দিন", "1234567890", "3"],
        ["করিম", "5555555555", "4"],
      ],
      mapping,
      null,
      new Set(["5555555555"]),
    );
    expect(mapped).toHaveLength(1);
    expect(mapped[0]).toMatchObject({ name: "রহিম", nidNo: "1234567890", ward: 3 });
    expect(issues).toEqual([
      { row: 2, kind: "duplicate", reason: "duplicate_in_file" },
      { row: 3, kind: "duplicate", reason: "already_on_list" },
    ]);
  });

  it("needs a name and a ward, and uses the upload's ward when the sheet has none", () => {
    const { mapped, issues } = planImport([["", "1", "2"], ["সালমা", "", ""]], mapping, null, new Set());
    expect(mapped).toHaveLength(0);
    expect(issues.map(({ reason }) => reason)).toEqual(["missing_name", "missing_ward"]);
    expect(planImport([["সালমা", "", ""]], mapping, 7, new Set()).mapped[0]?.ward).toBe(7);
  });
});
