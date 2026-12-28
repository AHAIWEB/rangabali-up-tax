import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/staff-approval")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "reviewStaffApplication",
        summary: "Approve or reject a pending staff application; roles are assigned separately by a Super Admin.",
        input: z.object({
          staffId: z.uuid(),
          decision: z.enum(["approved", "rejected"]),
        }),
        output: z.object({ staffId: z.uuid(), approvalStatus: z.enum(["approved", "rejected"]) }),
        handler: async ({ input, supabase, userId }) => {
          const [{ data: actorProfile, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
            supabase.from("profiles").select("approval_status").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
          ]);
          if (profileError || rolesError) throw apiError(500, "Approval access unavailable");
          const mayReview = actorProfile?.approval_status === "approved" && roles.some(({ role }) => role === "super_admin" || role === "admin");
          if (!mayReview) throw apiError(403, "Not allowed");

          const { data: updated, error } = await supabase
            .from("profiles")
            .update({ approval_status: input.decision })
            .eq("id", input.staffId)
            .eq("approval_status", "pending")
            .select("id, approval_status")
            .maybeSingle();
          if (error) throw error;
          if (!updated) throw apiError(404, "Pending application not found");
          return { staffId: updated.id, approvalStatus: updated.approval_status };
        },
      }),
    ),
  },
});