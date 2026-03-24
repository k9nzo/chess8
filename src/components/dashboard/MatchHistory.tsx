import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Match = Tables<"matches">;

interface EnrichedMatch extends Match {
  opponent_username: string;
}

interface Props {
  userId: string;
}

export default function MatchHistory({ userId }: Props) {
  const [matches, setMatches] = useState<EnrichedMatch[]>([]);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("matches")
        .select("*")
        .or(`white_player_id.eq.${userId},black_player_id.eq.${userId}`)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(20);

      if (!data || data.length === 0) { setMatches([]); return; }

      const opponentIds = [...new Set(data.map(m =>
        m.white_player_id === userId ? m.black_player_id : m.white_player_id
      ))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username")
        .in("user_id", opponentIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) ?? []);

      setMatches(data.map(m => ({
        ...m,
        opponent_username: profileMap.get(
          m.white_player_id === userId ? m.black_player_id : m.white_player_id
        ) ?? "Unknown",
      })));
    };
    fetch();
  }, [userId]);

  const getResult = (m: Match) => {
    if (m.result === "draw") return "Draw";
    if (m.winner_id === userId) return "Won";
    return "Lost";
  };

  const getResultColor = (r: string) => {
    if (r === "Won") return "text-primary";
    if (r === "Lost") return "text-destructive";
    return "text-muted-foreground";
  };

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">Recent Games</h2>
      {matches.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
          No games played yet. Find a match to get started!
        </div>
      ) : (
        <div className="space-y-2">
          {matches.map(match => {
            const result = getResult(match);
            return (
              <div
                key={match.id}
                className="rounded-lg border border-border bg-card px-4 py-3 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">vs {match.opponent_username}</span>
                  {match.rated === false && (
                    <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Unrated</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground font-mono">
                    {new Date(match.created_at).toLocaleDateString()}{" "}
                    {new Date(match.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className={`text-sm font-semibold ${getResultColor(result)}`}>
                    {result}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
