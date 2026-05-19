## Goal

Two refinements to the tournament flow:

1. When a player loses (or is removed) **the bracket MatchCard collapses to show only the surviving/advancing player** — no more "Removed / FORFEIT" with two slots, and no "X vs Y" lingering on completed cards. The bracket card is redesigned to look clean with a single centered winner. Losers stay visible in the bottom Participants grid (with strikethrough) per existing rule.
2. The host can pick a **tournament duration** (default 1 week, hard cap 1 month) when creating a tournament. The end date is stored, shown on the bracket page, and enforced in the UI.

---

## 1. Bracket — collapse losing/removed players

File: `src/pages/TournamentBracket.tsx` → `MatchCard`

Today a completed forfeit renders both `PlayerSlot`s with one labelled "Removed" plus a "FORFEIT" divider. A normal completed match already shows only the winner with an "ADVANCED" tag — that pattern is the target.

Changes:
- Merge the two completed branches into one: if `status === "completed"` and there is a `winner_id`, render **only the winner** using a larger, centered `PlayerSlot` styling (trophy icon, primary ring, "ADVANCED" or "FORFEIT WIN" subtitle depending on whether the loser slot is null).
- Drop the "Removed" placeholder slot entirely.
- Slight visual polish on the winner-only card: bigger font, centered name, primary glow, so the card doesn't look half-empty after a round resolves.
- Host "Override" button stays available below the winner card.

Participants grid at the bottom is **unchanged** — eliminated players remain listed with strikethrough (per the existing memory rule).

No DB or query changes needed for this part — the data already supports it.

---

## 2. Tournament duration (default 1 week, max 1 month)

### Database

New migration adds one nullable column to `tournaments`:

```sql
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS ends_at timestamptz;
```

No RLS changes needed (existing tournament policies cover it).

### Create form — `src/pages/Tournaments.tsx`

Add a duration selector in the "Host a Tournament" card with these presets:

- 1 day
- 3 days
- **1 week (default)**
- 2 weeks
- 1 month (maximum)

On submit, compute `ends_at = now() + selectedDuration` and include it in the insert. Reject anything > 30 days client-side (the preset list already enforces this; we also clamp defensively).

### Display — `src/pages/TournamentBracket.tsx` + `src/pages/Tournaments.tsx`

- On the bracket header, show "Ends {relative time} ({absolute date})" when `ends_at` is set.
- On the Tournaments list cards, show the same end date next to the "Created by" line.
- If `ends_at` is in the past, show a muted "Ended" badge. (No automatic match cancellation in this pass — just informational, to keep scope tight.)

### Types

`src/integrations/supabase/types.ts` is auto-regenerated after the migration; no manual edit.

---

## Files touched

- `supabase/migrations/<new>.sql` — add `ends_at` column
- `src/pages/Tournaments.tsx` — duration picker + display
- `src/pages/TournamentBracket.tsx` — collapsed winner-only MatchCard + end-date display

## Out of scope

- Auto-forfeiting unfinished matches when a tournament expires (can be a follow-up)
- Editing duration after creation
- Removing losers from the bottom Participants list (explicitly kept per prior decision)
