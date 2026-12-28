import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

const ApprovalStatus = z.enum(["pending", "approved", "rejected", "deactivated"]);
const StaffRole = z.enum(["super_admin", "admin", "data_entry_operator", "accountant", "viewer_inspector"]);

export const Route = createFileRoute("/api/public/staff")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyStaffAccess",
        summary: "Read the signed-in staff member's own approval, role, and service-area status.",
        output: z.object({
          profile: z
            .object({
              fullName: z.string().nullable(),
              phone: z.string().nullable(),
              approvalStatus: ApprovalStatus,
            })
            .nullable(),
          roles: z.array(StaffRole),
          areas: z.array(
            z.object({
              district: z.string(),
              upazila: z.string(),
              unionName: z.string(),
              ward: z.number().nullable(),
            }),
          ),
        }),
        handler: async ({ supabase, userId }) => {
          const [profileResult, rolesResult, areasResult] = await Promise.all([
            supabase
              .from("profiles")
              .select("full_name, phone, approval_status")
              .eq("id", userId)
              .maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
            supabase
              .from("user_area_assignments")
              .select("district, upazila, union_name, ward")
              .eq("user_id", userId),
          ]);

          if (profileResult.error || rolesResult.error || areasResult.error) throw apiError(500, "Staff status unavailable");

          return {
            profile: profileResult.data
              ? {
                  fullName: profileResult.data.full_name,
                  phone: profileResult.data.phone,
                  approvalStatus: profileResult.data.approval_status,
                }
              : null,
            roles: rolesResult.data.map(({ role }) => role),
            areas: areasResult.data.map((area) => ({
              district: area.district,
              upazila: area.upazila,
              unionName: area.union_name,
              ward: area.ward,
            })),
          };
        },
      }),
    ),
  },
});