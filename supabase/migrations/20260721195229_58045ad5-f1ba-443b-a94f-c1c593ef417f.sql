CREATE SCHEMA IF NOT EXISTS internal;

CREATE OR REPLACE FUNCTION internal.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = internal, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

REVOKE ALL ON FUNCTION internal.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION internal.has_role(uuid, public.app_role) TO authenticated;

COMMENT ON FUNCTION internal.has_role(uuid, public.app_role) IS 'SECURITY DEFINER helper used inside RLS policies to check user roles. Lives in internal schema so it is not directly exposed via PostgREST API.';

-- Update policies to use internal.has_role
DROP POLICY IF EXISTS "Admins and moderators can manage categories" ON public.categories;
CREATE POLICY "Admins and moderators can manage categories" ON public.categories FOR ALL TO authenticated USING (internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));

DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;
CREATE POLICY "Admins can manage user roles" ON public.user_roles FOR ALL TO authenticated USING (internal.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (internal.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Authenticated users can read published and own articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can insert articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can update articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can delete articles" ON public.articles;

CREATE POLICY "Authenticated users can read published and own articles" ON public.articles FOR SELECT TO authenticated USING (status = 'published' OR auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can insert articles" ON public.articles FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can update articles" ON public.articles FOR UPDATE TO authenticated USING (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can delete articles" ON public.articles FOR DELETE TO authenticated USING (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));

DROP POLICY IF EXISTS "Authenticated users can read published and own encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can insert encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can update encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can delete encyclopedia entries" ON public.encyclopedia_entries;

CREATE POLICY "Authenticated users can read published and own encyclopedia entries" ON public.encyclopedia_entries FOR SELECT TO authenticated USING (status = 'published' OR auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can insert encyclopedia entries" ON public.encyclopedia_entries FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can update encyclopedia entries" ON public.encyclopedia_entries FOR UPDATE TO authenticated USING (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can delete encyclopedia entries" ON public.encyclopedia_entries FOR DELETE TO authenticated USING (auth.uid() = author_id OR internal.has_role(auth.uid(), 'admin'::public.app_role) OR internal.has_role(auth.uid(), 'moderator'::public.app_role));

DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);