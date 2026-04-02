CREATE POLICY "Users can update their own queue entry"
ON public.match_queue
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);