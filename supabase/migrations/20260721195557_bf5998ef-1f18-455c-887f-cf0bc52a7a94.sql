-- Drop policies using internal.has_role
DROP POLICY IF EXISTS "Admins and moderators can manage categories" ON public.categories;
DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Authenticated users can read published and own articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can insert articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can update articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can delete articles" ON public.articles;
DROP POLICY IF EXISTS "Authenticated users can read published and own encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can insert encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can update encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can delete encyclopedia entries" ON public.encyclopedia_entries;

-- Drop internal function and schema
DROP FUNCTION IF EXISTS internal.has_role(uuid, public.app_role);
DROP SCHEMA IF EXISTS internal;

-- Create public has_role as SECURITY INVOKER
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;

COMMENT ON FUNCTION public.has_role(uuid, public.app_role) IS 'SECURITY INVOKER helper used inside RLS policies and app code to check whether a user has a role. RLS on user_roles limits users to reading their own roles.';

-- Add policy for users to read their own roles
CREATE POLICY "Users can read their own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Recreate policies using public.has_role
CREATE POLICY "Admins and moderators can manage categories" ON public.categories FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));

CREATE POLICY "Admins can manage user roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Authenticated users can read published and own articles" ON public.articles FOR SELECT TO authenticated USING (status = 'published' OR auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can insert articles" ON public.articles FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can update articles" ON public.articles FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can delete articles" ON public.articles FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));

CREATE POLICY "Authenticated users can read published and own encyclopedia entries" ON public.encyclopedia_entries FOR SELECT TO authenticated USING (status = 'published' OR auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can insert encyclopedia entries" ON public.encyclopedia_entries FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can update encyclopedia entries" ON public.encyclopedia_entries FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role)) WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Authors and admins can delete encyclopedia entries" ON public.encyclopedia_entries FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));