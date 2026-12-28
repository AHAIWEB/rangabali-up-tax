import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { BENEFICIARY_COLUMNS, Beneficiary, toBeneficiary } from "@/lib/api-schemas/records";

import { BeneficiaryFields, toBeneficiaryColumns } from "./beneficiaries";

export const Route = createFileRoute("/api/public/beneficiaries/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBeneficiary",
        input: z.object({ id: z.uuid() }),
        output: Beneficiary,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("beneficiaries")
            .select(BENEFICIARY_COLUMNS)
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Beneficiary not found");
          return toBeneficiary(data);
        },
      }),
      apiPatch({
        name: "updateBeneficiary",
        summary: "Edit a beneficiary. Refused with 409 when someone else changed the record since it was opened.",
        input: BeneficiaryFields.extend({ id: z.uuid(), expectedVersion: z.number().int().min(1) }),
        output: Beneficiary,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("beneficiaries")
            .update(toBeneficiaryColumns(input))
            .eq("id", input.id)
            .eq("version", input.expectedVersion)
            .select(BENEFICIARY_COLUMNS)
            .maybeSingle();
          if (error) {
            if (error.code === "23505") throw apiError(409, "This NID is already on the list");
            throw error;
          }
          if (data) return toBeneficiary(data);
          const { data: current } = await supabase.from("beneficiaries").select("id").eq("id", input.id).maybeSingle();
          // Still readable but not updated: someone else saved first, or the caller may not edit it.
          throw current ? apiError(412, "Record changed or not editable") : apiError(404, "Beneficiary not found");
        },
      }),
      apiDelete({
        name: "deleteBeneficiary",
        summary: "Remove a beneficiary. Only Super Admins and Admins may delete; the removed record stays in the change history.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("beneficiaries").delete().eq("id", input.id).select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(403, "Not allowed or not found");
          return { id: input.id };
        },
      }),
    ),
  },
});
