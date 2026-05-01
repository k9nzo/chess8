-- Allow tournament hosts to remove (kick) registered players
CREATE POLICY "Hosts can remove players from their tournament"
ON public.tournament_registrations
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.tournaments t
    WHERE t.id = tournament_registrations.tournament_id
      AND t.host_id = auth.uid()
  )
);