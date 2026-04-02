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
  const isLowTime = timeRemaining < 30;

  return (
    <div className={`flex items-center justify-between rounded-2xl border px-4 py-3 transition-all duration-300 ${
      isActive
        ? "border-primary/50 bg-primary/5 shadow-md shadow-primary/10 backdrop-blur-xl"
        : "border-border/50 bg-card/60 backdrop-blur-sm"
    }`}>
      <div className="flex items-center gap-3">
        <div className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold shadow-sm ${
          color === "white"
            ? "bg-foreground text-background"
            : "bg-muted text-foreground"
        }`}>
          {username[0]?.toUpperCase() ?? <User className="h-4 w-4" />}
        </div>
        <div>
          <div className="font-semibold text-sm">{username}</div>
          <div className="text-xs text-muted-foreground">{elo} Elo</div>
        </div>
      </div>
      <div className={`flex items-center gap-1.5 font-mono text-lg tabular-nums font-semibold px-3 py-1 rounded-xl transition-colors ${
        isActive && isLowTime
          ? "text-destructive bg-destructive/10 animate-pulse"
          : isActive
            ? "text-foreground bg-secondary/50"
            : "text-muted-foreground"
      }`}>
        <Clock className="h-4 w-4" />
        {formatTime(timeRemaining)}
      </div>
    </div>
  );
}
