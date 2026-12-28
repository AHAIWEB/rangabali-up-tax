import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Assessment, HOLDING_COLUMNS, Holding, Payment, PaymentMethod, toHolding } from "@/lib/api-schemas/records";
import { computeTaxBalance } from "@/lib/tax";

export const Route = createFileRoute("/api/public/holdings/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getHolding",
        summary: "Read one holding with its yearly tax assessments, balances and receipts.",
        input: z.object({ id: z.uuid() }),
        output: z.object({
          holding: Holding,
          assessments: z.array(Assessment),
          payments: z.array(Payment),
          totalDue: z.number(),
        }),
        handler: async ({ input, supabase }) => {
          const { data: holding, error } = await supabase
            .from("holdings")
            .select(HOLDING_COLUMNS)
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!holding) throw apiError(404, "Holding not found");

          const { data: assessmentRows, error: assessmentError } = await supabase
            .from("tax_assessments")
            .select("id, fiscal_year, assessed_tax, previous_due, discount")
            .eq("holding_id", input.id)
            .order("fiscal_year", { ascending: false });
          if (assessmentError) throw assessmentError;

          const assessmentIds = assessmentRows.map(({ id }) => id);
          const { data: paymentRows, error: paymentError } = assessmentIds.length
            ? await supabase
                .from("tax_payments")
                .select("id, assessment_id, amount, paid_on, method, receipt_no")
                .in("assessment_id", assessmentIds)
                .order("created_at", { ascending: false })
            : { data: [], error: null };
          if (paymentError) throw paymentError;

          const paidByAssessment = new Map<string, number>();
          for (const payment of paymentRows) {
            paidByAssessment.set(
              payment.assessment_id,
              (paidByAssessment.get(payment.assessment_id) ?? 0) + Number(payment.amount),
            );
          }

          const assessments = assessmentRows.map((row) => {
            const amounts = {
              assessedTax: Number(row.assessed_tax),
              previousDue: Number(row.previous_due),
              discount: Number(row.discount),
              paid: Math.round((paidByAssessment.get(row.id) ?? 0) * 100) / 100,
            };
            return { id: row.id, fiscalYear: row.fiscal_year, ...amounts, ...computeTaxBalance(amounts) };
          });

          return {
            holding: toHolding(holding),
            assessments,
            payments: paymentRows.map((row) => ({
              id: row.id,
              assessmentId: row.assessment_id,
              amount: Number(row.amount),
              paidOn: row.paid_on,
              method: PaymentMethod.catch("cash").parse(row.method),
              receiptNo: row.receipt_no,
            })),
            totalDue: Math.round(assessments.reduce((sum, { due }) => sum + due, 0) * 100) / 100,
          };
        },
      }),
    ),
  },
});
