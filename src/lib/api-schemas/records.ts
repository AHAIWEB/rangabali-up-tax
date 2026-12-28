import { z } from "zod/v4";

export const Ward = z.number().int().min(1).max(9);
export const Money = z.number();
export const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const FiscalYear = z.string().regex(/^\d{4}-\d{4}$/);

export const UsageType = z.enum([
  "residential",
  "commercial",
  "agricultural",
  "industrial",
  "religious",
  "educational",
  "other",
]);
export const PaymentMethod = z.enum(["cash", "bank", "mobile_banking"]);

export const VoterSummary = z.object({
  id: z.uuid(),
  voterNo: z.string(),
  serialNo: z.number().nullable(),
  name: z.string(),
  fatherName: z.string().nullable(),
  motherName: z.string().nullable(),
  birthDate: DateOnly.nullable(),
  gender: z.string().nullable(),
  ward: Ward,
  areaCode: z.string(),
  village: z.string().nullable(),
  holdingId: z.uuid().nullable(),
  holdingNo: z.string().nullable(),
  nidNo: z.string().nullable().optional(),
  nameEn: z.string().nullable().optional(),
});

export const HoldingSummary = z.object({
  id: z.uuid(),
  holdingNo: z.string(),
  ward: Ward,
  taxpayerName: z.string(),
  guardianName: z.string(),
  village: z.string().nullable(),
  mobile: z.string().nullable(),
  totalDue: Money,
});

export const Holding = z.object({
  id: z.uuid(),
  holdingNo: z.string(),
  ward: Ward,
  voterId: z.uuid().nullable(),
  taxpayerName: z.string(),
  guardianName: z.string(),
  motherName: z.string().nullable(),
  identityNo: z.string().nullable(),
  mobile: z.string().nullable(),
  occupation: z.string().nullable(),
  village: z.string().nullable(),
  roadArea: z.string().nullable(),
  currentAddress: z.string().nullable(),
  houseType: z.string(),
  usageType: UsageType,
});

export const HOLDING_COLUMNS =
  "id, holding_no, ward, voter_id, taxpayer_name, guardian_name, mother_name, identity_no, mobile, occupation, village, road_area, current_address, house_type, usage_type";

export interface HoldingRow {
  id: string;
  holding_no: string;
  ward: number;
  voter_id: string | null;
  taxpayer_name: string;
  guardian_name: string;
  mother_name: string | null;
  identity_no: string | null;
  mobile: string | null;
  occupation: string | null;
  village: string | null;
  road_area: string | null;
  current_address: string | null;
  house_type: string;
  usage_type: string;
}

export function toHolding(row: HoldingRow): z.infer<typeof Holding> {
  return {
    id: row.id,
    holdingNo: row.holding_no,
    ward: row.ward,
    voterId: row.voter_id,
    taxpayerName: row.taxpayer_name,
    guardianName: row.guardian_name,
    motherName: row.mother_name,
    identityNo: row.identity_no,
    mobile: row.mobile,
    occupation: row.occupation,
    village: row.village,
    roadArea: row.road_area,
    currentAddress: row.current_address,
    houseType: row.house_type,
    usageType: UsageType.catch("other").parse(row.usage_type),
  };
}

export const Assessment = z.object({
  id: z.uuid(),
  fiscalYear: FiscalYear,
  assessedTax: Money,
  previousDue: Money,
  discount: Money,
  payable: Money,
  paid: Money,
  due: Money,
});

export const Payment = z.object({
  id: z.uuid(),
  assessmentId: z.uuid(),
  amount: Money,
  paidOn: DateOnly,
  method: PaymentMethod,
  receiptNo: z.string(),
});

export const Program = z.enum(["old_age", "widow", "disability", "family_card", "tcb"]);

export const Beneficiary = z.object({
  id: z.uuid(),
  program: Program,
  name: z.string(),
  guardianName: z.string().nullable(),
  nidNo: z.string().nullable(),
  mobile: z.string().nullable(),
  ward: Ward,
  village: z.string().nullable(),
  cardNo: z.string().nullable(),
  notes: z.string().nullable(),
  version: z.number(),
});

export const BENEFICIARY_COLUMNS = "id, program, name, guardian_name, nid_no, mobile, ward, village, card_no, notes, version";

export interface BeneficiaryRow {
  id: string;
  program: string;
  name: string;
  guardian_name: string | null;
  nid_no: string | null;
  mobile: string | null;
  ward: number;
  village: string | null;
  card_no: string | null;
  notes: string | null;
  version: number;
}

export function toBeneficiary(row: BeneficiaryRow): z.infer<typeof Beneficiary> {
  return {
    id: row.id,
    program: Program.parse(row.program),
    name: row.name,
    guardianName: row.guardian_name,
    nidNo: row.nid_no,
    mobile: row.mobile,
    ward: row.ward,
    village: row.village,
    cardNo: row.card_no,
    notes: row.notes,
    version: row.version,
  };
}

export const ImportStatus = z.enum(["draft", "pending", "approved", "rejected"]);
export const ImportSummary = z.object({
  id: z.uuid(),
  program: Program,
  fileName: z.string(),
  status: ImportStatus,
  totalRows: z.number(),
  validRows: z.number(),
  duplicateRows: z.number(),
  invalidRows: z.number(),
  insertedRows: z.number().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
