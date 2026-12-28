import { describe, expect, it } from "vitest";

import { canReviewStaffApplications } from "@/lib/staff-access";

describe("staff application review access", () => {
  it("allows an approved administrator to review applications", () => {
    expect(canReviewStaffApplications("approved", ["admin"])).toBe(true);
  });

  it("allows an approved Super Admin to review applications", () => {
    expect(canReviewStaffApplications("approved", ["super_admin"])).toBe(true);
  });

  it("does not grant review access to an unapproved account even if its role row exists", () => {
    expect(canReviewStaffApplications("pending", ["super_admin"])).toBe(false);
    expect(canReviewStaffApplications("rejected", ["admin"])).toBe(false);
    expect(canReviewStaffApplications("deactivated", ["admin"])).toBe(false);
  });

  it("does not grant review access to an approved staff member without an administrator role", () => {
    expect(canReviewStaffApplications("approved", ["data_entry_operator"])).toBe(false);
    expect(canReviewStaffApplications("approved", ["accountant", "viewer_inspector"])).toBe(false);
    expect(canReviewStaffApplications(null, ["admin"])).toBe(false);
  });
});