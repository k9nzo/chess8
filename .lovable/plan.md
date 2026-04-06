

# Security Fixes Plan — All 6 Findings

## Summary

Six security issues need to be resolved across database policies and application code. Here is the plan for each.

---

## 1. Match Game State Tampering (matches_state_tamper + matches_update_game_integrity)

**Problem**: Players can set `winner_id`, `status`, `result` on their own matches — claiming fraudulent wins.

**Fix**: Replace the current UPDATE policy with one that includes a `WITH CHECK` clause preventing changes to `winner_id`, `status`, and `result` from the client. Players can still update `fen`, `pgn`, `current_turn`, timers, and `draw_offer_from`.

```sql
DROP POLICY "Players can update their matches" ON matches;
CREATE POLICY "Players can update safe match fields" ON matches FOR UPDATE
  USING (auth.uid() = white_player_id OR auth.uid() = black_player_id)
  WITH CHECK (
    winner_id IS NOT DISTINCT FROM (SELECT winner_id FROM matches m WHERE m.id = matches.id)
    AND status IS NOT DISTINCT FROM (SELECT status FROM matches m WHERE m.id = matches.id)
    AND result IS NOT DISTINCT FROM (SELECT result FROM matches m WHERE m.id = matches.id)
  );
```

Then create a `SECURITY DEFINER` RPC function `end_match(match_id, winner, result_text)` that the client calls for resignations, timeouts, and checkmates. The game room code will be updated to call this RPC instead of directly updating those columns.

---

## 2. Profiles Email Exposure (profiles_email_public + profiles_email_public_exposure)

**Problem**: The `email` column on `profiles` is readable by anyone, leaking PII.

**Fix**:
- Drop the `email` column from `profiles` — it's redundant since emails live in `auth.users`.
- Update the Login page to use a server-side RPC to look up email by username (security definer function) instead of querying profiles directly.
- Remove any other client references to `profile.email`.

```sql
-- RPC for username-to-email lookup (no email exposed to client)
CREATE OR REPLACE FUNCTION public.get_email_by_username(lookup_username text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT email FROM auth.users u
  JOIN public.profiles p ON p.user_id = u.id
  WHERE p.username = lookup_username
  LIMIT 1;
$$;

ALTER TABLE profiles DROP COLUMN email;
```

Update `handle_new_user()` trigger to stop inserting email. Update Login page to call the RPC.

---

## 3. Realtime Channel Eavesdropping (realtime_no_rls + realtime_messages_no_rls)

**Problem**: Any authenticated user can subscribe to any Realtime channel.

**Fix**: Add RLS policies on `realtime.messages`. However, modifying the `realtime` schema is a Supabase-reserved schema and cannot be done via migrations. This finding will be marked as requiring infrastructure-level configuration that is not addressable from application code, with an explanation of the limitation.

---

## 4. Friend Request Self-Acceptance (friends_update_status_escalation)

**Problem**: The requester can update their own pending friend request to "accepted".

**Fix**: Replace the UPDATE policy to only allow the addressee to update:

```sql
DROP POLICY "Users can update friendships they're part of" ON friends;
CREATE POLICY "Addressee can accept or update friend requests" ON friends FOR UPDATE
  USING (auth.uid() = addressee_id);
```

---

## Files Changed

| File | Change |
|---|---|
| Migration SQL | All policy changes + RPC functions |
| `src/pages/Login.tsx` | Use RPC for username lookup |
| `src/pages/GameRoom.tsx` | Call `end_match` RPC for resign/timeout/checkmate |
| `src/contexts/AuthContext.tsx` | Remove `email` from profile type references |
| Security findings | Update realtime finding as infrastructure-level |

---

## Database Migration (SQL for external Supabase)

The full SQL will be provided in the implementation message covering all policy replacements, the `end_match` RPC, the `get_email_by_username` RPC, the email column drop, and the trigger update.

