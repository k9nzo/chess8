
-- Add unique constraint on username
ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_unique UNIQUE (username);

-- Add games_played column to profiles
ALTER TABLE public.profiles ADD COLUMN games_played integer NOT NULL DEFAULT 0;

-- Add rated flag to matches
ALTER TABLE public.matches ADD COLUMN rated boolean NOT NULL DEFAULT true;
