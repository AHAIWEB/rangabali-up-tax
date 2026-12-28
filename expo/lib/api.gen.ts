// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface ConfirmVoterIdentityInput {
  voterId: string;
  nidNo: string;
  nameEn?: string;
}
export interface ConfirmVoterIdentityOutput {
  voterId: string;
  nidNo: string;
  nameEn: string | null;
}
/** After staff check a scanned card against a voter, save the NID number and English name on that voter. */
export function confirmVoterIdentity(input: ConfirmVoterIdentityInput): Promise<ConfirmVoterIdentityOutput> {
  return api.patch<ConfirmVoterIdentityOutput>(`/api/public/identity-scan`, input);
}

export interface CreateBeneficiaryInput {
  name: string;
  guardianName?: string | null;
  nidNo?: string | null;
  mobile?: string | null;
  ward: number;
  village?: string | null;
  cardNo?: string | null;
  notes?: string | null;
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb";
}
export interface CreateBeneficiaryOutput {
  id: string;
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb" | "__unknown__";
  name: string;
  guardianName: string | null;
  nidNo: string | null;
  mobile: string | null;
  ward: number;
  village: string | null;
  cardNo: string | null;
  notes: string | null;
  version: number;
}
/** Add one beneficiary. The same NID cannot be on one programme's list twice. */
export function createBeneficiary(input: CreateBeneficiaryInput): Promise<CreateBeneficiaryOutput> {
  return api.post<CreateBeneficiaryOutput>(`/api/public/beneficiaries`, input).then((data) => _knownEnums(data, {"props":{"program":{"enum":["old_age","widow","disability","family_card","tcb"]}}}) as CreateBeneficiaryOutput);
}

export interface CreateHoldingInput {
  holdingNo: string;
  ward: number;
  voterId?: string;
  taxpayerName: string;
  guardianName: string;
  motherName?: string;
  identityNo?: string;
  mobile?: string;
  occupation?: string;
  village?: string;
  roadArea?: string;
  currentAddress?: string;
  houseType: string;
  usageType: "residential" | "commercial" | "agricultural" | "industrial" | "religious" | "educational" | "other";
}
export interface CreateHoldingOutput {
  id: string;
  holdingNo: string;
  ward: number;
  voterId: string | null;
  taxpayerName: string;
  guardianName: string;
  motherName: string | null;
  identityNo: string | null;
  mobile: string | null;
  occupation: string | null;
  village: string | null;
  roadArea: string | null;
  currentAddress: string | null;
  houseType: string;
  usageType:
    | "residential"
    | "commercial"
    | "agricultural"
    | "industrial"
    | "religious"
    | "educational"
    | "other"
    | "__unknown__";
}
/** Add a holding, optionally linked to a voter. The holding number is unique within its ward. */
export function createHolding(input: CreateHoldingInput): Promise<CreateHoldingOutput> {
  return api.post<CreateHoldingOutput>(`/api/public/holdings`, input).then((data) => _knownEnums(data, {"props":{"usageType":{"enum":["residential","commercial","agricultural","industrial","religious","educational","other"]}}}) as CreateHoldingOutput);
}

export interface CreateTaxAssessmentInput {
  holdingId: string;
  fiscalYear: string;
  assessedTax: number;
  previousDue?: number;
  discount?: number;
}
export interface CreateTaxAssessmentOutput {
  id: string;
  fiscalYear: string;
  assessedTax: number;
  previousDue: number;
  discount: number;
  payable: number;
  paid: number;
  due: number;
}
/** Set a holding's tax for one fiscal year. Each holding has one assessment per fiscal year. */
export function createTaxAssessment(input: CreateTaxAssessmentInput): Promise<CreateTaxAssessmentOutput> {
  return api.post<CreateTaxAssessmentOutput>(`/api/public/tax-assessments`, input);
}

