import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";
import { DateOnly, Ward } from "@/lib/api-schemas/records";
import { requireStaffRole } from "@/lib/staff-check.server";
import { normalizeSearchText } from "@/lib/tax";

const Extracted = z.object({
  nameBn: z.string(),
  nameEn: z.string(),
  fatherName: z.string(),
  motherName: z.string(),
  birthDate: z.string(),
  idNumber: z.string(),
});

const CARD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["nameBn", "nameEn", "fatherName", "motherName", "birthDate", "idNumber"],
  properties: {
    nameBn: { type: "string", description: "Holder's name in Bengali, as printed. Empty if not visible." },
    nameEn: { type: "string", description: "Holder's name in English, as printed. Empty if not visible." },
    fatherName: { type: "string", description: "Father's (or husband's) name in Bengali. Empty if not visible." },
    motherName: { type: "string", description: "Mother's name in Bengali. Empty if not visible." },
    birthDate: { type: "string", description: "Date of birth as YYYY-MM-DD. Empty if not visible." },
    idNumber: { type: "string", description: "NID, voter or birth registration number, digits 0-9 only. Empty if not visible." },
  },
} as const;

export const Route = createFileRoute("/api/public/identity-scan")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "scanIdentityCard",
        summary: "Read an NID, voter slip or birth registration photo and list the voters that best match its name, father and mother. Nothing is saved until staff confirm a match.",
        input: z.object({
          imageBase64: z.string().min(100).max(8_000_000),
          mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        }),
        output: z.object({
          extracted: Extracted,
          matches: z.array(
            z.object({
              id: z.uuid(),
              voterNo: z.string(),
              name: z.string(),
              fatherName: z.string().nullable(),
              motherName: z.string().nullable(),
              birthDate: DateOnly.nullable(),
              ward: Ward,
              village: z.string().nullable(),
              nidNo: z.string().nullable(),
              nameMatches: z.boolean(),
              fatherMatches: z.boolean(),
              motherMatches: z.boolean(),
              birthDateMatches: z.boolean(),
              score: z.number(),
            }),
          ),
        }),
        handler: async ({ input, supabase, userId }) => {
          // Only approved entry staff may spend an AI reading.
          await requireStaffRole(supabase, userId, ["super_admin", "admin", "data_entry_operator"]);

          const { GatewayError, streamResponse } = await import("@lovable.dev/ai-gateway");
          let text = "";
          try {
            const stream = await streamResponse({
              model: "openai/gpt-6.1-sol",
              reasoning: { effort: "low" },
              input: [
                {
                  role: "user",
                  content: [
                    {
                      type: "input_text",
                      text: "This is a photo of a Bangladeshi National ID card, voter slip or birth registration certificate. Read the printed fields exactly as written. Leave a field empty when you cannot read it; never guess.",
                    },
                    {
                      type: "input_image",
                      image_url: `data:${input.mimeType};base64,${input.imageBase64}`,
                      detail: "high",
                    },
                  ],
                },
              ],
              text: { format: { type: "json_schema", name: "identity_card", schema: CARD_SCHEMA, strict: true } },
            });
            let completed = false;
            for await (const event of stream) {
              if (event.type === "response.output_text.done") text = event.text;
              if (event.type === "response.completed") completed = true;
            }
            if (!completed) throw apiError(502, "Card could not be read");
          } catch (error) {
            if (error instanceof GatewayError) {
              console.error("identity scan failed", error.code, error.httpStatus);
              if (error.httpStatus === 402) throw apiError(402, "AI credits exhausted");
              if (error.httpStatus === 429) throw apiError(429, "Too many scans, try again shortly");
              throw apiError(502, "Card could not be read");
            }
            throw error;
          }

          const parsed = Extracted.safeParse(JSON.parse(text || "{}"));
          if (!parsed.success) throw apiError(502, "Card could not be read");
          const extracted = {
            ...parsed.data,
            idNumber: normalizeSearchText(parsed.data.idNumber).replace(/\D/g, ""),
            birthDate: DateOnly.safeParse(parsed.data.birthDate).success ? parsed.data.birthDate : "",
          };
          if (!extracted.nameBn && !extracted.idNumber) return { extracted, matches: [] };

          const { data, error } = await supabase.rpc("match_voters", {
            _name: extracted.nameBn,
            _father: extracted.fatherName,
            _mother: extracted.motherName,
            // The function treats a missing date as "do not compare dates".
            _birth_date: (extracted.birthDate || null) as unknown as string,
            _nid: extracted.idNumber,
          });
          if (error) throw error;
          return {
            extracted,
            matches: data.map((row) => ({
              id: row.id,
              voterNo: row.voter_no,
              name: row.name,
              fatherName: row.father_name,
              motherName: row.mother_name,
              birthDate: row.birth_date,
              ward: row.ward,
              village: row.village,
              nidNo: row.nid_no,
              nameMatches: row.name_score >= 0.6,
              fatherMatches: row.father_score >= 0.6,
              motherMatches: row.mother_score >= 0.6,
              birthDateMatches: row.birth_date_matches,
              score: Math.round(row.score * 100) / 100,
            })),
          };
        },
      }),
      apiPatch({
        name: "confirmVoterIdentity",
        summary: "After staff check a scanned card against a voter, save the NID number and English name on that voter.",
        input: z.object({
          voterId: z.uuid(),
          nidNo: z.string().trim().min(8).max(20),
          nameEn: z.string().trim().max(120).optional(),
        }),
        output: z.object({ voterId: z.uuid(), nidNo: z.string(), nameEn: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const nidNo = normalizeSearchText(input.nidNo).replace(/\D/g, "");
          if (nidNo.length < 8) throw apiError(400, "Invalid NID number");
          const { data, error } = await supabase
            .from("voters")
            .update({
              nid_no: nidNo,
              name_en: input.nameEn ? input.nameEn : null,
              identity_confirmed_at: new Date().toISOString(),
              identity_confirmed_by: userId,
            })
            .eq("id", input.voterId)
            .select("id, nid_no, name_en");
          if (error) throw error;
          const row = data[0];
          if (!row || !row.nid_no) throw apiError(403, "Not allowed or voter not found");
          return { voterId: row.id, nidNo: row.nid_no, nameEn: row.name_en };
        },
      }),
    ),
  },
});
