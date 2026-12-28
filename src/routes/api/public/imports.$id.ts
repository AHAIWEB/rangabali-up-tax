import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";
import { IMPORT_FIELDS, planImport, type ColumnMapping } from "@/lib/import-plan";

const Mapping = z.object({
  name: z.number().int().min(0),
  guardianName: z.number().int().min(0).optional(),
  nidNo: z.number().int().min(0).optional(),
  mobile: z.number().int().min(0).optional(),
  ward: z.number().int().min(0).optional(),
  village: z.number().int().min(0).optional(),
  cardNo: z.number().int().min(0).optional(),
  notes: z.number().int().min(0).optional(),
});

export const Route = createFileRoute("/api/public/imports/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "submitImport",
        summary: "Apply the column mapping, check every row and its duplicates, and send the upload for admin approval.",
        input: z.object({ id: z.uuid(), mapping: Mapping }),
        output: z.object({
          totalRows: z.number(),
          validRows: z.number(),
          duplicateRows: z.number(),
          invalidRows: z.number(),
        }),
        handler: async ({ input, supabase }) => {
          const { data: batch, error } = await supabase
            .from("import_batches")
            .select("id, program, status, raw_rows, default_ward")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!batch || batch.status !== "draft") throw apiError(404, "Upload not found");

          const rows = z.array(z.array(z.string())).parse(batch.raw_rows);
          const mapping: ColumnMapping = {};
          for (const field of IMPORT_FIELDS) {
            const index = input.mapping[field];
            if (index !== undefined) mapping[field] = index;
          }

          // Every NID already on this programme's list, read page by page.
          const existing = new Set<string>();
          for (let from = 0; ; from += 1000) {
            const page = await supabase
              .from("beneficiaries")
              .select("nid_no")
              .eq("program", batch.program)
              .not("nid_no", "is", null)
              .order("id")
              .range(from, from + 999);
            if (page.error) throw page.error;
            for (const row of page.data) if (row.nid_no) existing.add(row.nid_no);
            if (page.data.length < 1000) break;
          }

          const { mapped, issues } = planImport(rows, mapping, batch.default_ward, existing);
          const duplicateRows = issues.filter(({ kind }) => kind === "duplicate").length;
          const summary = {
            totalRows: rows.length,
            validRows: mapped.length,
            duplicateRows,
            invalidRows: issues.length - duplicateRows,
          };
          const { data: saved, error: saveError } = await supabase
            .from("import_batches")
            .update({
              status: "pending",
              mapping,
              mapped_rows: mapped.map((row) => ({ ...row })),
              issues: issues.slice(0, 500).map((issue) => ({ ...issue })),
              total_rows: summary.totalRows,
              valid_rows: summary.validRows,
              duplicate_rows: summary.duplicateRows,
              invalid_rows: summary.invalidRows,
            })
            .eq("id", input.id)
            .eq("status", "draft")
            .select("id");
          if (saveError) throw saveError;
          if (saved.length === 0) throw apiError(403, "Not allowed");
          return summary;
        },
      }),
      apiPost({
        name: "reviewImport",
        summary: "A Super Admin or Admin approves an upload, which adds its checked rows to the list, or rejects it.",
        input: z.object({ id: z.uuid(), decision: z.enum(["approved", "rejected"]) }),
        output: z.object({ status: z.enum(["approved", "rejected"]), insertedRows: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.decision === "approved") {
            const { data, error } = await supabase.rpc("approve_import_batch", { _batch_id: input.id });
            if (error) {
              if (error.code === "P0002") throw apiError(404, "Pending upload not found");
              if (error.code === "42501") throw apiError(403, "Not allowed");
              throw error;
            }
            return { status: "approved" as const, insertedRows: Number(data) };
          }
          const { requireStaffRole } = await import("@/lib/staff-check.server");
          await requireStaffRole(supabase, userId, ["super_admin", "admin"]);
          const { data, error } = await supabase
            .from("import_batches")
            .update({ status: "rejected", reviewed_by: userId, reviewed_at: new Date().toISOString() })
            .eq("id", input.id)
            .eq("status", "pending")
            .select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Pending upload not found");
          return { status: "rejected" as const, insertedRows: 0 };
        },
      }),
    ),
  },
});