export interface DeleteBeneficiaryInput {
  id: string;
}
export interface DeleteBeneficiaryOutput {
  id: string;
}
/** Remove a beneficiary. Only Super Admins and Admins may delete; the removed record stays in the change history. */
export function deleteBeneficiary(input: DeleteBeneficiaryInput): Promise<DeleteBeneficiaryOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteBeneficiaryOutput>(`/api/public/beneficiaries/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteMyStaffAccountInput {
  confirmation: "DELETE_MY_ACCOUNT";
}
export interface DeleteMyStaffAccountOutput {
  deleted: true | "__unknown__";
}
/** Permanently delete the signed-in staff account after an explicit in-app confirmation. */
export function deleteMyStaffAccount(input: DeleteMyStaffAccountInput): Promise<DeleteMyStaffAccountOutput> {
  return api.post<DeleteMyStaffAccountOutput>(`/api/public/staff-account`, input).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteMyStaffAccountOutput);
}

export interface GetBeneficiaryInput {
  id: string;
}
export interface GetBeneficiaryOutput {
  id: string;
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb" | "__unknown__";
  name: string;
  guardianName: string | null;
  nidNo: string | null;
  mobile: string | null;
  ward: number;
  village: string | null;
  cardNo: string | null;
  notes: string | null;
  version: number;
}
export function getBeneficiary(input: GetBeneficiaryInput): Promise<GetBeneficiaryOutput> {
  const { id, ...rest } = input;
  return api.get<GetBeneficiaryOutput>(`/api/public/beneficiaries/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"program":{"enum":["old_age","widow","disability","family_card","tcb"]}}}) as GetBeneficiaryOutput);
}

export interface GetDashboardSummaryOutput {
  voterCount: number;
  holdingCount: number;
  totalDue: number;
  collectedToday: number;
  collectedTotal: number;
}
/** Totals for the wards the signed-in staff member may see. */
export function getDashboardSummary(): Promise<GetDashboardSummaryOutput> {
  return api.get<GetDashboardSummaryOutput>(`/api/public/dashboard`);
}

export interface GetHoldingInput {
  id: string;
}
export interface GetHoldingOutput {
  holding: {
    id: string;
    holdingNo: string;
    ward: number;
    voterId: string | null;
    taxpayerName: string;
    guardianName: string;
    motherName: string | null;
    identityNo: string | null;
    mobile: string | null;
    occupation: string | null;
    village: string | null;
    roadArea: string | null;
    currentAddress: string | null;
    houseType: string;
    usageType:
      | "residential"
      | "commercial"
      | "agricultural"
      | "industrial"
      | "religious"
      | "educational"
      | "other"
      | "__unknown__";
  };
  assessments: {
    id: string;
    fiscalYear: string;
    assessedTax: number;
    previousDue: number;
    discount: number;
    payable: number;
    paid: number;
    due: number;
  }[];
  payments: {
    id: string;
    assessmentId: string;
    amount: number;
    paidOn: string;
    method: "cash" | "bank" | "mobile_banking" | "__unknown__";
    receiptNo: string;
  }[];
  totalDue: number;
}
/** Read one holding with its yearly tax assessments, balances and receipts. */
export function getHolding(input: GetHoldingInput): Promise<GetHoldingOutput> {
  const { id, ...rest } = input;
  return api.get<GetHoldingOutput>(`/api/public/holdings/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"holding":{"props":{"usageType":{"enum":["residential","commercial","agricultural","industrial","religious","educational","other"]}}},"payments":{"items":{"props":{"method":{"enum":["cash","bank","mobile_banking"]}}}}}}) as GetHoldingOutput);
}

export interface GetMyStaffAccessOutput {
  profile: {
    fullName: string | null;
    phone: string | null;
    approvalStatus: "pending" | "approved" | "rejected" | "deactivated" | "__unknown__";
  } | null;
  roles: ("super_admin" | "admin" | "data_entry_operator" | "accountant" | "viewer_inspector" | "__unknown__")[];
  areas: {
    district: string;
    upazila: string;
    unionName: string;
    ward: number | null;
  }[];
}
/** Read the signed-in staff member's own approval, role, and service-area status. */
export function getMyStaffAccess(): Promise<GetMyStaffAccessOutput> {
  return api.get<GetMyStaffAccessOutput>(`/api/public/staff`).then((data) => _knownEnums(data, {"props":{"profile":{"anyOf":{"object":{"props":{"approvalStatus":{"enum":["pending","approved","rejected","deactivated"]}}}}},"roles":{"items":{"enum":["super_admin","admin","data_entry_operator","accountant","viewer_inspector"]}}}}) as GetMyStaffAccessOutput);
}

export interface GetVoterInput {
  id: string;
}
export interface GetVoterOutput {
  id: string;
  voterNo: string;
  serialNo: number | null;
  name: string;
  fatherName: string | null;
  motherName: string | null;
  birthDate: string | null;
  gender: string | null;
  address: string | null;
  ward: number;
  areaCode: string;
  village: string | null;
  postOffice: string | null;
  postcode: string | null;
  nidNo?: string | null;
  nameEn?: string | null;
  holdings: {
    id: string;
    holdingNo: string;
  }[];
}
/** Read one voter with the holdings linked to them. */
export function getVoter(input: GetVoterInput): Promise<GetVoterOutput> {
  const { id, ...rest } = input;
  return api.get<GetVoterOutput>(`/api/public/voters/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListBeneficiariesInput {
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb";
  q?: string;
  ward?: number;
  offset?: number;
}
export interface ListBeneficiariesOutput {
  beneficiaries: {
    id: string;
    program: "old_age" | "widow" | "disability" | "family_card" | "tcb" | "__unknown__";
    name: string;
    guardianName: string | null;
    nidNo: string | null;
    mobile: string | null;
    ward: number;
    village: string | null;
    cardNo: string | null;
    notes: string | null;
    version: number;
  }[];
  nextOffset: number | null;
}
/** Search one programme's beneficiaries by name, guardian, NID, mobile or card number. */
export function listBeneficiaries(input: ListBeneficiariesInput): Promise<ListBeneficiariesOutput> {
  return api.get<ListBeneficiariesOutput>(`/api/public/beneficiaries` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"beneficiaries":{"items":{"props":{"program":{"enum":["old_age","widow","disability","family_card","tcb"]}}}}}}) as ListBeneficiariesOutput);
}

