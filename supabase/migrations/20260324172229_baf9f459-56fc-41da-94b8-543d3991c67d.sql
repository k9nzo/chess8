
-- Friends table
CREATE TABLE public.friends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL,
  addressee_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(requester_id, addressee_id)
);

ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see their own friendships" ON public.friends
  FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users can send friend requests" ON public.friends
  FOR INSERT WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users can update friendships they're part of" ON public.friends
  FOR UPDATE USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users can delete their friendships" ON public.friends
  FOR DELETE USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- Game challenges table
CREATE TABLE public.game_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger_id uuid NOT NULL,
  challenged_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  match_id uuid REFERENCES public.matches(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see their challenges" ON public.game_challenges
  FOR SELECT USING (auth.uid() = challenger_id OR auth.uid() = challenged_id);

CREATE POLICY "Users can create challenges" ON public.game_challenges
  FOR INSERT WITH CHECK (auth.uid() = challenger_id);

CREATE POLICY "Users can update their challenges" ON public.game_challenges
  FOR UPDATE USING (auth.uid() = challenger_id OR auth.uid() = challenged_id);

-- Add join_code and host_id to tournaments
ALTER TABLE public.tournaments ADD COLUMN join_code text UNIQUE;
ALTER TABLE public.tournaments ADD COLUMN host_id uuid;
ALTER TABLE public.tournaments ADD COLUMN status text NOT NULL DEFAULT 'lobby';

-- Allow authenticated users to create tournaments now
CREATE POLICY "Users can create tournaments" ON public.tournaments
  FOR INSERT WITH CHECK (auth.uid() = host_id);

CREATE POLICY "Host can update tournament" ON public.tournaments
  FOR UPDATE USING (auth.uid() = host_id);

-- Tournament matches tracking table
CREATE TABLE public.tournament_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  match_id uuid REFERENCES public.matches(id),
  round integer NOT NULL DEFAULT 1,
  player1_id uuid NOT NULL,
  player2_id uuid NOT NULL,
  winner_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tournament_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tournament matches viewable by all" ON public.tournament_matches
  FOR SELECT USING (true);

CREATE POLICY "Host can create tournament matches" ON public.tournament_matches
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND host_id = auth.uid())
  );

CREATE POLICY "Players and host can update tournament matches" ON public.tournament_matches
  FOR UPDATE USING (
    auth.uid() = player1_id OR auth.uid() = player2_id OR
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND host_id = auth.uid())
  );

-- Enable realtime for challenges and friends
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_challenges;
ALTER PUBLICATION supabase_realtime ADD TABLE public.friends;
