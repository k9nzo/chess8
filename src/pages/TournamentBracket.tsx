import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Crown, Eye, Swords, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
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
}

interface Registration {
  id: string;
  user_id: string;
  seed: number | null;
  eliminated: boolean;
  username?: string;
  elo_rating?: number;
}

interface BracketMatch {
  id: string;
  tournament_id: string;
  round: number;
  bracket_position: number | null;
  player1_id: string;
  player2_id: string;
  winner_id: string | null;
  status: string;
  match_id: string | null;
  player1_username?: string;
  player2_username?: string;
}

export default function TournamentBracket() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [matches, setMatches] = useState<BracketMatch[]>([]);
  const [hostUsername, setHostUsername] = useState("Unknown");
  const [loading, setLoading] = useState(true);

  const isHost = user?.id === tournament?.host_id;

  const fetchData = useCallback(async () => {
    if (!id) return;
    const { data: t } = await supabase.from("tournaments").select("*").eq("id", id).single();
    if (!t) { navigate("/tournaments"); return; }
    setTournament(t as Tournament);

    // Fetch host username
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

  // Realtime updates for tournament matches
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`bracket-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tournament_matches", filter: `tournament_id=eq.${id}` }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments", filter: `id=eq.${id}` }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, fetchData]);

  const startTournament = async () => {
    if (!tournament || !isHost) return;
    const players = [...registrations].sort((a, b) => (b.elo_rating ?? 1000) - (a.elo_rating ?? 1000));
    if (players.length < 2) { toast({ title: "Need at least 2 players" }); return; }

    // Determine bracket size (next power of 2)
    let size = 2;
    while (size < players.length) size *= 2;

    // Seed players
    for (let i = 0; i < players.length; i++) {
      await supabase.from("tournament_registrations").update({ seed: i + 1 } as any).eq("id", players[i].id);
    }

    // Create round 1 matches
    const round1Matches: { p1: string; p2: string | null; pos: number }[] = [];
    for (let i = 0; i < size / 2; i++) {
      const p1 = players[i] ?? null;
      const p2 = players[size - 1 - i] ?? null;
      if (p1 && p2) {
        round1Matches.push({ p1: p1.user_id, p2: p2.user_id, pos: i });
      } else if (p1) {
        // Bye - p1 advances automatically
        round1Matches.push({ p1: p1.user_id, p2: null!, pos: i });
      }
    }

    for (const m of round1Matches) {
      if (!m.p2) {
        // Auto-advance (bye)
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

  const handlePlayMatch = async (bracketMatch: BracketMatch) => {
    if (!user) return;
    // Create the actual chess match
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
  };

  const handleCancelResult = async (bracketMatch: BracketMatch) => {
    if (!isHost) return;
    await supabase.from("tournament_matches").update({ winner_id: null, status: "pending" } as any).eq("id", bracketMatch.id);
    // Un-eliminate loser
    const loserId = bracketMatch.winner_id === bracketMatch.player1_id ? bracketMatch.player2_id : bracketMatch.player1_id;
    await supabase.from("tournament_registrations").update({ eliminated: false } as any)
      .eq("tournament_id", tournament!.id).eq("user_id", loserId);
    toast({ title: "Match result cancelled" });
    fetchData();
  };

  const spectateMatch = (matchId: string) => {
    navigate(`/game/${matchId}`);
  };

  if (loading || !tournament) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading bracket…</div>
      </div>
    );
  }

  // Group matches by round
  const rounds = new Map<number, BracketMatch[]>();
  matches.forEach(m => {
    if (!rounds.has(m.round)) rounds.set(m.round, []);
    rounds.get(m.round)!.push(m);
  });
  const sortedRounds = [...rounds.entries()].sort((a, b) => a[0] - b[0]);
  const totalRounds = tournament.bracket_size ? Math.log2(tournament.bracket_size) : sortedRounds.length;

  const getRoundName = (round: number) => {
    const remaining = totalRounds - round + 1;
    if (remaining === 1) return "Final";
    if (remaining === 2) return "Semi-Final";
    if (remaining === 3) return "Quarter-Final";
    return `Round ${round}`;
  };

  // Find the champion
  const finalMatch = matches.find(m => m.round === totalRounds && m.winner_id);
  const champion = finalMatch ? (finalMatch.winner_id === finalMatch.player1_id ? finalMatch.player1_username : finalMatch.player2_username) : null;

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border/50 px-6 py-4 flex items-center justify-between bg-card/60 backdrop-blur-xl sticky top-0 z-50">
        <Link to="/tournaments" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">chess8</span>
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/tournaments"><Button variant="ghost" size="sm" className="rounded-xl">Back</Button></Link>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8 animate-reveal-up">
          <div className="flex items-center gap-3 mb-2">
            <Trophy className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-extrabold tracking-tight">{tournament.name}</h1>
          </div>
          <p className="text-sm text-muted-foreground">Created by: <span className="font-semibold text-foreground">{hostUsername}</span></p>
          <p className="text-sm text-muted-foreground">{registrations.length} players • {tournament.status}</p>

          {champion && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary/15 border border-primary/30 px-5 py-3 animate-pulse-glow">
              <Crown className="h-6 w-6 text-primary" />
              <span className="font-bold text-lg">Champion: {champion}</span>
            </div>
          )}
        </div>

        {/* Lobby state - Host can start */}
        {tournament.status === "lobby" && isHost && registrations.length >= 2 && (
          <div className="mb-8 animate-reveal-up" style={{ animationDelay: "100ms" }}>
            <Button onClick={startTournament} size="lg" className="rounded-2xl font-semibold text-lg px-8 py-6 shadow-lg shadow-primary/20">
              <Swords className="h-5 w-5 mr-2" /> Start Tournament ({registrations.length} players)
            </Button>
          </div>
        )}

        {/* Bracket visualization */}
        {sortedRounds.length > 0 ? (
          <div className="overflow-x-auto pb-8">
            <div className="flex gap-6 min-w-max">
              {sortedRounds.map(([round, roundMatches]) => (
                <div key={round} className="flex flex-col gap-4 min-w-[260px] animate-reveal-up" style={{ animationDelay: `${round * 100}ms` }}>
                  <h3 className="text-sm font-bold text-primary uppercase tracking-wider text-center mb-2">
                    {getRoundName(round)}
                  </h3>
                  <div className="flex flex-col justify-around flex-1 gap-4" style={{ paddingTop: `${(round - 1) * 40}px` }}>
                    {roundMatches.sort((a, b) => (a.bracket_position ?? 0) - (b.bracket_position ?? 0)).map(m => {
                      const isMyMatch = user && (m.player1_id === user.id || m.player2_id === user.id);
                      const canPlay = isMyMatch && m.status === "pending";
                      const isActive = m.status === "active";
                      const isCompleted = m.status === "completed";
                      const isBye = m.player1_id === m.player2_id;

                      return (
                        <div
                          key={m.id}
                          className={`rounded-2xl border p-4 backdrop-blur-xl shadow-lg transition-all ${
                            isActive ? "border-primary/60 bg-primary/5 shadow-primary/10 ring-1 ring-primary/30" :
                            isCompleted ? "border-border/40 bg-card/50" :
                            "border-border/50 bg-card/70"
                          }`}
                        >
                          {isBye ? (
                            <div className="text-center text-sm text-muted-foreground py-2">
                              <span className="font-semibold text-foreground">{m.player1_username}</span> — Bye
                            </div>
                          ) : (
                            <>
                              <div className="space-y-2 mb-3">
                                <div className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                                  m.winner_id === m.player1_id ? "bg-primary/15 font-bold" : "bg-secondary/40"
                                }`}>
                                  <span>{m.player1_username}</span>
                                  {m.winner_id === m.player1_id && <Trophy className="h-3.5 w-3.5 text-primary" />}
                                </div>
                                <div className="text-center text-xs text-muted-foreground font-semibold">VS</div>
                                <div className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                                  m.winner_id === m.player2_id ? "bg-primary/15 font-bold" : "bg-secondary/40"
                                }`}>
                                  <span>{m.player2_username}</span>
                                  {m.winner_id === m.player2_id && <Trophy className="h-3.5 w-3.5 text-primary" />}
                                </div>
                              </div>

                              <div className="flex gap-2 flex-wrap">
                                {canPlay && (
                                  <Button size="sm" className="flex-1 rounded-xl font-semibold" onClick={() => handlePlayMatch(m)}>
                                    <Swords className="h-3.5 w-3.5 mr-1" /> Play
                                  </Button>
                                )}
                                {isActive && m.match_id && (
                                  <Button size="sm" variant="outline" className="flex-1 rounded-xl" onClick={() => spectateMatch(m.match_id!)}>
                                    <Eye className="h-3.5 w-3.5 mr-1" /> {isMyMatch ? "Resume" : "Watch"}
                                  </Button>
                                )}
                                {isCompleted && isHost && (
                                  <Button size="sm" variant="ghost" className="rounded-xl text-destructive" onClick={() => handleCancelResult(m)}>
                                    <XCircle className="h-3.5 w-3.5 mr-1" /> Override
                                  </Button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : tournament.status === "lobby" ? (
          <div className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-8 text-center text-muted-foreground shadow-lg">
            Waiting for the host to start the tournament…
          </div>
        ) : null}

        {/* Player list */}
        <div className="mt-8 rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-6 shadow-lg animate-reveal-up" style={{ animationDelay: "200ms" }}>
          <h3 className="font-semibold mb-4 text-lg">Participants ({registrations.length})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {registrations.sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99)).map(r => (
              <div key={r.id} className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm ${
                r.eliminated ? "bg-destructive/10 text-muted-foreground line-through" : "bg-secondary/40"
              }`}>
                <span className="font-medium">{r.seed ? `#${r.seed} ` : ""}{r.username}</span>
                <span className="text-xs text-muted-foreground">{r.elo_rating}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
