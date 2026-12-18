import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Crown, LogOut, Swords, Trophy, TrendingUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";
import FriendsSection from "@/components/dashboard/FriendsSection";
import ChallengeNotifications from "@/components/dashboard/ChallengeNotifications";
import MatchHistory from "@/components/dashboard/MatchHistory";

export default function Dashboard() {
  const { user, profile, signOut, loading: authLoading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [finding, setFinding] = useState(false);
  const [rated, setRated] = useState(true);
  const [stats, setStats] = useState({ gamesPlayed: 0, wins: 0 });

  useEffect(() => {
    if (!authLoading && !user) navigate("/login");
  }, [user, authLoading]);

  useEffect(() => {
    if (!user) return;
    refreshProfile();
    const fetchStats = async () => {
      const [games, wins] = await Promise.all([
        supabase.from("matches").select("id", { count: "exact", head: true }).eq("status", "completed").or(`white_player_id.eq.${user.id},black_player_id.eq.${user.id}`),
        supabase.from("matches").select("id", { count: "exact", head: true }).eq("status", "completed").eq("winner_id", user.id),
      ]);
      if (!games.error && !wins.error) setStats({ gamesPlayed: games.count ?? 0, wins: wins.count ?? 0 });
    };
    fetchStats();
  }, [user]);

  useEffect(() => {
    if (!user || !finding) return;
    const heartbeat = setInterval(async () => {
      await supabase
        .from("match_queue")
        .update({ last_seen_at: new Date().toISOString(), is_online: true })
        .eq("user_id", user.id);
    }, 15000);
    const markOffline = async () => {
      await supabase.from("match_queue").delete().eq("user_id", user.id);
    };
    window.addEventListener("beforeunload", markOffline);
    return () => {
      clearInterval(heartbeat);
      window.removeEventListener("beforeunload", markOffline);
      markOffline();
    };
  }, [user, finding]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("match-found")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "matches" },
        (payload) => {
          const match = payload.new as Tables<"matches">;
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
      const thirtySecondsAgo = new Date(Date.now() - 30000).toISOString();
      const { data: queued } = await supabase
        .from("match_queue")
        .select("*")
        .neq("user_id", user.id)
        .eq("is_online", true)
        .gte("last_seen_at", thirtySecondsAgo)
        .limit(1)
        .maybeSingle();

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
        const { error } = await supabase.from("match_queue").upsert({ user_id: user.id, is_online: true, last_seen_at: new Date().toISOString() });
        if (error) throw error;
        toast({ title: "Searching for opponent…", description: "You'll be matched automatically." });
      }
    } catch (err: any) {
      setFinding(false);
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const cancelSearch = async () => {
    if (!user) return;
    const { error } = await supabase.from("match_queue").delete().eq("user_id", user.id);
    if (error) { toast({ title: "Could not cancel search", description: error.message, variant: "destructive" }); return; }
    setFinding(false);
    toast({ title: "Search cancelled" });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  if (authLoading || !profile || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading…</div>
      </div>
    );
  }

  const winRate = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

  return (
    <div className="site-shell min-h-screen">
      <ChallengeNotifications userId={user.id} />

      <nav className="site-nav">
        <Link to="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">chess8</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-3">
          <Link to="/tournaments">
            <Button variant="ghost" size="sm" className="rounded-xl">Tournaments</Button>
          </Link>
          <ThemeToggle />
          <span className="hidden text-sm text-muted-foreground sm:inline">{profile.username}</span>
          <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Log out" title="Logout" className="rounded-xl">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <div className="lobby-welcome"><div><p className="eyebrow">YOUR CHESS CLUB</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome back, {profile.username}.</h1><p className="mt-2 text-sm text-muted-foreground">A fresh board. A new challenge. Your next move.</p></div><Button asChild variant="outline" className="rounded-xl"><Link to="/tournaments"><Trophy className="mr-2 h-4 w-4" />Explore tournaments</Link></Button></div>
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-10 animate-reveal-up">
          <div className="rounded-2xl border border-border/50 bg-card/70 p-3 sm:p-5 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground text-[11px] sm:text-sm mb-1">
              <Trophy className="h-4 w-4" /> Rating
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">{profile.elo_rating}</div>
          </div>
          <div className="rounded-2xl border border-border/50 bg-card/70 p-3 sm:p-5 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground text-[11px] sm:text-sm mb-1">
              <Swords className="h-4 w-4" /> Games Played
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">{stats.gamesPlayed}</div>
          </div>
          <div className="rounded-2xl border border-border/50 bg-card/70 p-3 sm:p-5 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground text-[11px] sm:text-sm mb-1">
              <TrendingUp className="h-4 w-4" /> Win Rate
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">{stats.gamesPlayed > 0 ? `${winRate}%` : "—"}</div>
          </div>
        </div>

        {/* Find Match */}
        <div className="mb-10 rounded-2xl border border-border/60 bg-card/70 p-5 animate-reveal-up" style={{ animationDelay: "150ms" }}>
          <h2 className="mb-1 text-xl font-semibold tracking-tight">Ready when you are.</h2><p className="mb-5 text-sm text-muted-foreground">Find a live opponent and let the game begin.</p>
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
          <AnimatePresence mode="wait" initial={false}>
            {!finding ? (
              <motion.div
                key="find"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.12 }}
              >
                <Button
                  size="lg"
                  className="w-full font-semibold text-lg py-6 active:scale-[0.98] transition-transform rounded-2xl shadow-lg shadow-primary/20"
                  onClick={findMatch}
                >
                  <Swords className="h-5 w-5 mr-2" />
                  Find Match
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="searching"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.12 }}
                className="flex gap-2"
              >
                <Button
                  size="lg"
                  className="flex-1 font-semibold text-lg py-6 rounded-2xl shadow-lg shadow-primary/20"
                  disabled
                >
                  <Swords className="h-5 w-5 mr-2 animate-spin" />
                  Searching…
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="font-semibold text-lg py-6 rounded-2xl"
                  onClick={cancelSearch}
                >
                  Cancel
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="animate-reveal-up" style={{ animationDelay: "300ms" }}>
            <MatchHistory userId={user.id} />
          </div>
          <div className="animate-reveal-up" style={{ animationDelay: "450ms" }}>
            <FriendsSection userId={user.id} />
          </div>
        </div>
      </div>
    </div>
  );
}
