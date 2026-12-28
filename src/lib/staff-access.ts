export type StaffRole = "super_admin" | "admin" | "data_entry_operator" | "accountant" | "viewer_inspector";
export type StaffApprovalStatus = "pending" | "approved" | "rejected" | "deactivated";

export function canReviewStaffApplications(status: StaffApprovalStatus | null, roles: readonly StaffRole[]): boolean {
  return status === "approved" && roles.some((role) => role === "super_admin" || role === "admin");
}