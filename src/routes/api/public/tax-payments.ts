import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { DateOnly, Payment, PaymentMethod } from "@/lib/api-schemas/records";

export const Route = createFileRoute("/api/public/tax-payments")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "recordTaxPayment",
        summary: "Record a tax payment and issue its receipt number. A payment can never exceed the remaining due.",
        input: z.object({
          assessmentId: z.uuid(),
          amount: z.number().positive().max(99999999),
          paidOn: DateOnly.optional(),
          method: PaymentMethod.optional(),
        }),
        output: Payment,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("tax_payments")
            .insert({
              assessment_id: input.assessmentId,
              // Ward and receipt number are set from the assessment when the row is saved.
              ward: 1,
              receipt_no: "",
              amount: Math.round(input.amount * 100) / 100,
              method: input.method ?? "cash",
              ...(input.paidOn ? { paid_on: input.paidOn } : {}),
            })
            .select("id, assessment_id, amount, paid_on, method, receipt_no")
            .single();
          if (error) {
            if (error.code === "23514") throw apiError(400, "Payment is more than the remaining due");
            if (error.code === "P0002") throw apiError(404, "Assessment not found");
            throw error;
          }
          return {
            id: data.id,
            assessmentId: data.assessment_id,
            amount: Number(data.amount),
            paidOn: data.paid_on,
            method: PaymentMethod.catch("cash").parse(data.method),
            receiptNo: data.receipt_no,
          };
        },
      }),
    ),
  },
});