export interface ListImportsInput {
  status?: "draft" | "pending" | "approved" | "rejected";
}
export interface ListImportsOutput {
  imports: {
    id: string;
    program: "old_age" | "widow" | "disability" | "family_card" | "tcb" | "__unknown__";
    fileName: string;
    status: "draft" | "pending" | "approved" | "rejected" | "__unknown__";
    totalRows: number;
    validRows: number;
    duplicateRows: number;
    invalidRows: number;
    insertedRows: number | null;
    createdAt: string;
  }[];
}
/** Uploads the caller made, and for admins every upload, newest first. */
export function listImports(input: ListImportsInput = {}): Promise<ListImportsOutput> {
  return api.get<ListImportsOutput>(`/api/public/imports` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"imports":{"items":{"props":{"program":{"enum":["old_age","widow","disability","family_card","tcb"]},"status":{"enum":["draft","pending","approved","rejected"]}}}}}}) as ListImportsOutput);
}

export interface ListPendingStaffApprovalsOutput {
  applications: {
    id: string;
    email: string | null;
    fullName: string | null;
    phone: string | null;
    submittedAt: string;
  }[];
}
/** List pending staff applications for approved administrators. */
export function listPendingStaffApprovals(): Promise<ListPendingStaffApprovalsOutput> {
  return api.get<ListPendingStaffApprovalsOutput>(`/api/public/staff-approvals`);
}

export interface PreviewImportInput {
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb";
  fileName: string;
  fileBase64: string;
  defaultWard?: number;
}
export interface PreviewImportOutput {
  batchId: string;
  headers: string[];
  sampleRows: string[][];
  suggestedMapping: {
    name?: number;
    guardianName?: number;
    nidNo?: number;
    mobile?: number;
    ward?: number;
    village?: number;
    cardNo?: number;
    notes?: number;
  };
  totalRows: number;
}
/** Read an uploaded Excel, CSV or JSON sheet and return its columns with a suggested mapping. Nothing is added to the list yet. */
export function previewImport(input: PreviewImportInput): Promise<PreviewImportOutput> {
  return api.post<PreviewImportOutput>(`/api/public/imports`, input);
}

export interface RecordTaxPaymentInput {
  assessmentId: string;
  amount: number;
  paidOn?: string;
  method?: "cash" | "bank" | "mobile_banking";
}
export interface RecordTaxPaymentOutput {
  id: string;
  assessmentId: string;
  amount: number;
  paidOn: string;
  method: "cash" | "bank" | "mobile_banking" | "__unknown__";
  receiptNo: string;
}
/** Record a tax payment and issue its receipt number. A payment can never exceed the remaining due. */
export function recordTaxPayment(input: RecordTaxPaymentInput): Promise<RecordTaxPaymentOutput> {
  return api.post<RecordTaxPaymentOutput>(`/api/public/tax-payments`, input).then((data) => _knownEnums(data, {"props":{"method":{"enum":["cash","bank","mobile_banking"]}}}) as RecordTaxPaymentOutput);
}

