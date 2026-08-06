CREATE POLICY "No direct access to push subscriptions"
ON public.push_subscriptions
FOR ALL
TO public
USING (false)
WITH CHECK (false);