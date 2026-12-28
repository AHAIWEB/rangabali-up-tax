import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { BENEFICIARY_COLUMNS, Beneficiary, Program, Ward, toBeneficiary } from "@/lib/api-schemas/records";
import { normalizeSearchText } from "@/lib/tax";

const PAGE_SIZE = 30;
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

export const BeneficiaryFields = z.object({
  name: z.string().trim().min(1).max(120),
  guardianName: text(120),
  nidNo: text(30),
  mobile: text(20),
  ward: Ward,
  village: text(120),
  cardNo: text(40),
  notes: text(300),
});

export function toBeneficiaryColumns(input: z.infer<typeof BeneficiaryFields>) {
  return {
    name: input.name,
    guardian_name: input.guardianName,
    nid_no: input.nidNo ? normalizeSearchText(input.nidNo).replace(/[\s-]/g, "") : null,
    mobile: input.mobile ? normalizeSearchText(input.mobile) : null,
    ward: input.ward,
    village: input.village,
    card_no: input.cardNo,
    notes: input.notes,
  };
}

export const Route = createFileRoute("/api/public/beneficiaries")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBeneficiaries",
        summary: "Search one programme's beneficiaries by name, guardian, NID, mobile or card number.",
        input: z.object({
          program: Program,
          q: z.string().max(80).optional(),
          ward: Ward.optional(),
          offset: z.number().int().min(0).max(100000).optional(),
        }),
        output: z.object({ beneficiaries: z.array(Beneficiary), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase }) => {
          const offset = input.offset ?? 0;
          let query = supabase.from("beneficiaries").select(BENEFICIARY_COLUMNS).eq("program", input.program);
          if (input.ward !== undefined) query = query.eq("ward", input.ward);
          // Characters with a meaning in the filter syntax are dropped from the search text.
          const q = normalizeSearchText(input.q ?? "").replace(/[,()%*\\"]/g, "");
          if (q) {
            query = query.or(
              ["name", "guardian_name", "nid_no", "mobile", "card_no"].map((column) => `${column}.ilike.%${q}%`).join(","),
            );
          }
          const { data, error } = await query
            .order("ward")
            .order("name")
            .order("id")
            .range(offset, offset + PAGE_SIZE - 1);
          if (error) throw error;
          return {
            beneficiaries: data.map(toBeneficiary),
            nextOffset: data.length === PAGE_SIZE ? offset + data.length : null,
          };
        },
      }),
      apiPost({
        name: "createBeneficiary",
        summary: "Add one beneficiary. The same NID cannot be on one programme's list twice.",
        input: BeneficiaryFields.extend({ program: Program }),
        output: Beneficiary,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("beneficiaries")
            .insert({ program: input.program, ...toBeneficiaryColumns(input) })
            .select(BENEFICIARY_COLUMNS)
            .single();
          if (error) {
            if (error.code === "23505") throw apiError(409, "This NID is already on the list");
            throw error;
          }
          return toBeneficiary(data);
        },
      }),
    ),
  },
});
