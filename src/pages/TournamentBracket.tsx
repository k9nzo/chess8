import { useEffect, useState, useCallback, useMemo, useRef, useLayoutEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Crown, Eye, Swords, Trophy, XCircle, CheckCircle2, X, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Tournament {
  id: string;
  name: string;
  host_id: string | null;
  status: string;
  bracket_size: number | null;
  ends_at: string | null;
}

interface Registration {
  id: string;
  user_id: string;
  seed: number | null;
  eliminated: boolean;
  username?: string;
  elo_rating?: number;
  created_at?: string;
}

interface BracketMatch {
  id: string;
  tournament_id: string;
  round: number;
  bracket_position: number | null;
  player1_id: string | null;
  player2_id: string | null;
  winner_id: string | null;
  status: string;
  match_id: string | null;
  player1_username?: string;
  player2_username?: string;
  player1_ready?: boolean;
  player2_ready?: boolean;
}

export default function TournamentBracket() {
  const { id } = useParams<{ id: string }>();
  const { user, isGuest } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [matches, setMatches] = useState<BracketMatch[]>([]);
  const [hostUsername, setHostUsername] = useState("Unknown");
  const [loading, setLoading] = useState(true);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  const bracketContainerRef = useRef<HTMLDivElement>(null);
  const matchCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [svgLines, setSvgLines] = useState<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
  const [svgSize, setSvgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [playerToRemove, setPlayerToRemove] = useState<Registration | null>(null);

  const isHost = user?.id === tournament?.host_id;

  const handleRemovePlayer = async () => {
    if (!playerToRemove || !tournament || !isHost) return;
    const removedUserId = playerToRemove.user_id;

    const { error } = await supabase
      .from("tournament_registrations")
      .delete()
      .eq("id", playerToRemove.id);
    if (error) {
      toast({ title: "Failed to remove player", description: error.message, variant: "destructive" });
      setPlayerToRemove(null);
      return;
    }

    // If tournament has started, explicitly forfeit pending matches involving the removed player
    if (tournament.status !== "lobby") {
      const { data: pendingMatches, error: matchError } = await supabase
        .from("tournament_matches")
        .select("*")
        .eq("tournament_id", tournament.id)
        .eq("status", "pending")
        .or(`player1_id.eq.${removedUserId},player2_id.eq.${removedUserId}`);

      if (matchError) {
        toast({ title: "Player removed, match cleanup failed", description: matchError.message, variant: "destructive" });
      }

      for (const m of pendingMatches ?? []) {
        const opponentId = m.player1_id === removedUserId ? m.player2_id : m.player1_id;
        if (!opponentId) continue;
        await supabase
          .from("tournament_matches")
          .update({
            player1_id: m.player1_id === removedUserId ? null : m.player1_id,
            player2_id: m.player2_id === removedUserId ? null : m.player2_id,
            winner_id: opponentId,
            status: "completed",
            player1_ready: false,
            player2_ready: false,
          } as any)
          .eq("id", m.id);
      }
    }

    toast({ title: "Player removed", description: `${playerToRemove.username} was removed from the tournament.` });
    setPlayerToRemove(null);
    fetchData();
  };

  const fetchData = useCallback(async () => {
    if (!id) return;
    const { data: t } = await supabase.from("tournaments").select("*").eq("id", id).single();
    if (!t) { navigate("/tournaments"); return; }
    setTournament(t as Tournament);

    if (t.host_id) {
      const { data: hp } = await supabase.from("profiles").select("username").eq("user_id", t.host_id).single();
      if (hp) setHostUsername(hp.username);
    }

    const { data: regs } = await supabase.from("tournament_registrations").select("*").eq("tournament_id", id);
    if (regs && regs.length > 0) {
      const uids = regs.map((r: any) => r.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, username, elo_rating").in("user_id", uids);
      const pm = new Map(profiles?.map(p => [p.user_id, p]) ?? []);
      setRegistrations(regs.map((r: any) => ({
        ...r,
        username: pm.get(r.user_id)?.username ?? "Unknown",
        elo_rating: pm.get(r.user_id)?.elo_rating ?? 1000,
      })));
    }

    const { data: tm } = await supabase.from("tournament_matches").select("*").eq("tournament_id", id).order("round");
    if (tm && tm.length > 0) {
      const pids = [...new Set(tm.flatMap((m: any) => [m.player1_id, m.player2_id].filter(Boolean)))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, username").in("user_id", pids);
      const pm = new Map(profiles?.map(p => [p.user_id, p.username]) ?? []);
      setMatches(tm.map((m: any) => ({
        ...m,
        player1_username: pm.get(m.player1_id) ?? "TBD",
        player2_username: pm.get(m.player2_id) ?? "TBD",
      })));
    } else {
      setMatches([]);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`bracket-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tournament_matches", filter: `tournament_id=eq.${id}` }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments", filter: `id=eq.${id}` }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, fetchData]);

  // Reset ready state on unmount
  useEffect(() => {
    if (!user || !id) return;
    const resetReady = async () => {
      const pending = matches.filter(
        m => m.status === "pending" && (
          (m.player1_id === user.id && m.player1_ready) ||
          (m.player2_id === user.id && m.player2_ready)
        )
      );
      for (const m of pending) {
        const field = m.player1_id === user.id ? { player1_ready: false } : { player2_ready: false };
        await supabase.from("tournament_matches").update(field as any).eq("id", m.id);
      }
    };
    return () => { resetReady(); };
  }, [user, id, matches]);

  // Seeding with Bye logic
  const startTournament = async () => {
    if (!tournament || !isHost) return;
    const players = [...registrations].sort((a, b) => {
      const eloDiff = (b.elo_rating ?? 1000) - (a.elo_rating ?? 1000);
      if (eloDiff !== 0) return eloDiff;
      return new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime();
    });
    if (players.length < 2) { toast({ title: "Need at least 2 players" }); return; }

    let size = 2;
    while (size < players.length) size *= 2;

    for (let i = 0; i < players.length; i++) {
      await supabase.from("tournament_registrations").update({ seed: i + 1 } as any).eq("id", players[i].id);
    }

    const round1Matches: { p1: string; p2: string | null; pos: number }[] = [];
    for (let i = 0; i < size / 2; i++) {
      const seed1 = i;
      const seed2 = size - 1 - i;
      const p1 = players[seed1] ?? null;
      const p2 = players[seed2] ?? null;
      if (p1 && p2) {
        round1Matches.push({ p1: p1.user_id, p2: p2.user_id, pos: i });
      } else if (p1) {
        round1Matches.push({ p1: p1.user_id, p2: null, pos: i });
      }
    }

    for (const m of round1Matches) {
      if (!m.p2) {
        await supabase.from("tournament_matches").insert({
          tournament_id: tournament.id, round: 1, bracket_position: m.pos,
          player1_id: m.p1, player2_id: m.p1, winner_id: m.p1, status: "completed",
        } as any);
      } else {
        await supabase.from("tournament_matches").insert({
          tournament_id: tournament.id, round: 1, bracket_position: m.pos,
          player1_id: m.p1, player2_id: m.p2, status: "pending",
        } as any);
      }
    }

    await supabase.from("tournaments").update({ status: "active", bracket_size: size } as any).eq("id", tournament.id);
    toast({ title: "Tournament started!" });
    fetchData();
  };

  // Dual Opt-In Ready
  const handleReady = async (bracketMatch: BracketMatch) => {
    if (!user) return;
    if (!bracketMatch.player1_id || !bracketMatch.player2_id) return;
    const isP1 = user.id === bracketMatch.player1_id;
    const isP2 = user.id === bracketMatch.player2_id;
    if (!isP1 && !isP2) return;

    const updateField = isP1 ? { player1_ready: true } : { player2_ready: true };
    await supabase.from("tournament_matches").update(updateField as any).eq("id", bracketMatch.id);

    const otherReady = isP1 ? bracketMatch.player2_ready : bracketMatch.player1_ready;
    if (otherReady) {
      const colors = Math.random() > 0.5;
      const { data: match } = await supabase.from("matches").insert({
        white_player_id: colors ? bracketMatch.player1_id : bracketMatch.player2_id,
        black_player_id: colors ? bracketMatch.player2_id : bracketMatch.player1_id,
        status: "active",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        rated: false,
      }).select().single();

      if (match) {
        await supabase.from("tournament_matches").update({ match_id: match.id, status: "active" } as any).eq("id", bracketMatch.id);
        navigate(`/game/${match.id}`);
      }
    } else {
      toast({ title: "You're ready!", description: "Waiting for your opponent..." });
      fetchData();
    }
  };

  const handleCancelReady = async (bracketMatch: BracketMatch) => {
    if (!user) return;
    const isP1 = user.id === bracketMatch.player1_id;
    if (!isP1 && user.id !== bracketMatch.player2_id) return;
    const field = isP1 ? { player1_ready: false } : { player2_ready: false };
    await supabase.from("tournament_matches").update(field as any).eq("id", bracketMatch.id);
    toast({ title: "Ready cancelled" });
    fetchData();
  };

  const handleCancelResult = async (bracketMatch: BracketMatch) => {
    if (!isHost) return;
    await supabase.from("tournament_matches").update({ winner_id: null, status: "pending", player1_ready: false, player2_ready: false } as any).eq("id", bracketMatch.id);
    const loserId = bracketMatch.winner_id === bracketMatch.player1_id ? bracketMatch.player2_id : bracketMatch.player1_id;
    if (loserId) {
      await supabase.from("tournament_registrations").update({ eliminated: false } as any)
        .eq("tournament_id", tournament!.id).eq("user_id", loserId);
    }
    toast({ title: "Match result cancelled" });
    fetchData();
  };

  const spectateMatch = (matchId: string) => navigate(`/game/${matchId}`);

  // Build bracket structure
  const totalRounds = tournament?.bracket_size ? Math.log2(tournament.bracket_size) : 0;

  const bracketData = useMemo(() => {
    if (!totalRounds) return [];
    const rounds: { round: number; name: string; matches: (BracketMatch | null)[] }[] = [];
    for (let r = 1; r <= totalRounds; r++) {
      const slotsInRound = Math.pow(2, totalRounds - r);
      const roundMatches = matches.filter(m => m.round === r).sort((a, b) => (a.bracket_position ?? 0) - (b.bracket_position ?? 0));
      const slots: (BracketMatch | null)[] = [];
      for (let i = 0; i < slotsInRound; i++) {
        const found = roundMatches.find(m => m.bracket_position === i);
        slots.push(found ?? null);
      }
      const remaining = totalRounds - r + 1;
      let name = `Round ${r}`;
      if (remaining === 1) name = "Final";
      else if (remaining === 2) name = "Semi-Final";
      else if (remaining === 3) name = "Quarter-Final";
      rounds.push({ round: r, name, matches: slots });
    }
    return rounds;
  }, [matches, totalRounds]);

  const finalMatch = matches.find(m => m.round === totalRounds && m.winner_id);
  const champion = finalMatch ? (finalMatch.winner_id === finalMatch.player1_id ? finalMatch.player1_username : finalMatch.player2_username) : null;

  // Find the match the user is involved in (for controls below bracket)
  const myActiveMatch = useMemo(() => {
    if (!user) return null;
    return matches.find(m => {
      if (m.status !== "pending") return false;
      const isBye = m.player1_id === m.player2_id;
      if (isBye) return false;
      return m.player1_id === user.id || m.player2_id === user.id;
    }) ?? null;
  }, [matches, user]);

  const myReady = myActiveMatch ? (
    myActiveMatch.player1_id === user?.id ? myActiveMatch.player1_ready : myActiveMatch.player2_ready
  ) : false;

  // SVG connector line calculation
  const computeLines = useCallback(() => {
    const container = bracketContainerRef.current;
    if (!container || bracketData.length < 2) { setSvgLines([]); return; }
    const containerRect = container.getBoundingClientRect();
    setSvgSize({ w: container.scrollWidth, h: container.scrollHeight });
    const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];

    for (let rIdx = 0; rIdx < bracketData.length - 1; rIdx++) {
      const currentRound = bracketData[rIdx];
      const nextRound = bracketData[rIdx + 1];

      for (let nIdx = 0; nIdx < nextRound.matches.length; nIdx++) {
        const nextMatch = nextRound.matches[nIdx];
        const childIdx1 = nIdx * 2;
        const childIdx2 = nIdx * 2 + 1;
        const child1 = currentRound.matches[childIdx1];
        const child2 = currentRound.matches[childIdx2];

        const nextKey = nextMatch?.id ?? `empty-${rIdx + 1}-${nIdx}`;
        const child1Key = child1?.id ?? `empty-${rIdx}-${childIdx1}`;
        const child2Key = child2?.id ?? `empty-${rIdx}-${childIdx2}`;

        const nextEl = matchCardRefs.current.get(nextKey);
        const child1El = matchCardRefs.current.get(child1Key);
        const child2El = matchCardRefs.current.get(child2Key);

        const pushLine = (fromEl: HTMLElement, toEl: HTMLElement) => {
          const r1 = fromEl.getBoundingClientRect();
          const r2 = toEl.getBoundingClientRect();
          lines.push({
            x1: r1.right - containerRect.left,
            y1: r1.top - containerRect.top + r1.height / 2,
            x2: r2.left - containerRect.left,
            y2: r2.top - containerRect.top + r2.height / 2,
          });
        };

        if (nextEl && child1El) pushLine(child1El, nextEl);
        if (nextEl && child2El) pushLine(child2El, nextEl);
      }
    }
    setSvgLines(lines);
  }, [bracketData]);

  useLayoutEffect(() => {
    computeLines();
    // Re-measure on the next frame after layout settles
    const raf = requestAnimationFrame(computeLines);
    return () => cancelAnimationFrame(raf);
  }, [bracketData, matches, computeLines]);

  useEffect(() => {
    window.addEventListener("resize", computeLines);
    return () => window.removeEventListener("resize", computeLines);
  }, [computeLines]);

  const setCardRef = useCallback((key: string) => (el: HTMLDivElement | null) => {
    if (el) matchCardRefs.current.set(key, el);
    else matchCardRefs.current.delete(key);
  }, []);

  if (loading || !tournament) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading bracket…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border/50 px-6 py-4 flex items-center justify-between bg-card/60 backdrop-blur-xl sticky top-0 z-50">
        <Link to="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">chess8</span>
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/tournaments"><Button variant="ghost" size="sm" className="rounded-xl">Back</Button></Link>
        </div>
      </nav>

      <div className="px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="max-w-7xl mx-auto mb-8 animate-reveal-up">
          <div className="flex items-center gap-3 mb-2">
            <Trophy className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-extrabold tracking-tight">{tournament.name}</h1>
          </div>
          <p className="text-sm text-muted-foreground">Created by: <span className="font-semibold text-foreground">{hostUsername}</span></p>
          <p className="text-sm text-muted-foreground">{registrations.length} players • {tournament.status}</p>
          {tournament.ends_at && (
            <p className="text-sm text-muted-foreground mt-1">
              {new Date(tournament.ends_at).getTime() < Date.now() ? (
                <span className="font-semibold text-destructive">Ended</span>
              ) : (
                <>Ends <span className="font-semibold text-foreground">{new Date(tournament.ends_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></>
              )}
            </p>
          )}
          {champion && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary/15 border border-primary/30 px-5 py-3 animate-pulse-glow">
              <Crown className="h-6 w-6 text-primary" />
              <span className="font-bold text-lg">Champion: {champion}</span>
            </div>
          )}
        </div>

        {/* Start button */}
        {tournament.status === "lobby" && isHost && registrations.length >= 2 && (
          <div className="max-w-7xl mx-auto mb-8 animate-reveal-up" style={{ animationDelay: "100ms" }}>
            <Button onClick={startTournament} size="lg" className="rounded-2xl font-semibold text-lg px-8 py-6 shadow-lg shadow-primary/20">
              <Swords className="h-5 w-5 mr-2" /> Start Tournament ({registrations.length} players)
            </Button>
          </div>
        )}

        {/* === HORIZONTAL BRACKET with SVG overlay === */}
        {bracketData.length > 0 ? (
          <div className="overflow-x-auto pb-8">
            <div
              ref={bracketContainerRef}
              className="relative inline-flex items-stretch gap-x-20"
              style={{ minWidth: bracketData.length * 220 + Math.max(0, bracketData.length - 1) * 80 + 100 }}
            >
              {/* SVG connector overlay — explicit size keeps Y math aligned */}
              <svg
                className="pointer-events-none absolute top-0 left-0"
                width={svgSize.w || "100%"}
                height={svgSize.h || "100%"}
                style={{ zIndex: 1, overflow: "visible" }}
              >
                {svgLines.map((line, i) => {
                  const midX = (line.x1 + line.x2) / 2;
                  return (
                    <path
                      key={i}
                      d={`M ${line.x1} ${line.y1} H ${midX} V ${line.y2} H ${line.x2}`}
                      fill="none"
                      stroke="hsl(var(--primary))"
                      strokeOpacity="0.5"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
              </svg>

              {bracketData.map((roundData, roundIdx) => (
                <div key={roundData.round} className="flex flex-col relative" style={{ width: 220, zIndex: 2 }}>
                  <h3 className="text-xs font-bold text-primary uppercase tracking-wider mb-4 text-center whitespace-nowrap">
                    {roundData.name}
                  </h3>
                  <div className="flex flex-col flex-1 justify-around gap-6 py-4">
                    {roundData.matches.map((m, mIdx) => {
                      const key = m?.id ?? `empty-${roundIdx}-${mIdx}`;
                      return (
                        <div key={key} className="flex items-center px-2" ref={setCardRef(key)}>
                          <MatchCard
                            match={m}
                            user={user}
                            isHost={isHost}
                            isSelected={selectedMatchId === m?.id}
                            onSelect={() => m && setSelectedMatchId(m.id)}
                            onSpectate={spectateMatch}
                            onCancelResult={handleCancelResult}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Champion trophy */}
              {champion && (
                <div className="flex flex-col items-center justify-center ml-4" style={{ width: 120, zIndex: 2 }}>
                  <div className="rounded-2xl border-2 border-primary/50 bg-primary/10 backdrop-blur-xl p-6 text-center shadow-lg shadow-primary/20">
                    <Trophy className="h-10 w-10 text-primary mx-auto mb-2" />
                    <div className="text-xs uppercase tracking-wider text-primary font-bold mb-1">Champion</div>
                    <div className="font-extrabold text-lg">{champion}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : tournament.status === "lobby" ? (
          <div className="max-w-7xl mx-auto rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-8 text-center text-muted-foreground shadow-lg">
            Waiting for the host to start the tournament…
          </div>
        ) : null}

        {/* === MATCH CONTROLS below bracket === */}
        {myActiveMatch && user && !isGuest && (
          <div className="max-w-7xl mx-auto mt-6">
            <AnimatePresence mode="wait">
              {!myReady ? (
                <motion.div
                  key="ready"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <Button
                    size="lg"
                    className="rounded-2xl font-semibold text-lg px-8 py-6 shadow-lg shadow-primary/20 gap-2"
                    onClick={() => handleReady(myActiveMatch)}
                  >
                    <CheckCircle2 className="h-5 w-5" /> Ready Up
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  key="cancel"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-4"
                >
                  <div className="text-sm text-primary font-semibold animate-pulse">Waiting for opponent…</div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-destructive/50 text-destructive gap-1.5"
                    onClick={() => handleCancelReady(myActiveMatch)}
                  >
                    <X className="h-3.5 w-3.5" /> Cancel Ready
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Participants */}
        <div className="max-w-7xl mx-auto mt-8 rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-6 shadow-lg animate-reveal-up" style={{ animationDelay: "200ms" }}>
          <h3 className="font-semibold mb-4 text-lg">Participants ({registrations.length})</h3>
          {isHost && (
            <p className="text-xs text-muted-foreground mb-3">As host, you can remove a player by tapping their card.</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {registrations.sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99)).map(r => {
              const canKick = isHost && r.user_id !== user?.id;
              return (
                <div
                  key={r.id}
                  className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm gap-2 ${
                    r.eliminated ? "bg-destructive/10 text-muted-foreground line-through" : "bg-secondary/40"
                  }`}
                >
                  <span className="font-medium truncate">{r.seed ? `#${r.seed} ` : ""}{r.username}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground">{r.elo_rating}</span>
                    {canKick && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPlayerToRemove(r)}
                        className="h-7 px-2 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive gap-1"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        <span className="text-xs font-semibold">Remove</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Host: Remove player confirmation */}
      <AlertDialog open={!!playerToRemove} onOpenChange={(open) => !open && setPlayerToRemove(null)}>
        <AlertDialogContent className="rounded-2xl border-border bg-card/95 backdrop-blur-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Remove player?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              Are you sure you want to remove{" "}
              <span className="font-bold text-foreground">{playerToRemove?.username}</span>{" "}
              from the tournament?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemovePlayer}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove Player
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ========== Match Card (no ready/cancel buttons inside — they're below the bracket) ==========
function MatchCard({
  match,
  user,
  isHost,
  isSelected,
  onSelect,
  onSpectate,
  onCancelResult,
}: {
  match: BracketMatch | null;
  user: any;
  isHost: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onSpectate: (id: string) => void;
  onCancelResult: (m: BracketMatch) => void;
}) {
  if (!match) {
    return (
      <div className="w-full rounded-2xl border border-border/30 bg-card/30 backdrop-blur-md p-4 shadow-md">
        <div className="text-center text-xs text-muted-foreground py-3">TBD</div>
      </div>
    );
  }

  const isBye = Boolean(match.player1_id && match.player1_id === match.player2_id);
  const isMyMatch = user && (match.player1_id === user.id || match.player2_id === user.id);
  const isActive = match.status === "active";
  const isCompleted = match.status === "completed";
  const isPending = match.status === "pending";

  return (
    <div
      onClick={onSelect}
      className={`w-full rounded-2xl border p-3 backdrop-blur-xl shadow-lg transition-all duration-300 cursor-pointer ${
        isActive
          ? "border-primary/60 bg-primary/5 shadow-primary/15 ring-1 ring-primary/30"
          : isSelected && isMyMatch
          ? "border-primary/40 bg-card/80 ring-1 ring-primary/20"
          : isCompleted
          ? "border-border/40 bg-card/40"
          : "border-border/50 bg-card/60 hover:bg-card/80"
      }`}
    >
      {isBye ? (
        <div className="text-center text-sm text-muted-foreground py-2">
          <span className="font-semibold text-foreground">{match.player1_username}</span>
          <span className="ml-1 text-xs italic">— Bye</span>
        </div>
      ) : isCompleted && (!match.player1_id || !match.player2_id) ? (
        <>
          <PlayerSlot
            name={match.player1_id ? match.player1_username ?? "TBD" : "Removed"}
            isWinner={Boolean(match.player1_id && match.winner_id === match.player1_id)}
            isReady={false}
            isPending={false}
          />
          <div className="text-center text-[10px] text-muted-foreground font-bold my-1 tracking-widest">FORFEIT</div>
          <PlayerSlot
            name={match.player2_id ? match.player2_username ?? "TBD" : "Removed"}
            isWinner={Boolean(match.player2_id && match.winner_id === match.player2_id)}
            isReady={false}
            isPending={false}
          />
        </>
      ) : isCompleted && match.winner_id ? (
        <>
          <PlayerSlot
            name={
              match.winner_id === match.player1_id
                ? match.player1_username ?? "TBD"
                : match.player2_username ?? "TBD"
            }
            isWinner={true}
            isReady={false}
            isPending={false}
          />
          <div className="text-center text-[10px] text-primary font-bold mt-1.5 tracking-widest">ADVANCED</div>
          {isHost && (
            <div className="flex gap-1.5 mt-2">
              <Button size="sm" variant="ghost" className="rounded-xl text-xs h-7 text-destructive" onClick={(e) => { e.stopPropagation(); onCancelResult(match); }}>
                <XCircle className="h-3 w-3 mr-1" /> Override
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <PlayerSlot
            name={match.player1_username ?? "TBD"}
            isWinner={match.winner_id === match.player1_id}
            isReady={match.player1_ready}
            isPending={isPending}
          />
          <div className="text-center text-[10px] text-muted-foreground font-bold my-1 tracking-widest">VS</div>
          <PlayerSlot
            name={match.player2_username ?? "TBD"}
            isWinner={match.winner_id === match.player2_id}
            isReady={match.player2_ready}
            isPending={isPending}
          />

          <div className="flex gap-1.5 mt-2 flex-wrap">
            {isActive && match.match_id && (
              <Button size="sm" variant="outline" className="flex-1 rounded-xl text-xs h-7" onClick={(e) => { e.stopPropagation(); onSpectate(match.match_id!); }}>
                <Eye className="h-3 w-3 mr-1" /> {isMyMatch ? "Resume" : "Watch"}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ========== Player Slot ==========
function PlayerSlot({
  name,
  isWinner,
  isReady,
  isPending,
}: {
  name: string;
  isWinner: boolean;
  isReady?: boolean;
  isPending: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-sm transition-all duration-300 ${
        isWinner
          ? "bg-primary/20 font-bold text-foreground ring-1 ring-primary/40"
          : isPending && isReady
          ? "bg-primary/10 ring-1 ring-primary/30 shadow-[0_0_12px_hsl(var(--primary)/0.3)]"
          : "bg-secondary/30"
      }`}
    >
      <span className="truncate text-xs">{name}</span>
      <div className="flex items-center gap-1 shrink-0 ml-1">
        {isWinner && <Trophy className="h-3 w-3 text-primary" />}
        {isPending && isReady && (
          <CheckCircle2 className="h-3 w-3 text-primary animate-pulse" />
        )}
      </div>
    </div>
  );
}
