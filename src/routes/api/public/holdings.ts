import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import {
  HOLDING_COLUMNS,
  Holding,
  HoldingSummary,
  UsageType,
  Ward,
  toHolding,
} from "@/lib/api-schemas/records";
import { normalizeSearchText } from "@/lib/tax";

const PAGE_SIZE = 30;
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

export const Route = createFileRoute("/api/public/holdings")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchHoldings",
        summary: "Search holdings by holding number, taxpayer name, identity number or mobile.",
        input: z.object({
          q: z.string().max(80).optional(),
          ward: Ward.optional(),
          offset: z.number().int().min(0).max(100000).optional(),
        }),
        output: z.object({ holdings: z.array(HoldingSummary), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase }) => {
          const offset = input.offset ?? 0;
          const { data, error } = await supabase.rpc("search_holdings", {
            _q: normalizeSearchText(input.q ?? ""),
            // The function treats a missing ward as "every ward the caller may see".
            _ward: (input.ward ?? null) as unknown as number,
            _limit: PAGE_SIZE,
            _offset: offset,
          });
          if (error) throw error;
          return {
            holdings: data.map((row) => ({
              id: row.id,
              holdingNo: row.holding_no,
              ward: row.ward,
              taxpayerName: row.taxpayer_name,
              guardianName: row.guardian_name,
              village: row.village,
              mobile: row.mobile,
              totalDue: Number(row.total_due),
            })),
            nextOffset: data.length === PAGE_SIZE ? offset + data.length : null,
          };
        },
      }),
      apiPost({
        name: "createHolding",
        summary: "Add a holding, optionally linked to a voter. The holding number is unique within its ward.",
        input: z.object({
          holdingNo: z.string().trim().min(1).max(30),
          ward: Ward,
          voterId: z.uuid().optional(),
          taxpayerName: z.string().trim().min(1).max(120),
          guardianName: z.string().trim().min(1).max(120),
          motherName: optionalText(120),
          identityNo: optionalText(30),
          mobile: optionalText(20),
          occupation: optionalText(60),
          village: optionalText(120),
          roadArea: optionalText(120),
          currentAddress: optionalText(240),
          houseType: z.string().trim().min(1).max(40),
          usageType: UsageType,
        }),
        output: Holding,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("holdings")
            .insert({
              holding_no: normalizeSearchText(input.holdingNo),
              ward: input.ward,
              voter_id: input.voterId ?? null,
              taxpayer_name: input.taxpayerName,
              guardian_name: input.guardianName,
              mother_name: input.motherName,
              identity_no: input.identityNo ? normalizeSearchText(input.identityNo) : null,
              mobile: input.mobile ? normalizeSearchText(input.mobile) : null,
              occupation: input.occupation,
              village: input.village,
              road_area: input.roadArea,
              current_address: input.currentAddress,
              house_type: input.houseType,
              usage_type: input.usageType,
            })
            .select(HOLDING_COLUMNS)
            .single();
          if (error) {
            if (error.code === "23505") throw apiError(409, "Holding number already exists in this ward");
            if (error.code === "23503") throw apiError(404, "Voter not found");
            throw error;
          }
          return toHolding(data);
        },
      }),
    ),
  },
});
