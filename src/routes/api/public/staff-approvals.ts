import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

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
          const mayReview =
            actorProfile?.approval_status === "approved" &&
            roleRows.some(({ role }) => role === "super_admin" || role === "admin");
          if (!mayReview) throw apiError(403, "Not allowed");

          const { data: rows, error } = await supabase
            .from("profiles")
            .select("id, full_name, phone, created_at")
            .eq("approval_status", "pending")
            .order("created_at", { ascending: true })
            .limit(50);
          if (error) throw apiError(500, "Pending applications unavailable");

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const applications = await Promise.all(
            rows.map(async (row) => {
              const { data: identity, error: identityError } = await supabaseAdmin.auth.admin.getUserById(row.id);
              if (identityError) throw apiError(500, "Pending applications unavailable");
              return {
                id: row.id,
                email: identity.user?.email ?? null,
                fullName: row.full_name,
                phone: row.phone,
                submittedAt: row.created_at,
              };
            }),
          );

          return { applications };
        },
      }),
    ),
  },
});