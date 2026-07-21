CREATE POLICY "Public can read forecast images"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'forecast-images');

CREATE POLICY "Admins and moderators can upload forecast images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'forecast-images'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

CREATE POLICY "Admins and moderators can update forecast images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'forecast-images'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );

CREATE POLICY "Admins and moderators can delete forecast images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'forecast-images'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  );