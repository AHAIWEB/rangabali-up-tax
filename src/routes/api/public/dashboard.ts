import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/dashboard")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDashboardSummary",
        summary: "Totals for the wards the signed-in staff member may see.",
        output: z.object({
          voterCount: z.number(),
          holdingCount: z.number(),
          totalDue: z.number(),
          collectedToday: z.number(),
          collectedTotal: z.number(),
        }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase.rpc("tax_dashboard_summary");
          if (error) throw error;
          const row = data[0];
          return {
            voterCount: Number(row?.voter_count ?? 0),
            holdingCount: Number(row?.holding_count ?? 0),
            totalDue: Number(row?.total_due ?? 0),
            collectedToday: Number(row?.collected_today ?? 0),
            collectedTotal: Number(row?.collected_total ?? 0),
          };
        },
      }),
    ),
  },
});
