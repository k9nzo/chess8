import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Crown, Trophy, Users, UserPlus, UserMinus, Plus, Copy, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Tournament {
  id: string;
  name: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  join_code: string | null;
  host_id: string | null;
  status: string;
}

interface Registration {
  id: string;
  tournament_id: string;
  user_id: string;
  username?: string;
  elo_rating?: number;
}

interface TournamentMatch {
  id: string;
  tournament_id: string;
  round: number;
  player1_id: string;
  player2_id: string;
  winner_id: string | null;
  status: string;
  match_id: string | null;
  player1_username?: string;
  player2_username?: string;
  winner_username?: string;
}

function generateJoinCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

export default function Tournaments() {
  const { user, isGuest } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [tournamentMatches, setTournamentMatches] = useState<TournamentMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDurationDays, setNewDurationDays] = useState(7);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchData = async () => {
    const [{ data: t }, { data: r }, { data: tm }] = await Promise.all([
      supabase.from("tournaments").select("*").order("created_at", { ascending: false }),
      supabase.from("tournament_registrations").select("*"),
      supabase.from("tournament_matches").select("*").order("round", { ascending: true }),
    ]);
    setTournaments((t as Tournament[]) ?? []);

    if (r && r.length > 0) {
      const userIds = [...new Set(r.map((reg: any) => reg.user_id))];
      const { data: profiles } = await supabase
        .from("profiles").select("user_id, username, elo_rating").in("user_id", userIds);
      const pm = new Map(profiles?.map(p => [p.user_id, p]) ?? []);
      setRegistrations(r.map((reg: any) => ({
        ...reg,
        username: pm.get(reg.user_id)?.username ?? "Unknown",
        elo_rating: pm.get(reg.user_id)?.elo_rating ?? 1000,
      })));
    } else {
      setRegistrations([]);
    }

    if (tm && tm.length > 0) {
      const ids = [...new Set(tm.flatMap((m: any) => [m.player1_id, m.player2_id, m.winner_id].filter(Boolean)))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, username").in("user_id", ids);
      const pm = new Map(profiles?.map(p => [p.user_id, p.username]) ?? []);
      setTournamentMatches(tm.map((m: any) => ({
        ...m,
        player1_username: pm.get(m.player1_id) ?? "Unknown",
        player2_username: pm.get(m.player2_id) ?? "Unknown",
        winner_username: m.winner_id ? pm.get(m.winner_id) ?? "Unknown" : null,
      })));
    } else {
      setTournamentMatches([]);
    }

    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const createTournament = async () => {
    if (!user || !newName.trim()) return;
    setCreating(true);
    const code = generateJoinCode();
    const days = Math.min(Math.max(newDurationDays, 1), 30);
    const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from("tournaments").insert({
      name: newName.trim(),
      description: newDesc.trim() || null,
      join_code: code,
      host_id: user.id,
      status: "lobby",
      ends_at: endsAt,
    } as any);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Tournament created!", description: `Join code: ${code}` });
      setNewName(""); setNewDesc(""); setNewDurationDays(7);
    }
    setCreating(false);
    fetchData();
  };

  const joinByCode = async () => {
    if (!user || !joinCodeInput.trim()) return;
    const { data: t } = await supabase
      .from("tournaments").select("id").eq("join_code", joinCodeInput.trim().toUpperCase()).single();
    if (!t) { toast({ title: "Not found", description: "Invalid join code.", variant: "destructive" }); return; }
    const { error } = await supabase.from("tournament_registrations").insert({ tournament_id: t.id, user_id: user.id });
    if (error) {
      toast({ title: "Error", description: error.message.includes("duplicate") ? "Already registered" : error.message, variant: "destructive" });
    } else {
      toast({ title: "Joined!" }); setJoinCodeInput(""); fetchData();
    }
  };

  const register = async (tid: string) => {
    if (!user) return;
    const { error } = await supabase.from("tournament_registrations").insert({ tournament_id: tid, user_id: user.id });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Registered!" }); fetchData(); }
  };

  const unregister = async (tid: string) => {
    if (!user) return;
    await supabase.from("tournament_registrations").delete().eq("tournament_id", tid).eq("user_id", user.id);
    toast({ title: "Left tournament." }); fetchData();
  };

  const pairPlayers = async (tournamentId: string, p1: string, p2: string, round: number) => {
    if (!user) return;
    const colors = Math.random() > 0.5;
    const { data: match } = await supabase.from("matches").insert({
      white_player_id: colors ? p1 : p2,
      black_player_id: colors ? p2 : p1,
      status: "active",
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      rated: false,
    }).select().single();
    if (match) {
      await supabase.from("tournament_matches").insert({
        tournament_id: tournamentId, match_id: match.id, round,
        player1_id: p1, player2_id: p2, status: "active",
      } as any);
      toast({ title: "Match created!" }); fetchData();
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "Copied!", description: `Join code ${code} copied.` });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border/50 px-6 py-4 flex items-center justify-between bg-card/60 backdrop-blur-xl">
        <Link to="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight">chess8</span>
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/dashboard"><Button variant="ghost" size="sm" className="rounded-xl">Dashboard</Button></Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <div className="flex items-center gap-3 mb-8 animate-reveal-up">
          <Trophy className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Tournaments</h1>
        </div>

        {user && !isGuest && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10 animate-reveal-up" style={{ animationDelay: "100ms" }}>
            <div className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-5 space-y-3 shadow-lg">
              <h3 className="font-semibold flex items-center gap-2"><Plus className="h-4 w-4" /> Host a Tournament</h3>
              <div>
                <Label className="text-xs text-muted-foreground">Name</Label>
                <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Tournament name" className="rounded-xl" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Description (optional)</Label>
                <Input value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Description" className="rounded-xl" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Duration (max 1 month)</Label>
                <select
                  value={newDurationDays}
                  onChange={e => setNewDurationDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm h-10"
                >
                  <option value={1}>1 day</option>
                  <option value={3}>3 days</option>
                  <option value={7}>1 week (default)</option>
                  <option value={14}>2 weeks</option>
                  <option value={30}>1 month</option>
                </select>
              </div>
              <Button onClick={createTournament} disabled={creating || !newName.trim()} className="w-full rounded-xl">
                Create Tournament
              </Button>
            </div>

            <div className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-5 space-y-3 shadow-lg">
              <h3 className="font-semibold">Join by Code</h3>
              <Input value={joinCodeInput} onChange={e => setJoinCodeInput(e.target.value.toUpperCase())} placeholder="Enter 6-character code" maxLength={6} className="font-mono text-center text-lg tracking-widest rounded-xl" />
              <Button onClick={joinByCode} disabled={joinCodeInput.length !== 6} className="w-full rounded-xl" variant="outline">
                Join Tournament
              </Button>
            </div>
          </div>
        )}
        {user && isGuest && (
          <div className="mb-10 rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-5 text-center text-muted-foreground shadow-lg animate-reveal-up">
            <p className="text-sm">Guests can spectate tournaments but cannot join or host. <Link to="/register" className="text-primary hover:underline font-medium">Create an account</Link> to participate.</p>
          </div>
        )}

        {tournaments.length === 0 ? (
          <div className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl p-8 text-center text-muted-foreground shadow-lg">
            No tournaments yet. Host one above!
          </div>
        ) : (
          <div className="space-y-6">
            {tournaments.map((t) => {
              const tRegs = registrations.filter(r => r.tournament_id === t.id);
              const isRegistered = user ? tRegs.some(r => r.user_id === user.id) : false;
              const isHost = user?.id === t.host_id;
              const tMatches = tournamentMatches.filter(m => m.tournament_id === t.id);
              const maxRound = tMatches.length > 0 ? Math.max(...tMatches.map(m => m.round)) : 0;

              return (
                <div key={t.id} className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl shadow-lg animate-reveal-up">
                  <div className="px-6 py-5 border-b border-border/50">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h2 className="text-xl font-bold">{t.name}</h2>
                        {t.description && <p className="text-sm text-muted-foreground mt-1">{t.description}</p>}
                        <p className="text-xs text-muted-foreground mt-1">Created by: <span className="font-semibold text-foreground">{(() => {
                          const hostReg = registrations.find(r => r.user_id === t.host_id);
                          return hostReg?.username ?? "Host";
                        })()}</span></p>
                        {t.ends_at && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(t.ends_at).getTime() < Date.now()
                              ? <span className="font-semibold text-destructive">Ended</span>
                              : <>Ends <span className="font-semibold text-foreground">{new Date(t.ends_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span></>
                            }
                          </p>
                        )}
                        {t.join_code && (
                          <button onClick={() => copyCode(t.join_code!)} className="flex items-center gap-1 mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                            <Copy className="h-3 w-3" /> Code: <span className="font-mono font-bold">{t.join_code}</span>
                          </button>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {t.status === "active" && (
                          <Button size="sm" variant="outline" onClick={() => navigate(`/tournament/${t.id}`)} className="rounded-xl">
                            <Trophy className="h-4 w-4 mr-1" /> View Bracket
                          </Button>
                        )}
                        {user && !isHost && !isGuest && (
                          isRegistered ? (
                            <Button variant="outline" size="sm" onClick={() => unregister(t.id)} className="rounded-xl">
                              <UserMinus className="h-4 w-4 mr-1" /> Leave
                            </Button>
                          ) : (
                            <Button size="sm" onClick={() => register(t.id)} className="rounded-xl">
                              <UserPlus className="h-4 w-4 mr-1" /> Join
                            </Button>
                          )
                        )}
                        {isHost && <span className="text-xs bg-primary/20 text-primary px-2.5 py-1 rounded-full font-semibold">Host</span>}
                        {isHost && t.status === "lobby" && tRegs.length >= 2 && (
                          <Button size="sm" onClick={() => navigate(`/tournament/${t.id}`)} className="rounded-xl">
                            <Swords className="h-4 w-4 mr-1" /> Start
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 space-y-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{tRegs.length} player{tRegs.length !== 1 ? "s" : ""}</span>
                    </div>

                    {tRegs.length > 0 && (
                      <div className="space-y-1.5">
                        {tRegs.map((reg) => (
                          <div key={reg.id} className="flex items-center justify-between rounded-xl bg-secondary/50 px-3 py-2">
                            <div>
                              <span className="text-sm font-medium">{reg.username}</span>
                              <span className="text-xs text-muted-foreground ml-2">{reg.elo_rating} Elo</span>
                            </div>
                            {isHost && user && reg.user_id !== user.id && (
                              <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => {
                                const unpaired = tRegs.find(r => r.user_id !== reg.user_id && r.user_id !== user.id);
                                if (unpaired) { pairPlayers(t.id, reg.user_id, unpaired.user_id, maxRound + 1); }
                                else { toast({ title: "Need at least 2 other players to pair" }); }
                              }}>
                                <Swords className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {tMatches.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold text-muted-foreground mb-2">Tournament Matches</h3>
                        <div className="space-y-1.5">
                          {tMatches.map(m => (
                            <div key={m.id} className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 text-sm">
                              <span>R{m.round}: {m.player1_username} vs {m.player2_username}</span>
                              <span className={`font-semibold ${m.winner_username ? "text-primary" : "text-muted-foreground"}`}>
                                {m.winner_username ? `Winner: ${m.winner_username}` : m.status === "active" ? "In Progress" : "Pending"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
