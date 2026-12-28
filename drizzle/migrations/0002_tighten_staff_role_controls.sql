DROP POLICY "Only approved admins can assign roles" ON public.user_roles;
DROP POLICY "Only approved admins can update roles" ON public.user_roles;
DROP POLICY "Only approved admins can delete roles" ON public.user_roles;

CREATE POLICY "Only approved super admins can assign roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
);

CREATE POLICY "Only approved super admins can update roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
)
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
);

CREATE POLICY "Only approved super admins can delete roles"
ON public.user_roles FOR DELETE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
);

ALTER TABLE public.user_area_assignments
  ADD CONSTRAINT user_area_assignments_district_local CHECK (district = 'Patuakhali'),
  ADD CONSTRAINT user_area_assignments_upazila_local CHECK (upazila = 'Rangabali'),
  ADD CONSTRAINT user_area_assignments_union_local CHECK (union_name = 'Rangabali');

CREATE OR REPLACE FUNCTION public.set_profile_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_profile_updated_at();