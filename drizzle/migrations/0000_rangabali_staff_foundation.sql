CREATE TYPE public.app_role AS ENUM ('super_admin', 'admin', 'data_entry_operator', 'accountant', 'viewer_inspector');
CREATE TYPE public.account_approval_status AS ENUM ('pending', 'approved', 'rejected', 'deactivated');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  approval_status public.account_approval_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

CREATE TABLE public.user_area_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  district text NOT NULL DEFAULT 'Patuakhali',
  upazila text NOT NULL DEFAULT 'Rangabali',
  union_name text NOT NULL DEFAULT 'Rangabali',
  ward smallint,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_area_assignments_ward_valid CHECK (ward IS NULL OR ward BETWEEN 1 AND 9),
  UNIQUE (user_id, district, upazila, union_name, ward)
);
CREATE INDEX user_area_assignments_user_id_idx ON public.user_area_assignments (user_id);

CREATE OR REPLACE FUNCTION public.has_app_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_app_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_app_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_approved_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND approval_status = 'approved'
  );
$$;
REVOKE EXECUTE ON FUNCTION public.is_approved_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved_staff(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_pending_staff_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_pending_staff_profile();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_area_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read own profile or approved admins read profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  id = (SELECT auth.uid())
  OR (
    (SELECT public.is_approved_staff((SELECT auth.uid())))
    AND (
      (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
    )
  )
);

CREATE POLICY "Approved admins can create profiles"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Approved admins can update profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
)
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Users can read own roles; approved admins can read all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    (SELECT public.is_approved_staff((SELECT auth.uid())))
    AND (
      (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
    )
  )
);

CREATE POLICY "Only approved admins can assign roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Only approved admins can update roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
)
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Only approved admins can delete roles"
ON public.user_roles FOR DELETE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Users can read own area assignment or approved admins read all areas"
ON public.user_area_assignments FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    (SELECT public.is_approved_staff((SELECT auth.uid())))
    AND (
      (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
    )
  )
);

CREATE POLICY "Only approved admins can manage area assignments"
ON public.user_area_assignments FOR ALL TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
)
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);
