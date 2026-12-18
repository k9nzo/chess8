import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Chess, Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { Crown, ArrowLeft, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import PlayerInfo from "@/components/chess/PlayerInfo";
import MoveHistory from "@/components/chess/MoveHistory";
import GameOverModal from "@/components/chess/GameOverModal";
import CapturedPieces from "@/components/chess/CapturedPieces";
import GameActions from "@/components/chess/GameActions";
import DrawOfferBanner from "@/components/chess/DrawOfferBanner";
import { useToast } from "@/hooks/use-toast";
import { restoreGame, tryMove, canAcceptRematch } from "@/lib/game-state";

type Match = Tables<"matches"> & { draw_offer_from?: string | null; rematch_requested_by?: string | null; rematch_match_id?: string | null; next_match_id?: string | null };
type Profile = Tables<"profiles">;

const ELO_CHANGE = 50;

export default function GameRoom() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const boardRef = useRef<HTMLDivElement>(null);

  const [match, setMatch] = useState<Match | null>(null);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [game, setGame] = useState(new Chess());
  const [whiteProfile, setWhiteProfile] = useState<Profile | null>(null);
  const [blackProfile, setBlackProfile] = useState<Profile | null>(null);
  const [whiteTime, setWhiteTime] = useState(600);
  const [blackTime, setBlackTime] = useState(600);
  const [showGameOver, setShowGameOver] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalMoveSquares, setLegalMoveSquares] = useState<Square[]>([]);
  const [highlightSquares, setHighlightSquares] = useState<Record<string, React.CSSProperties>>({});
  const [preMove, setPreMove] = useState<{ from: Square; to: Square } | null>(null);
  const [boardWidth, setBoardWidth] = useState(560);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastMoveTimestampRef = useRef<string | null>(null);
  const eloUpdatedRef = useRef(false);
  const timeoutFiredRef = useRef(false);
  const savingMoveRef = useRef(false);
  const acceptingRematchRef = useRef(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const clockRef = useRef({ whiteTime, blackTime });
  clockRef.current = { whiteTime, blackTime };

  // Determine if user is a spectator (not a player in this match)
  const isSpectator = match ? (user?.id !== match.white_player_id && user?.id !== match.black_player_id) : false;

  const playerColor = match
    ? match.white_player_id === user?.id ? "white"
    : match.black_player_id === user?.id ? "black"
    : "white" // spectators see from white's perspective
    : "white";

  const myTurnChar = playerColor === "white" ? "w" : "b";
  const isMyTurn = !isSpectator && match?.status === "active" && game.turn() === myTurnChar;

  // Size to the actual board column, not the entire window.
  useEffect(() => {
    const element = boardRef.current;
    if (!element) return;
    const resize = () => setBoardWidth(Math.min(560, Math.floor(element.clientWidth)));
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [match?.id, whiteProfile?.user_id, blackProfile?.user_id]);

  // (Removed auto-scroll on every move — was hijacking mobile viewport.)

  // Check visualization
  const getCheckSquare = (): Record<string, React.CSSProperties> => {
    if (!game.isCheck()) return {};
    const board = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (sq && sq.type === "k" && sq.color === game.turn()) {
          const file = String.fromCharCode(97 + c);
          const rank = String(8 - r);
          return {
            [`${file}${rank}`]: {
              background: "radial-gradient(circle, rgba(255,0,0,0.6) 0%, rgba(255,0,0,0.2) 60%, transparent 70%)",
              borderRadius: "50%",
            },
          };
        }
      }
    }
    return {};
  };

  // Initial fetch
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setTournamentId(null);
    setWhiteProfile(null);
    setBlackProfile(null);
    setRematchBusy(false);
    acceptingRematchRef.current = false;
    savingMoveRef.current = false;
    setHighlightSquares({});
    // Reset per-match state when id changes (e.g., rematch navigation)
    setShowGameOver(false);
    setMatch(null);
    setGame(new Chess());
    setSelectedSquare(null);
    setLegalMoveSquares([]);
    setPreMove(null);
    eloUpdatedRef.current = false;
    timeoutFiredRef.current = false;
    lastMoveTimestampRef.current = null;

    const fetchMatch = async () => {
      const { data: m } = await supabase.from("matches").select("*").eq("id", id).single();
      if (cancelled) return;
      if (!m) return navigate("/dashboard");
      setMatch(m as Match);
      lastMoveTimestampRef.current = m.updated_at;
      setGame(restoreGame(m.pgn, m.fen));
      setWhiteTime(m.white_time_remaining ?? 600);
      setBlackTime(m.black_time_remaining ?? 600);
      if (m.status === "completed") setShowGameOver(true);

      const [{ data: wp }, { data: bp }, { data: tm }] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", m.white_player_id).single(),
        supabase.from("profiles").select("*").eq("user_id", m.black_player_id).single(),
        supabase.from("tournament_matches").select("tournament_id").eq("match_id", id).maybeSingle(),
      ]);
      if (cancelled) return;
      setWhiteProfile(wp);
      setBlackProfile(bp);
      setTournamentId(tm?.tournament_id ?? null);
    };
    fetchMatch();
    return () => { cancelled = true; };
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
          if (updated.next_match_id && (updated.white_player_id === user?.id || updated.black_player_id === user?.id)) {
            navigate(`/game/${updated.next_match_id}`);
            return;
          }
          setMatch(updated);
          if (updated.status === "completed") setShowGameOver(true);
          if (lastMoveTimestampRef.current && updated.updated_at <= lastMoveTimestampRef.current) return;
          lastMoveTimestampRef.current = updated.updated_at;
          setMatch(updated);
          if (!savingMoveRef.current) setGame(restoreGame(updated.pgn, updated.fen));
          setWhiteTime(updated.white_time_remaining ?? 600);
          setBlackTime(updated.black_time_remaining ?? 600);
          if (updated.status === "completed") {
            setShowGameOver(true);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, user]);

  // Execute pre-move when it becomes our turn
  useEffect(() => {
    if (!preMove || !isMyTurn || !match || match.status !== "active") return;
    const { from, to } = preMove;
    setPreMove(null);
    const timer = setTimeout(() => executeMove(from, to), 50);
    return () => clearTimeout(timer);
  }, [isMyTurn, preMove]);

  // Elo update on game completion
  useEffect(() => {
    if (!match || match.status !== "completed" || !whiteProfile || !blackProfile || eloUpdatedRef.current) return;
    if (!match.rated) return;
    if (isSpectator) return;
    const shouldProcess = match.winner_id
      ? match.winner_id === user?.id
      : match.white_player_id === user?.id;
    if (!shouldProcess) return;

    eloUpdatedRef.current = true;
    const isDraw = match.result === "draw";

    const updateElo = async () => {
      if (isDraw) {
        await Promise.all([
          supabase.from("profiles").update({ games_played: whiteProfile.games_played + 1 }).eq("user_id", match.white_player_id),
          supabase.from("profiles").update({ games_played: blackProfile.games_played + 1 }).eq("user_id", match.black_player_id),
        ]);
        return;
      }
      const winnerId = match.winner_id!;
      const loserId = winnerId === match.white_player_id ? match.black_player_id : match.white_player_id;
      const winnerProfile = winnerId === whiteProfile.user_id ? whiteProfile : blackProfile;
      const loserProfile = loserId === whiteProfile.user_id ? whiteProfile : blackProfile;

      await Promise.all([
        supabase.from("profiles").update({
          elo_rating: winnerProfile.elo_rating + ELO_CHANGE,
          games_played: winnerProfile.games_played + 1,
        }).eq("user_id", winnerId),
        supabase.from("profiles").update({
          elo_rating: Math.max(0, loserProfile.elo_rating - ELO_CHANGE),
          games_played: loserProfile.games_played + 1,
        }).eq("user_id", loserId),
      ]);

      const [{ data: wp }, { data: bp }] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", match.white_player_id).single(),
        supabase.from("profiles").select("*").eq("user_id", match.black_player_id).single(),
      ]);
      if (wp) setWhiteProfile(wp);
      if (bp) setBlackProfile(bp);
    };
    updateElo();
  }, [match?.status, match?.result, whiteProfile, blackProfile]);

  // Timer
  useEffect(() => {
    if (!match || match.status !== "active") return;
    if (timerRef.current) clearInterval(timerRef.current);
    timeoutFiredRef.current = false;
    timerRef.current = setInterval(() => {
      if (timeoutFiredRef.current) return;
      // Hard 1-hour cap on total match duration — player whose turn it is loses by forfeit
      if (match?.created_at) {
        const elapsedMs = Date.now() - new Date(match.created_at).getTime();
        if (elapsedMs >= 60 * 60 * 1000) {
          if (!isSpectator) {
            timeoutFiredRef.current = true;
            handleTimeout(game.turn() === "w" ? "black" : "white");
          }
          return;
        }
      }
      if (game.turn() === "w") {
        setWhiteTime(prev => {
          if (prev <= 1) {
            if (!timeoutFiredRef.current && !isSpectator) { timeoutFiredRef.current = true; handleTimeout("black"); }
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime(prev => {
          if (prev <= 1) {
            if (!timeoutFiredRef.current && !isSpectator) { timeoutFiredRef.current = true; handleTimeout("white"); }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [match?.status, game.turn(), isSpectator]);

  // Persist timer periodically (only for participants)
  useEffect(() => {
    if (!match || match.status !== "active" || !isMyTurn || isSpectator) return;
    const interval = setInterval(() => {
      supabase.from("matches").update({
        white_time_remaining: clockRef.current.whiteTime, black_time_remaining: clockRef.current.blackTime,
      }).eq("id", match.id).then();
    }, 10000);
    return () => clearInterval(interval);
  }, [match?.id, match?.status, isMyTurn, isSpectator]);

  const handleTimeout = async (winner: "white" | "black") => {
    if (!match || !user || isSpectator) return;
    if (timerRef.current) clearInterval(timerRef.current);
    const winnerId = winner === "white" ? match.white_player_id : match.black_player_id;
    await supabase.rpc("end_match", {
      p_match_id: match.id,
      p_winner_id: winnerId,
      p_result: `${winner}_timeout`,
      p_white_time: winner === "white" ? whiteTime : 0,
      p_black_time: winner === "black" ? blackTime : 0,
    });
  };

  const executeMove = useCallback(
    (sourceSquare: string, targetSquare: string) => {
      if (!match || match.status !== "active" || !user || isSpectator || savingMoveRef.current) return false;

      const piece = game.get(sourceSquare as Square);
      if (!piece) return false;
      if ((playerColor === "white" && piece.color !== "w") || (playerColor === "black" && piece.color !== "b")) return false;

      if (!isMyTurn) {
        setPreMove({ from: sourceSquare as Square, to: targetSquare as Square });
        setSelectedSquare(null);
        setLegalMoveSquares([]);
        setHighlightSquares({
          [sourceSquare]: { backgroundColor: "hsla(200, 80%, 50%, 0.4)" },
          [targetSquare]: { backgroundColor: "hsla(200, 80%, 50%, 0.4)" },
        });
        toast({ title: "Pre-move queued", description: `${sourceSquare} → ${targetSquare}` });
        return true;
      }

      const gameCopy = tryMove(game, sourceSquare, targetSquare);
      if (!gameCopy) return false;
      savingMoveRef.current = true;
      setGame(gameCopy);
      setSelectedSquare(null);
      setLegalMoveSquares([]);
      setHighlightSquares({});

      let status = "active";
      let result: string | null = null;
      let winnerId: string | null = null;

      if (gameCopy.isCheckmate()) {
        status = "completed"; result = playerColor; winnerId = user.id;
      } else if (gameCopy.isDraw() || gameCopy.isStalemate() || gameCopy.isThreefoldRepetition() || gameCopy.isInsufficientMaterial()) {
        status = "completed"; result = "draw";
      }

      // Save the final board BEFORE ending the match; failed writes roll back.
      const persist = async () => {
        const { data: saved, error } = await supabase.from("matches").update({
          fen: gameCopy.fen(), pgn: gameCopy.pgn(), current_turn: gameCopy.turn(),
          white_time_remaining: whiteTime, black_time_remaining: blackTime,
          draw_offer_from: null,
        } as any).eq("id", match.id).eq("status", "active").select().single();
        savingMoveRef.current = false;
        if (error || !saved) {
          setGame(game);
          toast({ title: "Move not saved", description: "Please try your move again.", variant: "destructive" });
          return;
        }
        lastMoveTimestampRef.current = saved.updated_at;
        setMatch(saved as Match);
        if (status === "completed") {
          const { error: endError } = await supabase.rpc("end_match", {
            p_match_id: match.id, p_winner_id: winnerId, p_result: result ?? "draw",
            p_white_time: whiteTime, p_black_time: blackTime,
          });
          if (endError) toast({ title: "Could not finish game", description: endError.message, variant: "destructive" });
          else { setMatch(prev => prev ? { ...prev, status: "completed", result, winner_id: winnerId } : prev); setShowGameOver(true); }
        }
      };
      void persist();
      return true;
    },
    [game, match, user, playerColor, whiteTime, blackTime, isMyTurn, isSpectator]
  );

  const onDrop = useCallback(
    (sourceSquare: string, targetSquare: string) => {
      if (isSpectator) return false;
      setSelectedSquare(null);
      setLegalMoveSquares([]);
      return executeMove(sourceSquare, targetSquare);
    },
    [executeMove, isSpectator]
  );

  const onSquareClick = useCallback(
    (square: Square) => {
      if (isSpectator) return;
      const piece = game.get(square);
      const isMyPiece = piece && (
        (playerColor === "white" && piece.color === "w") ||
        (playerColor === "black" && piece.color === "b")
      );

      if (selectedSquare) {
        if (square === selectedSquare) {
          setSelectedSquare(null);
          setLegalMoveSquares([]);
          setHighlightSquares({});
          return;
        }
        if (isMyPiece) {
          setSelectedSquare(square);
          const moves = game.moves({ square, verbose: true });
          setLegalMoveSquares(moves.map(m => m.to as Square));
          const highlights: Record<string, React.CSSProperties> = {
            [square]: { backgroundColor: "hsla(217, 91%, 60%, 0.45)" },
          };
          moves.forEach(m => {
            highlights[m.to] = {
              background: game.get(m.to as Square)
                ? "radial-gradient(circle, hsla(0, 72%, 51%, 0.45) 65%, transparent 65%)"
                : "radial-gradient(circle, hsla(217, 91%, 60%, 0.35) 25%, transparent 25%)",
              borderRadius: "50%",
            };
          });
          setHighlightSquares(highlights);
          return;
        }
        const moved = executeMove(selectedSquare, square);
        if (!moved) {
          setSelectedSquare(null);
          setLegalMoveSquares([]);
          setHighlightSquares({});
        }
        return;
      }

      if (isMyPiece) {
        setSelectedSquare(square);
        const moves = game.moves({ square, verbose: true });
        setLegalMoveSquares(moves.map(m => m.to as Square));
        const highlights: Record<string, React.CSSProperties> = {
          [square]: { backgroundColor: "hsla(217, 91%, 60%, 0.45)" },
        };
        moves.forEach(m => {
          highlights[m.to] = {
            background: game.get(m.to as Square)
              ? "radial-gradient(circle, hsla(0, 72%, 51%, 0.45) 65%, transparent 65%)"
              : "radial-gradient(circle, hsla(217, 91%, 60%, 0.35) 25%, transparent 25%)",
            borderRadius: "50%",
          };
        });
        setHighlightSquares(highlights);
      } else {
        setSelectedSquare(null);
        setLegalMoveSquares([]);
        setHighlightSquares({});
      }
    },
    [game, selectedSquare, executeMove, playerColor, isSpectator]
  );

  const isDraggablePiece = useCallback(
    ({ piece }: { piece: string }) => {
      if (isSpectator) return false;
      if (!match || match.status !== "active") return false;
      const pieceColor = piece[0] === "w" ? "white" : "black";
      return pieceColor === playerColor;
    },
    [match, playerColor, isSpectator]
  );

  const handleResign = async () => {
    if (!match || !user || isSpectator || match.status !== "active") return;
    const winnerId = match.white_player_id === user.id ? match.black_player_id : match.white_player_id;
    const { error } = await supabase.rpc("end_match", {
      p_match_id: match.id,
      p_winner_id: winnerId,
      p_result: "resigned",
      p_white_time: whiteTime,
      p_black_time: blackTime,
    });
    if (error) {
      toast({ title: "Failed to resign", description: error.message, variant: "destructive" });
      return;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setMatch(prev => prev ? { ...prev, status: "completed", result: "resigned", winner_id: winnerId } : prev);
    setShowGameOver(true);
    // Advance tournament bracket if this match belongs to one
    const { data: tm } = await supabase
      .from("tournament_matches")
      .select("id, tournament_id")
      .eq("match_id", match.id)
      .maybeSingle();
    if (tm) {
      await supabase
        .from("tournament_matches")
        .update({ winner_id: winnerId, status: "completed" } as any)
        .eq("id", tm.id);
      await supabase
        .from("tournament_registrations")
        .update({ eliminated: true } as any)
        .eq("tournament_id", tm.tournament_id)
        .eq("user_id", user.id);
      toast({ title: "You resigned", description: "Returning to the bracket…" });
      setTimeout(() => navigate(`/tournament/${tm.tournament_id}`), 800);
      return;
    }
    toast({ title: "You resigned" });
  };

  const handleOfferDraw = async () => {
    if (!match || !user || isSpectator) return;
    await supabase.from("matches").update({
      draw_offer_from: user.id,
    } as any).eq("id", match.id);
    toast({ title: "Draw offered", description: "Waiting for opponent to respond." });
  };

  const handleAcceptDraw = async () => {
    if (!match || isSpectator) return;
    await supabase.rpc("end_match", {
      p_match_id: match.id,
      p_result: "draw",
      p_white_time: whiteTime,
      p_black_time: blackTime,
    });
  };

  const handleDeclineDraw = async () => {
    if (!match || isSpectator) return;
    await supabase.from("matches").update({
      draw_offer_from: null,
    } as any).eq("id", match.id);
    toast({ title: "Draw declined" });
  };

  const handleAddTime = async () => {
    if (!match || !user || isSpectator) return;
    const opponentColor = playerColor === "white" ? "black" : "white";
    if (opponentColor === "white") {
      const newTime = whiteTime + 30;
      setWhiteTime(newTime);
      await supabase.from("matches").update({ white_time_remaining: newTime }).eq("id", match.id);
    } else {
      const newTime = blackTime + 30;
      setBlackTime(newTime);
      await supabase.from("matches").update({ black_time_remaining: newTime }).eq("id", match.id);
    }
    toast({ title: "+30 seconds", description: `Added 30s to opponent's clock.` });
  };

  const handleRematchRequest = async () => {
    if (!match || !user || isSpectator || tournamentId || match.status !== "completed" || match.rematch_requested_by || match.next_match_id) return;
    const { error } = await supabase
      .from("matches")
      .update({ rematch_requested_by: user.id } as any)
      .eq("id", match.id);
    if (error) {
      toast({ title: "Failed to request rematch", description: error.message, variant: "destructive" });
      return;
    }
    setMatch(prev => prev ? { ...prev, rematch_requested_by: user.id } : prev);
    toast({ title: "Rematch requested", description: "Waiting for opponent to accept." });
  };

  const handleDeclineRematch = async () => {
    if (!match || !canAcceptRematch(match, user?.id, tournamentId)) return;
    const { error } = await supabase
      .from("matches")
      .update({ rematch_requested_by: null } as any)
      .eq("id", match.id);
    if (error) { toast({ title: "Could not decline rematch", description: error.message, variant: "destructive" }); return; }
    setMatch(prev => prev ? { ...prev, rematch_requested_by: null } : prev);
    toast({ title: "Rematch declined" });
  };

  const handleAcceptRematch = async () => {
    if (!match || !canAcceptRematch(match, user?.id, tournamentId) || acceptingRematchRef.current) return;
    acceptingRematchRef.current = true;
    setRematchBusy(true);
    const { data: newMatch, error } = await supabase
      .from("matches")
      .insert({
        white_player_id: match.black_player_id,
        black_player_id: match.white_player_id,
        status: "active",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        rated: match.rated,
      })
      .select()
      .single();
    if (error || !newMatch) {
      acceptingRematchRef.current = false;
      setRematchBusy(false);
      toast({ title: "Failed to start rematch", description: error?.message, variant: "destructive" });
      return;
    }
    const { error: linkError } = await supabase
      .from("matches")
      .update({ next_match_id: newMatch.id } as any)
      .eq("id", match.id);
    if (linkError) {
      acceptingRematchRef.current = false; setRematchBusy(false);
      toast({ title: "Could not connect rematch", description: linkError.message, variant: "destructive" });
      return;
    }
    navigate(`/game/${newMatch.id}`);
  };

  const moveHistory = useMemo(() => game.history(), [game]);
  const drawOfferFromOpponent = match?.draw_offer_from && match.draw_offer_from !== user?.id;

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

  const mergedHighlights = { ...highlightSquares, ...getCheckSquare() };
  if (preMove && !isMyTurn) {
    mergedHighlights[preMove.from] = { backgroundColor: "hsla(200, 80%, 50%, 0.35)" };
    mergedHighlights[preMove.to] = { backgroundColor: "hsla(200, 80%, 50%, 0.35)" };
  }

  return (
    <div className="game-shell min-h-screen overflow-x-hidden">
      <nav className="border-b border-border/50 px-4 sm:px-6 py-3 flex items-center gap-3 bg-card/60 backdrop-blur-xl sticky top-0 z-50">
        <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")} className="rounded-xl">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Link to="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-5 w-5 text-primary" />
          <span className="font-bold">chess8</span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {isSpectator && match.status === "active" && (
            <span className="text-sm font-semibold text-muted-foreground px-3 py-1 rounded-full bg-secondary/60 flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> Spectating
            </span>
          )}
          {match.status === "completed" && (
            <span className="text-sm font-semibold text-primary px-3 py-1 rounded-full bg-primary/10">Game Over</span>
          )}
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="mb-5 flex items-center justify-between"><div><p className="eyebrow">{tournamentId ? "TOURNAMENT MATCH" : match.rated ? "RATED MATCH" : "CASUAL MATCH"}</p><h1 className="mt-1 text-xl font-semibold tracking-tight">{isSpectator ? "A front-row seat." : "Make your next move."}</h1></div><span className="rounded-full border border-border bg-card/60 px-3 py-1.5 text-xs text-muted-foreground">{match.status === "active" ? isSpectator ? "Live game" : isMyTurn ? "Your turn" : "Opponent’s turn" : "Completed"}</span></div>
        <div className="flex flex-col lg:flex-row gap-4 sm:gap-6">
          <div className="flex-1 w-full max-w-[560px] mx-auto lg:mx-0">
            <div className="space-y-2 animate-reveal-up">
              <PlayerInfo username={topPlayer.username} elo={topPlayer.elo_rating} timeRemaining={topTime} isActive={isTopActive && match.status === "active"} color={topColor as "white" | "black"} />
              <CapturedPieces game={game} color={topColor === "white" ? "black" : "white"} />

              {!isSpectator && drawOfferFromOpponent && match.status === "active" && (
                <DrawOfferBanner onAccept={handleAcceptDraw} onDecline={handleDeclineDraw} />
              )}

              <div ref={boardRef} className="game-board-frame touch-manipulation select-none">
                <Chessboard
                  id={`board-${id}`}
                  position={game.fen()}
                  arePiecesDraggable={!isSpectator && match.status === "active"}
                  onPieceDrop={onDrop}
                  onSquareClick={onSquareClick}
                  isDraggablePiece={isDraggablePiece}
                  boardOrientation={playerColor}
                  boardWidth={boardWidth}
                  customBoardStyle={{ borderRadius: "1rem" }}
                  customDarkSquareStyle={{
                    backgroundColor: "hsl(var(--board-dark))",
                    backgroundImage: "linear-gradient(135deg, hsla(217, 91%, 70%, 0.15) 0%, transparent 60%)",
                    boxShadow: "inset 0 1px 2px hsla(217, 91%, 80%, 0.1)",
                  }}
                  customLightSquareStyle={{
                    backgroundColor: "hsl(var(--board-light))",
                    backgroundImage: "linear-gradient(135deg, hsla(0, 0%, 100%, 0.3) 0%, transparent 50%)",
                  }}
                  customSquareStyles={mergedHighlights}
                  customDropSquareStyle={{ boxShadow: "inset 0 0 1px 6px hsla(217, 91%, 60%, 0.5)" }}
                  snapToCursor={true}
                  animationDuration={150}
                />
              </div>

              <CapturedPieces game={game} color={topColor === "white" ? "white" : "black"} />
              <PlayerInfo username={bottomPlayer.username} elo={bottomPlayer.elo_rating} timeRemaining={bottomTime} isActive={isBottomActive && match.status === "active"} color={bottomColor as "white" | "black"} />

              {/* Actions: only for participants */}
              {match.status === "active" && !isSpectator && (
                <div className="pt-2">
                  <GameActions
                    onResign={handleResign}
                    onOfferDraw={handleOfferDraw}
                    onAddTime={handleAddTime}
                    hasPreMove={!!preMove}
                    onCancelPreMove={() => { setPreMove(null); setLegalMoveSquares([]); setHighlightSquares({}); }}
                    disabled={match.status !== "active"}
                  />
                </div>
              )}

              {/* Spectator message */}
              {match.status === "active" && isSpectator && (
                <div className="pt-2 text-center">
                  <div className="inline-flex items-center gap-2 rounded-xl bg-secondary/50 backdrop-blur-sm px-4 py-2 text-sm text-muted-foreground">
                    <Eye className="h-4 w-4" />
                    Spectating Match — Board is view-only
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="w-full lg:w-64 animate-reveal-up" style={{ animationDelay: "150ms" }}>
            <div className="h-[240px] lg:h-[480px]">
              <MoveHistory moves={moveHistory} />
            </div>
          </div>
        </div>
      </div>

      <GameOverModal
        open={showGameOver}
        result={match.result}
        winnerId={match.winner_id}
        userId={user?.id ?? null}
        whiteUsername={whiteProfile.username}
        blackUsername={blackProfile.username}
        whiteElo={whiteProfile.elo_rating}
        blackElo={blackProfile.elo_rating}
        onRematch={isSpectator ? () => navigate("/dashboard") : handleRematchRequest}
        onDashboard={() => navigate(tournamentId ? `/tournament/${tournamentId}` : "/dashboard")}
        rematchRequestedBy={match.rematch_requested_by ?? null}
        onAcceptRematch={handleAcceptRematch}
        onDeclineRematch={handleDeclineRematch}
        rematchBusy={rematchBusy}
        isSpectator={isSpectator}
        tournamentId={tournamentId}
      />
    </div>
  );
}
