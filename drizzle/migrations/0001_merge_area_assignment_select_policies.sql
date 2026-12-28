DROP POLICY "Only approved admins can manage area assignments" ON public.user_area_assignments;

CREATE POLICY "Approved admins can create area assignments"
ON public.user_area_assignments FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

CREATE POLICY "Approved admins can update area assignments"
ON public.user_area_assignments FOR UPDATE TO authenticated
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

CREATE POLICY "Approved admins can delete area assignments"
ON public.user_area_assignments FOR DELETE TO authenticated
USING (
  (SELECT public.is_approved_staff((SELECT auth.uid())))
  AND (
    (SELECT public.has_app_role((SELECT auth.uid()), 'super_admin'))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'admin'))
  )
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_area_assignments TO authenticated;
