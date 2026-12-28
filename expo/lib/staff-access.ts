import { useEffect, useState } from "react";

import { getMyStaffAccess, type GetMyStaffAccessOutput } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";

type Role = GetMyStaffAccessOutput["roles"][number];

export interface StaffPermissions {
  loading: boolean;
  signedIn: boolean;
  approved: boolean;
  /** Super Admin, Admin and Data Entry Operator add holdings and assessments. */
  canEnterRecords: boolean;
  /** Super Admin, Admin and Accountant record payments. */
  canCollect: boolean;
  /** Super Admin and Admin delete records and approve uploads. */
  canAdmin: boolean;
}

const has = (roles: readonly Role[], allowed: readonly Role[]) => roles.some((role) => allowed.includes(role));

/** The signed-in staff member's permissions; the backend enforces the same rules. */
export function useStaffPermissions(): StaffPermissions {
  const auth = useSession();
  const userId = auth.session?.user.id;
  const [access, setAccess] = useState<GetMyStaffAccessOutput | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setAccess(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    getMyStaffAccess()
      .then((result) => {
        if (active) setAccess(result);
      })
      .catch(() => {
        if (active) setAccess(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const roles = access?.roles ?? [];
  const approved = access?.profile?.approvalStatus === "approved" && roles.length > 0;
  return {
    loading: auth.loading || loading,
    signedIn: Boolean(userId),
    approved,
    canEnterRecords: approved && has(roles, ["super_admin", "admin", "data_entry_operator"]),
    canCollect: approved && has(roles, ["super_admin", "admin", "accountant"]),
    canAdmin: approved && has(roles, ["super_admin", "admin"]),
  };
}
