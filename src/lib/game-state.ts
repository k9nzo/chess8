import { Chess } from "chess.js";

/** Preserve PGN history, but recover safely from malformed stored notation. */
export function restoreGame(pgn?: string | null, fen?: string | null): Chess {
  if (pgn) {
    try { const game = new Chess(); game.loadPgn(pgn); return game; } catch { /* fall back to FEN */ }
  }
  try { return new Chess(fen || undefined); } catch { return new Chess(); }
}

/** chess.js throws on illegal moves; the board requires false for snap-back. */
export function tryMove(game: Chess, from: string, to: string): Chess | null {
  const copy = restoreGame(game.pgn(), game.fen());
  try {
    copy.move({ from, to, promotion: "q" });
    return copy;
  } catch { return null; }
}

export function canAcceptRematch(match: {
  status: string; white_player_id: string; black_player_id: string;
  rematch_requested_by?: string | null; next_match_id?: string | null;
}, userId?: string, tournamentId?: string | null): boolean {
  return !!userId && !tournamentId && match.status === "completed" && !match.next_match_id &&
    [match.white_player_id, match.black_player_id].includes(userId) &&
    !!match.rematch_requested_by && match.rematch_requested_by !== userId &&
    [match.white_player_id, match.black_player_id].includes(match.rematch_requested_by);
}
