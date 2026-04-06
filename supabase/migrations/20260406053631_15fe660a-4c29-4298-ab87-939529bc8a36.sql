ALTER TABLE public.tournament_matches
  ADD COLUMN player1_ready boolean NOT NULL DEFAULT false,
  ADD COLUMN player2_ready boolean NOT NULL DEFAULT false;