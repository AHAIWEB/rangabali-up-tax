CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

ALTER FUNCTION public.has_app_role(uuid, public.app_role) SET SCHEMA private;
ALTER FUNCTION public.is_approved_staff(uuid) SET SCHEMA private;

GRANT EXECUTE ON FUNCTION private.has_app_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_approved_staff(uuid) TO authenticated, service_role;