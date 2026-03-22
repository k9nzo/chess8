import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { Crown, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import PlayerInfo from "@/components/chess/PlayerInfo";
import MoveHistory from "@/components/chess/MoveHistory";
import { useToast } from "@/hooks/use-toast";

type Match = Tables<"matches">;
type Profile = Tables<"profiles">;

export default function GameRoom() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [match, setMatch] = useState<Match | null>(null);
  const [game, setGame] = useState(new Chess());
  const [whiteProfile, setWhiteProfile] = useState<Profile | null>(null);
  const [blackProfile, setBlackProfile] = useState<Profile | null>(null);
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const playerColor = match
    ? match.white_player_id === user?.id
      ? "white"
      : "black"
    : "white";

  // Fetch match and profiles
  useEffect(() => {
    if (!id) return;
    const fetchMatch = async () => {
      const { data: m } = await supabase.from("matches").select("*").eq("id", id).single();
      if (!m) return navigate("/dashboard");
      setMatch(m);
      if (m.fen) {
        const g = new Chess();
        g.load(m.fen);
        setGame(g);
      }
      setWhiteTime(m.white_time_remaining ?? 600);
      setBlackTime(m.black_time_remaining ?? 600);

      const { data: wp } = await supabase.from("profiles").select("*").eq("user_id", m.white_player_id).single();
      const { data: bp } = await supabase.from("profiles").select("*").eq("user_id", m.black_player_id).single();
      setWhiteProfile(wp);
      setBlackProfile(bp);
    };
    fetchMatch();
  }, [id]);

  // Realtime subscription
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`match-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${id}` },
        (payload) => {
          const updated = payload.new as Match;
          setMatch(updated);
          if (updated.fen) {
            const g = new Chess();
            g.load(updated.fen);
            setGame(g);
          }
          setWhiteTime(updated.white_time_remaining ?? 600);
          setBlackTime(updated.black_time_remaining ?? 600);

          if (updated.status === "completed") {
            const result = updated.result === "draw" ? "Game drawn!" : 
              updated.winner_id === user?.id ? "You won!" : "You lost!";
            toast({ title: "Game Over", description: result });
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, user]);

  // Timer
  useEffect(() => {
    if (!match || match.status !== "active") return;
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (game.turn() === "w") {
        setWhiteTime(prev => {
          if (prev <= 0) {
            handleTimeout("black");
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime(prev => {
          if (prev <= 0) {
            handleTimeout("white");
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [match?.status, game.turn()]);

  const handleTimeout = async (winner: "white" | "black") => {
    if (!match || !user) return;
    if (timerRef.current) clearInterval(timerRef.current);
    const winnerId = winner === "white" ? match.white_player_id : match.black_player_id;
    await supabase.from("matches").update({
      status: "completed",
      result: winner,
      winner_id: winnerId,
    }).eq("id", match.id);
  };

  const onDrop = useCallback(
    ({ sourceSquare, targetSquare }: { piece: any; sourceSquare: string; targetSquare: string | null }) => {
      if (!match || match.status !== "active" || !user || !targetSquare) return false;

      const isWhiteTurn = game.turn() === "w";
      if ((isWhiteTurn && playerColor !== "white") || (!isWhiteTurn && playerColor !== "black")) {
        return false;
      }

      const gameCopy = new Chess(game.fen());
      const move = gameCopy.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });

      if (!move) return false;

      setGame(gameCopy);

      let status = "active";
      let result: string | null = null;
      let winnerId: string | null = null;

      if (gameCopy.isCheckmate()) {
        status = "completed";
        result = playerColor;
        winnerId = user.id;
      } else if (gameCopy.isDraw() || gameCopy.isStalemate() || gameCopy.isThreefoldRepetition() || gameCopy.isInsufficientMaterial()) {
        status = "completed";
        result = "draw";
      }

      supabase.from("matches").update({
        fen: gameCopy.fen(),
        pgn: gameCopy.pgn(),
        current_turn: gameCopy.turn(),
        status,
        result,
        winner_id: winnerId,
        white_time_remaining: whiteTime,
        black_time_remaining: blackTime,
      }).eq("id", match.id);

      return true;
    },
    [game, match, user, playerColor, whiteTime, blackTime]
  );

  const moveHistory = game.history();

  if (!match || !whiteProfile || !blackProfile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading game…</div>
      </div>
    );
  }

  const topPlayer = playerColor === "white" ? blackProfile : whiteProfile;
  const bottomPlayer = playerColor === "white" ? whiteProfile : blackProfile;
  const topTime = playerColor === "white" ? blackTime : whiteTime;
  const bottomTime = playerColor === "white" ? whiteTime : blackTime;
  const topColor = playerColor === "white" ? "black" : "white";
  const bottomColor = playerColor;
  const isTopActive = (topColor === "white" && game.turn() === "w") || (topColor === "black" && game.turn() === "b");
  const isBottomActive = !isTopActive;

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border px-6 py-3 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-primary" />
          <span className="font-bold">ChessArena</span>
        </div>
        {match.status === "completed" && (
          <span className="ml-auto text-sm font-semibold text-primary">Game Over</span>
        )}
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Board Column */}
          <div className="flex-1 max-w-[560px] mx-auto lg:mx-0">
            <div className="space-y-3 animate-reveal-up">
              <PlayerInfo
                username={topPlayer.username}
                elo={topPlayer.elo_rating}
                timeRemaining={topTime}
                isActive={isTopActive && match.status === "active"}
                color={topColor as "white" | "black"}
              />

              <div className="rounded-lg overflow-hidden shadow-xl shadow-black/30">
                <Chessboard
                  options={{
                    position: game.fen(),
                    onPieceDrop: onDrop,
                    boardOrientation: playerColor as "white" | "black",
                    boardStyle: { borderRadius: "0.5rem", width: "100%", maxWidth: "560px" },
                    darkSquareStyle: { backgroundColor: "hsl(145, 25%, 32%)" },
                    lightSquareStyle: { backgroundColor: "hsl(35, 30%, 72%)" },
                    animationDurationInMs: 200,
                  }}
                />
              </div>

              <PlayerInfo
                username={bottomPlayer.username}
                elo={bottomPlayer.elo_rating}
                timeRemaining={bottomTime}
                isActive={isBottomActive && match.status === "active"}
                color={bottomColor as "white" | "black"}
              />
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-64 animate-reveal-up" style={{ animationDelay: "150ms" }}>
            <div className="h-[480px]">
              <MoveHistory moves={moveHistory} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
