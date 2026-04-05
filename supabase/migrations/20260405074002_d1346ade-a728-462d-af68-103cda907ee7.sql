
-- Add bracket support to tournaments
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS bracket_size integer DEFAULT NULL;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS max_players integer DEFAULT 8;

-- Add seeding and elimination to registrations
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS seed integer DEFAULT NULL;
ALTER TABLE public.tournament_registrations ADD COLUMN IF NOT EXISTS eliminated boolean DEFAULT false;

-- Add bracket positioning to tournament matches
ALTER TABLE public.tournament_matches ADD COLUMN IF NOT EXISTS bracket_position integer DEFAULT NULL;
