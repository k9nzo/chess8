import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Trophy, Users, UserPlus, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Tournament {
  id: string;
  name: string;
  description: string | null;
  starts_at: string | null;
  created_at: string;
}

interface Registration {
  id: string;
  tournament_id: string;
  user_id: string;
  created_at: string;
  username?: string;
  elo_rating?: number;
}

export default function Tournaments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    const [{ data: t }, { data: r }] = await Promise.all([
      supabase.from("tournaments").select("*").order("created_at", { ascending: false }),
      supabase.from("tournament_registrations").select("*"),
    ]);
    setTournaments(t ?? []);

    // Fetch profile info for registered users
    if (r && r.length > 0) {
      const userIds = [...new Set(r.map((reg: any) => reg.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username, elo_rating")
        .in("user_id", userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) ?? []);
      const enriched = r.map((reg: any) => ({
        ...reg,
        username: profileMap.get(reg.user_id)?.username ?? "Unknown",
        elo_rating: profileMap.get(reg.user_id)?.elo_rating ?? 1000,
      }));
      setRegistrations(enriched);
    } else {
      setRegistrations([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const register = async (tournamentId: string) => {
    if (!user) {
      toast({ title: "Please log in", description: "You need to be logged in to register.", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("tournament_registrations").insert({ tournament_id: tournamentId, user_id: user.id });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Registered!", description: "You've been registered for the tournament." });
      fetchData();
    }
  };

  const unregister = async (tournamentId: string) => {
    if (!user) return;
    await supabase.from("tournament_registrations").delete().eq("tournament_id", tournamentId).eq("user_id", user.id);
    toast({ title: "Unregistered", description: "You've left the tournament." });
    fetchData();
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
      <nav className="border-b border-border px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight">ChessArena</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/dashboard">
            <Button variant="ghost" size="sm">Dashboard</Button>
          </Link>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex items-center gap-3 mb-8 animate-reveal-up">
          <Trophy className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Tournaments</h1>
        </div>

        {tournaments.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
            No tournaments available yet.
          </div>
        ) : (
          <div className="space-y-6">
            {tournaments.map((t) => {
              const tournamentRegs = registrations.filter(r => r.tournament_id === t.id);
              const isRegistered = user ? tournamentRegs.some(r => r.user_id === user.id) : false;

              return (
                <div key={t.id} className="rounded-lg border border-border bg-card animate-reveal-up">
                  <div className="px-6 py-5 border-b border-border">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold">{t.name}</h2>
                        {t.description && <p className="text-sm text-muted-foreground mt-1">{t.description}</p>}
                      </div>
                      {user && (
                        isRegistered ? (
                          <Button variant="outline" size="sm" onClick={() => unregister(t.id)}>
                            <UserMinus className="h-4 w-4 mr-1" /> Leave
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => register(t.id)}>
                            <UserPlus className="h-4 w-4 mr-1" /> Register
                          </Button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                      <Users className="h-4 w-4" />
                      <span>{tournamentRegs.length} registered player{tournamentRegs.length !== 1 ? "s" : ""}</span>
                    </div>

                    {tournamentRegs.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No players registered yet. Be the first!</p>
                    ) : (
                      <div className="space-y-1.5">
                        {tournamentRegs.map((reg) => (
                          <div key={reg.id} className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2">
                            <span className="text-sm font-medium">{reg.username}</span>
                            <span className="text-xs text-muted-foreground">{reg.elo_rating} Elo</span>
                          </div>
                        ))}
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
