import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { DateOnly, Ward } from "@/lib/api-schemas/records";

export const Route = createFileRoute("/api/public/voters/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getVoter",
        summary: "Read one voter with the holdings linked to them.",
        input: z.object({ id: z.uuid() }),
        output: z.object({
          id: z.uuid(),
          voterNo: z.string(),
          serialNo: z.number().nullable(),
          name: z.string(),
          fatherName: z.string().nullable(),
          motherName: z.string().nullable(),
          birthDate: DateOnly.nullable(),
          gender: z.string().nullable(),
          address: z.string().nullable(),
          ward: Ward,
          areaCode: z.string(),
          village: z.string().nullable(),
          postOffice: z.string().nullable(),
          postcode: z.string().nullable(),
          nidNo: z.string().nullable().optional(),
          nameEn: z.string().nullable().optional(),
          holdings: z.array(z.object({ id: z.uuid(), holdingNo: z.string() })),
        }),
        handler: async ({ input, supabase }) => {
          const [voterResult, holdingsResult] = await Promise.all([
            supabase
              .from("voters")
              .select(
                "id, voter_no, serial_no, name, father_name, mother_name, birth_date, gender, address, ward, area_code, village, post_office, postcode, nid_no, name_en",
              )
              .eq("id", input.id)
              .maybeSingle(),
            supabase.from("holdings").select("id, holding_no").eq("voter_id", input.id).order("created_at"),
          ]);
          if (voterResult.error) throw voterResult.error;
          if (holdingsResult.error) throw holdingsResult.error;
          const voter = voterResult.data;
          if (!voter) throw apiError(404, "Voter not found");
          return {
            id: voter.id,
            voterNo: voter.voter_no,
            serialNo: voter.serial_no,
            name: voter.name,
            fatherName: voter.father_name,
            motherName: voter.mother_name,
            birthDate: voter.birth_date,
            gender: voter.gender,
            address: voter.address,
            ward: voter.ward,
            areaCode: voter.area_code,
            village: voter.village,
            postOffice: voter.post_office,
            postcode: voter.postcode,
            nidNo: voter.nid_no,
            nameEn: voter.name_en,
            holdings: holdingsResult.data.map((holding) => ({ id: holding.id, holdingNo: holding.holding_no })),
          };
        },
      }),
    ),
  },
});