export interface ReviewImportInput {
  id: string;
  decision: "approved" | "rejected";
}
export interface ReviewImportOutput {
  status: "approved" | "rejected" | "__unknown__";
  insertedRows: number;
}
/** A Super Admin or Admin approves an upload, which adds its checked rows to the list, or rejects it. */
export function reviewImport(input: ReviewImportInput): Promise<ReviewImportOutput> {
  const { id, ...rest } = input;
  return api.post<ReviewImportOutput>(`/api/public/imports/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["approved","rejected"]}}}) as ReviewImportOutput);
}

export interface ReviewStaffApplicationInput {
  staffId: string;
  decision: "approved" | "rejected";
}
export interface ReviewStaffApplicationOutput {
  staffId: string;
  approvalStatus: "approved" | "rejected" | "__unknown__";
}
/** Approve or reject a pending staff application; roles are assigned separately by a Super Admin. */
export function reviewStaffApplication(input: ReviewStaffApplicationInput): Promise<ReviewStaffApplicationOutput> {
  return api.patch<ReviewStaffApplicationOutput>(`/api/public/staff-approval`, input).then((data) => _knownEnums(data, {"props":{"approvalStatus":{"enum":["approved","rejected"]}}}) as ReviewStaffApplicationOutput);
}

export interface ScanIdentityCardInput {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}
export interface ScanIdentityCardOutput {
  extracted: {
    nameBn: string;
    nameEn: string;
    fatherName: string;
    motherName: string;
    birthDate: string;
    idNumber: string;
  };
  matches: {
    id: string;
    voterNo: string;
    name: string;
    fatherName: string | null;
    motherName: string | null;
    birthDate: string | null;
    ward: number;
    village: string | null;
    nidNo: string | null;
    nameMatches: boolean;
    fatherMatches: boolean;
    motherMatches: boolean;
    birthDateMatches: boolean;
    score: number;
  }[];
}
/** Read an NID, voter slip or birth registration photo and list the voters that best match its name, father and mother. Nothing is saved until staff confirm a match. */
export function scanIdentityCard(input: ScanIdentityCardInput): Promise<ScanIdentityCardOutput> {
  return api.post<ScanIdentityCardOutput>(`/api/public/identity-scan`, input);
}

export interface SearchHoldingsInput {
  q?: string;
  ward?: number;
  offset?: number;
}
export interface SearchHoldingsOutput {
  holdings: {
    id: string;
    holdingNo: string;
    ward: number;
    taxpayerName: string;
    guardianName: string;
    village: string | null;
    mobile: string | null;
    totalDue: number;
  }[];
  nextOffset: number | null;
}
/** Search holdings by holding number, taxpayer name, identity number or mobile. */
export function searchHoldings(input: SearchHoldingsInput = {}): Promise<SearchHoldingsOutput> {
  return api.get<SearchHoldingsOutput>(`/api/public/holdings` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SearchVotersInput {
  q?: string;
  ward?: number;
  offset?: number;
}
export interface SearchVotersOutput {
  voters: {
    id: string;
    voterNo: string;
    serialNo: number | null;
    name: string;
    fatherName: string | null;
    motherName: string | null;
    birthDate: string | null;
    gender: string | null;
    ward: number;
    areaCode: string;
    village: string | null;
    holdingId: string | null;
    holdingNo: string | null;
    nidNo?: string | null;
    nameEn?: string | null;
  }[];
  nextOffset: number | null;
}
/** Search voters by name, parent name, village or voter number, optionally within one ward. */
export function searchVoters(input: SearchVotersInput = {}): Promise<SearchVotersOutput> {
  return api.get<SearchVotersOutput>(`/api/public/voters` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SubmitImportInput {
  id: string;
  mapping: {
    name: number;
    guardianName?: number;
    nidNo?: number;
    mobile?: number;
    ward?: number;
    village?: number;
    cardNo?: number;
    notes?: number;
  };
}
export interface SubmitImportOutput {
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
}
/** Apply the column mapping, check every row and its duplicates, and send the upload for admin approval. */
export function submitImport(input: SubmitImportInput): Promise<SubmitImportOutput> {
  const { id, ...rest } = input;
  return api.patch<SubmitImportOutput>(`/api/public/imports/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateBeneficiaryInput {
  name: string;
  guardianName?: string | null;
  nidNo?: string | null;
  mobile?: string | null;
  ward: number;
  village?: string | null;
  cardNo?: string | null;
  notes?: string | null;
  id: string;
  expectedVersion: number;
}
export interface UpdateBeneficiaryOutput {
  id: string;
  program: "old_age" | "widow" | "disability" | "family_card" | "tcb" | "__unknown__";
  name: string;
  guardianName: string | null;
  nidNo: string | null;
  mobile: string | null;
  ward: number;
  village: string | null;
  cardNo: string | null;
  notes: string | null;
  version: number;
}
/** Edit a beneficiary. Refused with 409 when someone else changed the record since it was opened. */
export function updateBeneficiary(input: UpdateBeneficiaryInput): Promise<UpdateBeneficiaryOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateBeneficiaryOutput>(`/api/public/beneficiaries/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"program":{"enum":["old_age","widow","disability","family_card","tcb"]}}}) as UpdateBeneficiaryOutput);
}
