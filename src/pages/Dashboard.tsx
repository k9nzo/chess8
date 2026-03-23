import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Crown, LogOut, Swords, Trophy, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";

type Match = Tables<"matches">;

export default function Dashboard() {
  const { user, profile, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [matches, setMatches] = useState<Match[]>([]);
  const [finding, setFinding] = useState(false);
  const [rated, setRated] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login");
  }, [user, authLoading]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("matches")
      .select("*")
      .or(`white_player_id.eq.${user.id},black_player_id.eq.${user.id}`)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setMatches(data);
      });
  }, [user]);

  // Listen for match assignment
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("match-found")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "matches" },
        (payload) => {
          const match = payload.new as Match;
          if (match.white_player_id === user.id || match.black_player_id === user.id) {
            navigate(`/game/${match.id}`);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const findMatch = async () => {
    if (!user) return;
    setFinding(true);
    try {
      const { data: queued } = await supabase
        .from("match_queue")
        .select("*")
        .neq("user_id", user.id)
        .limit(1)
        .single();

      if (queued) {
        const colors = Math.random() > 0.5;
        const { data: match, error } = await supabase
          .from("matches")
          .insert({
            white_player_id: colors ? user.id : queued.user_id,
            black_player_id: colors ? queued.user_id : user.id,
            status: "active",
            fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
            rated,
          })
          .select()
          .single();

        await supabase.from("match_queue").delete().eq("user_id", queued.user_id);

        if (match) navigate(`/game/${match.id}`);
        if (error) throw error;
      } else {
        await supabase.from("match_queue").upsert({ user_id: user.id });
        toast({ title: "Searching for opponent…", description: "You'll be matched automatically." });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setFinding(false);
    }
  };

  const getMatchResult = (match: Match) => {
    if (!user) return "";
    if (match.result === "draw") return "Draw";
    if (match.winner_id === user.id) return "Won";
    return "Lost";
  };

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">ChessArena</span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{profile.username}</span>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10 animate-reveal-up">
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Trophy className="h-4 w-4" /> Rating
            </div>
            <div className="text-3xl font-bold tabular-nums">{profile.elo_rating}</div>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Swords className="h-4 w-4" /> Games Played
            </div>
            <div className="text-3xl font-bold tabular-nums">{profile.games_played}</div>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <TrendingUp className="h-4 w-4" /> Win Rate
            </div>
            <div className="text-3xl font-bold tabular-nums">
              {matches.length > 0
                ? `${Math.round((matches.filter(m => m.winner_id === user?.id).length / matches.length) * 100)}%`
                : "—"}
            </div>
          </div>
        </div>

        {/* Find Match */}
        <div className="mb-10 animate-reveal-up" style={{ animationDelay: "150ms" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Switch id="rated" checked={rated} onCheckedChange={setRated} />
              <Label htmlFor="rated" className="text-sm font-medium cursor-pointer">
                {rated ? "Rated Game" : "Unrated Game"}
              </Label>
            </div>
            <span className="text-xs text-muted-foreground">
              {rated ? "Elo will be updated" : "Elo won't change"}
            </span>
          </div>
          <Button
            size="lg"
            className="w-full font-semibold text-lg py-6 active:scale-[0.98] transition-transform"
            onClick={findMatch}
            disabled={finding}
          >
            <Swords className="h-5 w-5 mr-2" />
            {finding ? "Searching…" : "Find Match"}
          </Button>
        </div>

        {/* Match History */}
        <div className="animate-reveal-up" style={{ animationDelay: "300ms" }}>
          <h2 className="text-lg font-semibold mb-4">Recent Games</h2>
          {matches.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
              No games played yet. Find a match to get started!
            </div>
          ) : (
            <div className="space-y-2">
              {matches.map(match => (
                <div
                  key={match.id}
                  className="rounded-lg border border-border bg-card px-4 py-3 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground font-mono">
                      {new Date(match.created_at).toLocaleDateString()}
                    </span>
                    {match.rated === false && (
                      <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Unrated</span>
                    )}
                  </div>
                  <span
                    className={`text-sm font-semibold ${
                      getMatchResult(match) === "Won"
                        ? "text-success"
                        : getMatchResult(match) === "Lost"
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {getMatchResult(match)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
