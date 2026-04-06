
-- 1. Fix matches UPDATE policy to prevent state tampering
DROP POLICY "Players can update their matches" ON matches;
CREATE POLICY "Players can update safe match fields" ON matches FOR UPDATE
  USING (auth.uid() = white_player_id OR auth.uid() = black_player_id)
  WITH CHECK (
    winner_id IS NOT DISTINCT FROM (SELECT m.winner_id FROM matches m WHERE m.id = matches.id)
    AND status IS NOT DISTINCT FROM (SELECT m.status FROM matches m WHERE m.id = matches.id)
    AND result IS NOT DISTINCT FROM (SELECT m.result FROM matches m WHERE m.id = matches.id)
  );

-- 2. Create secure end_match RPC
CREATE OR REPLACE FUNCTION public.end_match(
  p_match_id uuid,
  p_winner_id uuid DEFAULT NULL,
  p_result text DEFAULT 'draw',
  p_white_time integer DEFAULT NULL,
  p_black_time integer DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match matches%ROWTYPE;
BEGIN
  SELECT * INTO v_match FROM matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  IF v_match.status = 'completed' THEN
    RAISE EXCEPTION 'Match already completed';
  END IF;
  IF auth.uid() != v_match.white_player_id AND auth.uid() != v_match.black_player_id THEN
    RAISE EXCEPTION 'Not a participant';
  END IF;
  IF p_winner_id IS NOT NULL AND p_winner_id != v_match.white_player_id AND p_winner_id != v_match.black_player_id THEN
    RAISE EXCEPTION 'Invalid winner';
  END IF;

  UPDATE matches SET
    status = 'completed',
    result = p_result,
    winner_id = p_winner_id,
    white_time_remaining = COALESCE(p_white_time, white_time_remaining),
    black_time_remaining = COALESCE(p_black_time, black_time_remaining),
    draw_offer_from = NULL,
    updated_at = now()
  WHERE id = p_match_id;
END;
$$;

-- 3. Create secure email lookup RPC
CREATE OR REPLACE FUNCTION public.get_email_by_username(lookup_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.email FROM auth.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE p.username = lookup_username
  LIMIT 1;
$$;

-- 4. Drop email column from profiles
ALTER TABLE profiles DROP COLUMN IF EXISTS email;

-- 5. Update handle_new_user trigger to not insert email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, username)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'username', 'player_' || LEFT(NEW.id::text, 8)));
  RETURN NEW;
END;
$$;

-- 6. Fix friends UPDATE policy - only addressee can accept
DROP POLICY "Users can update friendships they're part of" ON friends;
CREATE POLICY "Addressee can accept friend requests" ON friends FOR UPDATE
  USING (auth.uid() = addressee_id);
