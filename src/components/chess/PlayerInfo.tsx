import { User, Clock } from "lucide-react";

interface PlayerInfoProps {
  username: string;
  elo: number;
  timeRemaining: number;
  isActive: boolean;
  color: "white" | "black";
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function PlayerInfo({ username, elo, timeRemaining, isActive, color }: PlayerInfoProps) {
  return (
    <div className={`flex items-center justify-between rounded-lg border px-4 py-3 transition-colors ${
      isActive ? "border-primary bg-secondary" : "border-border bg-card"
    }`}>
      <div className="flex items-center gap-3">
        <div className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold ${
          color === "white" ? "bg-foreground text-background" : "bg-muted text-foreground"
        }`}>
          {username[0]?.toUpperCase() ?? <User className="h-4 w-4" />}
        </div>
        <div>
          <div className="font-semibold text-sm">{username}</div>
          <div className="text-xs text-muted-foreground">{elo} Elo</div>
        </div>
      </div>
      <div className={`flex items-center gap-1.5 font-mono text-lg tabular-nums font-semibold ${
        isActive && timeRemaining < 30 ? "text-destructive" : ""
      }`}>
        <Clock className="h-4 w-4 text-muted-foreground" />
        {formatTime(timeRemaining)}
      </div>
    </div>
  );
}
