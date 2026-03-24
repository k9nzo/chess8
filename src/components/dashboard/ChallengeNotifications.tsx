import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Challenge {
  id: string;
  challenger_id: string;
  challenged_id: string;
  status: string;
  challenger_username?: string;
}

interface Props {
  userId: string;
}

export default function ChallengeNotifications({ userId }: Props) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  useEffect(() => {
    // Fetch existing pending challenges
    const fetchPending = async () => {
      const { data } = await supabase
        .from("game_challenges")
        .select("*")
        .eq("challenged_id", userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1);

      if (data && data.length > 0) {
        const c = data[0];
        const { data: profile } = await supabase
          .from("profiles")
          .select("username")
          .eq("user_id", c.challenger_id)
          .single();
        setChallenge({ ...c, challenger_username: profile?.username ?? "Unknown" });
      }
    };
    fetchPending();

    // Listen for new challenges
    const channel = supabase
      .channel("challenges-incoming")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "game_challenges" },
        async (payload) => {
          const c = payload.new as any;
          if (c.challenged_id === userId && c.status === "pending") {
            const { data: profile } = await supabase
              .from("profiles")
              .select("username")
              .eq("user_id", c.challenger_id)
              .single();
            setChallenge({ ...c, challenger_username: profile?.username ?? "Unknown" });
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const acceptChallenge = async () => {
    if (!challenge) return;
    const colors = Math.random() > 0.5;
    const { data: match, error } = await supabase
      .from("matches")
      .insert({
        white_player_id: colors ? userId : challenge.challenger_id,
        black_player_id: colors ? challenge.challenger_id : userId,
        status: "active",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        rated: true,
      })
      .select()
      .single();

    if (match) {
      await supabase
        .from("game_challenges")
        .update({ status: "accepted", match_id: match.id })
        .eq("id", challenge.id);
      setChallenge(null);
      navigate(`/game/${match.id}`);
    }
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const declineChallenge = async () => {
    if (!challenge) return;
    await supabase.from("game_challenges").update({ status: "declined" }).eq("id", challenge.id);
    setChallenge(null);
  };

  if (!challenge) return null;

  return (
    <AlertDialog open={!!challenge}>
      <AlertDialogContent className="max-w-sm border-border bg-card">
        <AlertDialogHeader className="items-center text-center">
          <Swords className="h-10 w-10 text-primary mb-2" />
          <AlertDialogTitle>Game Challenge!</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-semibold text-foreground">{challenge.challenger_username}</span> has challenged you to a game.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={acceptChallenge} className="w-full font-semibold">Accept</Button>
          <Button variant="outline" onClick={declineChallenge} className="w-full">Decline</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
