import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ImportSummary, ImportStatus, Program, Ward } from "@/lib/api-schemas/records";
import { splitHeader, suggestMapping } from "@/lib/import-plan";
import { requireStaffRole } from "@/lib/staff-check.server";

const MAX_ROWS = 5000;
const Mapping = z.object({
  name: z.number().int().min(0).optional(),
  guardianName: z.number().int().min(0).optional(),
  nidNo: z.number().int().min(0).optional(),
  mobile: z.number().int().min(0).optional(),
  ward: z.number().int().min(0).optional(),
  village: z.number().int().min(0).optional(),
  cardNo: z.number().int().min(0).optional(),
  notes: z.number().int().min(0).optional(),
});

function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function readTable(fileName: string, base64: string): Promise<unknown[][]> {
  const bytes = decodeBase64(base64);
  const extension = fileName.toLowerCase().split(".").pop() ?? "";
  if (extension === "json") {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const list = Array.isArray(parsed) ? parsed : Object.values(parsed as Record<string, unknown>).find(Array.isArray);
    if (!Array.isArray(list)) throw apiError(400, "JSON file has no list of rows");
    const objects = list.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null);
    const headers = [...new Set(objects.flatMap((item) => Object.keys(item)))];
    return [headers, ...objects.map((item) => headers.map((header) => item[header]))];
  }
  if (extension !== "xlsx" && extension !== "xls" && extension !== "csv") throw apiError(415, "Unsupported file type");
  const XLSX = await import("xlsx");
  const workbook =
    extension === "csv"
      ? XLSX.read(new TextDecoder().decode(bytes).replace(/^\uFEFF/, ""), { type: "string", raw: true })
      : XLSX.read(bytes, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) throw apiError(400, "File has no sheet");
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" });
}

export const Route = createFileRoute("/api/public/imports")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listImports",
        summary: "Uploads the caller made, and for admins every upload, newest first.",
        input: z.object({ status: ImportStatus.optional() }),
        output: z.object({ imports: z.array(ImportSummary) }),
        handler: async ({ input, supabase }) => {
          let query = supabase
            .from("import_batches")
            .select(
              "id, program, file_name, status, total_rows, valid_rows, duplicate_rows, invalid_rows, inserted_rows, created_at",
            )
            .neq("status", "draft");
          if (input.status) query = query.eq("status", input.status);
          const { data, error } = await query.order("created_at", { ascending: false }).limit(50);
          if (error) throw error;
          return {
            imports: data.map((row) => ({
              id: row.id,
              program: Program.parse(row.program),
              fileName: row.file_name,
              status: ImportStatus.parse(row.status),
              totalRows: row.total_rows,
              validRows: row.valid_rows,
              duplicateRows: row.duplicate_rows,
              invalidRows: row.invalid_rows,
              insertedRows: row.inserted_rows,
              createdAt: new Date(row.created_at).toISOString(),
            })),
          };
        },
      }),
      apiPost({
        name: "previewImport",
        summary: "Read an uploaded Excel, CSV or JSON sheet and return its columns with a suggested mapping. Nothing is added to the list yet.",
        input: z.object({
          program: Program,
          fileName: z.string().trim().min(1).max(200),
          fileBase64: z.string().min(1).max(8_000_000),
          defaultWard: Ward.optional(),
        }),
        output: z.object({
          batchId: z.uuid(),
          headers: z.array(z.string()),
          sampleRows: z.array(z.array(z.string())),
          suggestedMapping: Mapping,
          totalRows: z.number(),
        }),
        handler: async ({ input, supabase, userId }) => {
          await requireStaffRole(supabase, userId, ["super_admin", "admin", "data_entry_operator"]);
          let table: unknown[][];
          try {
            table = await readTable(input.fileName, input.fileBase64);
          } catch (error) {
            if (error instanceof Error && error.name === "ApiRouteError") throw error;
            throw apiError(400, "File could not be read");
          }
          const { headers, rows } = splitHeader(table);
          if (rows.length === 0) throw apiError(400, "File has no rows");
          if (rows.length > MAX_ROWS) throw apiError(413, "Too many rows");
          const { data, error } = await supabase
            .from("import_batches")
            .insert({
              program: input.program,
              file_name: input.fileName,
              default_ward: input.defaultWard ?? null,
              headers,
              raw_rows: rows,
              total_rows: rows.length,
            })
            .select("id")
            .single();
          if (error) throw error;
          return {
            batchId: data.id,
            headers,
            sampleRows: rows.slice(0, 3),
            suggestedMapping: suggestMapping(headers),
            totalRows: rows.length,
          };
        },
      }),
    ),
  },
});
