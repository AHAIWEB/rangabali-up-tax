import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { canReviewStaffApplications } from "@/lib/staff-access";

export const Route = createFileRoute("/api/public/staff-approvals")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPendingStaffApprovals",
        summary: "List pending staff applications for approved administrators.",
        output: z.object({
          applications: z.array(
            z.object({
              id: z.uuid(),
              email: z.email().nullable(),
              fullName: z.string().nullable(),
              phone: z.string().nullable(),
              submittedAt: z.iso.datetime({ offset: true }),
            }),
          ),
        }),
        handler: async ({ supabase, userId }) => {
          const [{ data: actorProfile, error: profileError }, { data: roleRows, error: roleError }] = await Promise.all([
            supabase.from("profiles").select("approval_status").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
          ]);
          if (profileError || roleError) throw apiError(500, "Approval access unavailable");
          if (!canReviewStaffApplications(actorProfile?.approval_status ?? null, roleRows.map(({ role }) => role))) {
            throw apiError(403, "Not allowed");
          }

          const { data: rows, error } = await supabase
            .from("profiles")
            .select("id, email, full_name, phone, created_at")
            .eq("approval_status", "pending")
            .order("created_at", { ascending: true })
            .limit(50);
          if (error) throw apiError(500, "Pending applications unavailable");

          return {
            applications: rows.map((row) => ({
              id: row.id,
              email: row.email,
              fullName: row.full_name,
              phone: row.phone,
              submittedAt: row.created_at,
            })),
          };
        },
      }),
    ),
  },
});