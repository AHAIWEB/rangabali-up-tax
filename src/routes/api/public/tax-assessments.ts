import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Assessment, FiscalYear } from "@/lib/api-schemas/records";
import { computeTaxBalance } from "@/lib/tax";

const Amount = z.number().min(0).max(99999999);

export const Route = createFileRoute("/api/public/tax-assessments")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createTaxAssessment",
        summary: "Set a holding's tax for one fiscal year. Each holding has one assessment per fiscal year.",
        input: z.object({
          holdingId: z.uuid(),
          fiscalYear: FiscalYear,
          assessedTax: Amount,
          previousDue: Amount.optional(),
          discount: Amount.optional(),
        }),
        output: Assessment,
        handler: async ({ input, supabase }) => {
          const [startYear, endYear] = input.fiscalYear.split("-").map(Number);
          if (startYear === undefined || endYear !== startYear + 1) throw apiError(400, "Invalid fiscal year");
          const amounts = {
            assessedTax: input.assessedTax,
            previousDue: input.previousDue ?? 0,
            discount: input.discount ?? 0,
            paid: 0,
          };
          const balance = computeTaxBalance(amounts);
          if (balance.payable < 0) throw apiError(400, "Discount is more than the tax and previous due");

          const { data, error } = await supabase
            .from("tax_assessments")
            .insert({
              holding_id: input.holdingId,
              // Replaced by the holding's own ward when the row is saved.
              ward: 1,
              fiscal_year: input.fiscalYear,
              assessed_tax: amounts.assessedTax,
              previous_due: amounts.previousDue,
              discount: amounts.discount,
            })
            .select("id, fiscal_year")
            .single();
          if (error) {
            if (error.code === "23505") throw apiError(409, "This fiscal year already has an assessment");
            if (error.code === "P0002") throw apiError(404, "Holding not found");
            throw error;
          }
          return { id: data.id, fiscalYear: data.fiscal_year, ...amounts, ...balance };
        },
      }),
    ),
  },
});
