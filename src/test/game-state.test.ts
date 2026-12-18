import { Chess } from "chess.js";
import { canAcceptRematch, restoreGame, tryMove } from "@/lib/game-state";

describe("gameplay rules", () => {
  it("snaps an illegal move back without throwing or changing the board", () => {
    const game = new Chess();
    expect(tryMove(game, "e2", "e5")).toBeNull();
    expect(game.fen()).toBe(new Chess().fen());
  });
  it("preserves notation and removes a captured piece", () => {
    let game = new Chess();
    for (const [from, to] of [["e2", "e4"], ["d7", "d5"], ["e4", "d5"]]) game = tryMove(game, from, to)!;
    expect(game.history()).toEqual(["e4", "d5", "exd5"]);
    expect(game.get("e4")).toBeUndefined();
    expect(game.get("d5")).toMatchObject({ color: "w", type: "p" });
    expect(game.board().flat().filter(Boolean)).toHaveLength(31);
    expect(restoreGame(game.pgn(), game.fen()).fen()).toBe(game.fen());
  });
  it("recovers saved FEN if PGN is invalid", () => {
    const game = new Chess(); game.move("e4");
    expect(restoreGame("broken notation", game.fen()).fen()).toBe(game.fen());
  });
  it("allows only the opponent to accept a completed normal-game rematch", () => {
    const match = { status: "completed", white_player_id: "a", black_player_id: "b", rematch_requested_by: "a" };
    expect(canAcceptRematch(match, "b")).toBe(true);
    expect(canAcceptRematch(match, "a")).toBe(false);
    expect(canAcceptRematch(match, "spectator")).toBe(false);
    expect(canAcceptRematch(match, "b", "tournament")).toBe(false);
    expect(canAcceptRematch({ ...match, status: "active" }, "b")).toBe(false);
    expect(canAcceptRematch({ ...match, next_match_id: "new" }, "b")).toBe(false);
    expect(canAcceptRematch({ ...match, rematch_requested_by: null }, "b")).toBe(false);
  });
});
