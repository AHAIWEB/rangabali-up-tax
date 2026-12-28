import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { VoterSummary, Ward } from "@/lib/api-schemas/records";
import { normalizeSearchText } from "@/lib/tax";

const PAGE_SIZE = 30;

export const Route = createFileRoute("/api/public/voters")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchVoters",
        summary: "Search voters by name, parent name, village or voter number, optionally within one ward.",
        input: z.object({
          q: z.string().max(80).optional(),
          ward: Ward.optional(),
          offset: z.number().int().min(0).max(100000).optional(),
        }),
        output: z.object({ voters: z.array(VoterSummary), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase }) => {
          const offset = input.offset ?? 0;
          const { data, error } = await supabase.rpc("search_voters", {
            _q: normalizeSearchText(input.q ?? ""),
            // The function treats a missing ward as "every ward the caller may see".
            _ward: (input.ward ?? null) as unknown as number,
            _limit: PAGE_SIZE,
            _offset: offset,
          });
          if (error) throw error;
          return {
            voters: data.map((row) => ({
              id: row.id,
              voterNo: row.voter_no,
              serialNo: row.serial_no,
              name: row.name,
              fatherName: row.father_name,
              motherName: row.mother_name,
              birthDate: row.birth_date,
              gender: row.gender,
              ward: row.ward,
              areaCode: row.area_code,
              village: row.village,
              holdingId: row.holding_id,
              holdingNo: row.holding_no,
              nidNo: row.nid_no,
              nameEn: row.name_en,
            })),
            nextOffset: data.length === PAGE_SIZE ? offset + data.length : null,
          };
        },
      }),
    ),
  },
});
