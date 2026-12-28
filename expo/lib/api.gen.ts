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
