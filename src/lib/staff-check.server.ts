import type { SupabaseClient } from "@supabase/supabase-js";

import { apiError } from "@/lib/api-route";
import type { Database } from "@/integrations/supabase/types";
import type { StaffRole } from "@/lib/staff-access";

/** Stops the request unless the caller is approved staff holding one of the roles. */
export async function requireStaffRole(
  supabase: SupabaseClient<Database>,
  userId: string,
  allowed: readonly StaffRole[],
): Promise<void> {
  const [profile, roles] = await Promise.all([
    supabase.from("profiles").select("approval_status").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);
  if (profile.error || roles.error) throw apiError(500, "Staff access unavailable");
  const ok = profile.data?.approval_status === "approved" && roles.data.some(({ role }) => allowed.includes(role));
  if (!ok) throw apiError(403, "Not allowed");
}
