REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

COMMENT ON FUNCTION public.has_role(uuid, public.app_role) IS 'SECURITY DEFINER helper used inside RLS policies to check user roles. Executable by authenticated users because RLS policies evaluate it during authenticated queries.';