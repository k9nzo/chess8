import { useEffect, useState } from "react";
import { Search, UserPlus, Swords, Check, X, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

interface Friend {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  friend_user_id: string;
  username: string;
  elo_rating: number;
}

interface Props {
  userId: string;
}

export default function FriendsSection({ userId }: Props) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<Friend[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ user_id: string; username: string; elo_rating: number }[]>([]);
  const [searching, setSearching] = useState(false);

  const fetchFriends = async () => {
    const { data: rows } = await supabase
      .from("friends")
      .select("*")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    if (!rows) return;

    const friendUserIds = rows.map(r => r.requester_id === userId ? r.addressee_id : r.requester_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, username, elo_rating")
      .in("user_id", friendUserIds);

    const profileMap = new Map(profiles?.map(p => [p.user_id, p]) ?? []);

    const enriched = rows.map(r => {
      const friendId = r.requester_id === userId ? r.addressee_id : r.requester_id;
      const profile = profileMap.get(friendId);
      return {
        ...r,
        friend_user_id: friendId,
        username: profile?.username ?? "Unknown",
        elo_rating: profile?.elo_rating ?? 1000,
      };
    });

    setFriends(enriched.filter(f => f.status === "accepted"));
    setPendingIncoming(enriched.filter(f => f.status === "pending" && f.addressee_id === userId));
  };

  useEffect(() => { fetchFriends(); }, [userId]);

  // Realtime for friend updates
  useEffect(() => {
    const channel = supabase
      .channel("friends-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "friends" }, () => {
        fetchFriends();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const searchUsers = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    const { data } = await supabase
      .from("profiles")
      .select("user_id, username, elo_rating")
      .ilike("username", `%${searchQuery}%`)
      .neq("user_id", userId)
      .limit(5);
    setSearchResults(data ?? []);
    setSearching(false);
  };

  const sendFriendRequest = async (targetId: string) => {
    const { error } = await supabase.from("friends").insert({
      requester_id: userId,
      addressee_id: targetId,
    });
    if (error) {
      toast({ title: "Error", description: error.message.includes("duplicate") ? "Request already sent" : error.message, variant: "destructive" });
    } else {
      toast({ title: "Friend request sent!" });
      setSearchResults(prev => prev.filter(u => u.user_id !== targetId));
      fetchFriends();
    }
  };

  const respondToRequest = async (friendshipId: string, accept: boolean) => {
    if (accept) {
      await supabase.from("friends").update({ status: "accepted" }).eq("id", friendshipId);
      toast({ title: "Friend request accepted!" });
    } else {
      await supabase.from("friends").delete().eq("id", friendshipId);
      toast({ title: "Request declined." });
    }
    fetchFriends();
  };

  const challengeFriend = async (friendUserId: string) => {
    const { error } = await supabase.from("game_challenges").insert({
      challenger_id: userId,
      challenged_id: friendUserId,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Challenge sent!", description: "Waiting for your friend to accept." });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Users className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Friends</h2>
      </div>

      {/* Search */}
      <div className="flex gap-2">
        <Input
          placeholder="Search by username…"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          onKeyDown={e => e.key === "Enter" && searchUsers()}
          className="flex-1"
        />
        <Button size="sm" onClick={searchUsers} disabled={searching}>
          <Search className="h-4 w-4" />
        </Button>
      </div>

      {searchResults.length > 0 && (
        <div className="space-y-1 rounded-lg border border-border bg-card p-3">
          {searchResults.map(u => (
            <div key={u.user_id} className="flex items-center justify-between py-1.5">
              <div>
                <span className="text-sm font-medium">{u.username}</span>
                <span className="text-xs text-muted-foreground ml-2">{u.elo_rating} Elo</span>
              </div>
              <Button size="sm" variant="outline" onClick={() => sendFriendRequest(u.user_id)}>
                <UserPlus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Pending Requests */}
      {pendingIncoming.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pending Requests</p>
          {pendingIncoming.map(f => (
            <div key={f.id} className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2">
              <span className="text-sm font-medium">{f.username}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => respondToRequest(f.id, true)}>
                  <Check className="h-4 w-4 text-primary" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => respondToRequest(f.id, false)}>
                  <X className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Friends List */}
      {friends.length === 0 ? (
        <p className="text-sm text-muted-foreground">No friends yet. Search and add players above!</p>
      ) : (
        <div className="space-y-1">
          {friends.map(f => (
            <div key={f.id} className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2">
              <div>
                <span className="text-sm font-medium">{f.username}</span>
                <span className="text-xs text-muted-foreground ml-2">{f.elo_rating} Elo</span>
              </div>
              <Button size="sm" variant="outline" onClick={() => challengeFriend(f.friend_user_id)}>
                <Swords className="h-3.5 w-3.5 mr-1" /> Challenge
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
