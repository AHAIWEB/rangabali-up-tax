import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/staff-account")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "deleteMyStaffAccount",
        summary: "Permanently delete the signed-in staff account after an explicit in-app confirmation.",
        input: z.object({ confirmation: z.literal("DELETE_MY_ACCOUNT") }),
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw apiError(500, "Account could not be deleted");
          return { deleted: true as const };
        },
      }),
    ),
  },
});