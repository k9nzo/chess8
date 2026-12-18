import { Crown, RotateCcw, Home, Check, X, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface GameOverModalProps {
  open: boolean;
  result: string | null;
  winnerId: string | null;
  userId: string | null;
  whiteUsername: string;
  blackUsername: string;
  whiteElo: number;
  blackElo: number;
  onRematch: () => void;
  onDashboard: () => void;
  rematchRequestedBy?: string | null;
  onAcceptRematch?: () => void;
  onDeclineRematch?: () => void;
  isSpectator?: boolean;
  tournamentId?: string | null;
  rematchBusy?: boolean;
}

export default function GameOverModal({
  open, result, winnerId, userId, whiteUsername, blackUsername, whiteElo, blackElo,
  onRematch, onDashboard, rematchRequestedBy, onAcceptRematch, onDeclineRematch, isSpectator, tournamentId, rematchBusy,
}: GameOverModalProps) {
  const navigate = useNavigate();
  const isDraw = result === "draw";
  const isWinner = winnerId === userId;

  let title = "Game Over";
  let description = "";

  if (isDraw) {
    title = "Draw!";
    description = "The game ended in a draw.";
  } else if (result === "white" || result === "white_timeout") {
    title = `${whiteUsername} Wins!`;
    description = result === "white_timeout" ? "Black ran out of time." : "White wins by checkmate.";
  } else if (result === "black" || result === "black_timeout") {
    title = `${blackUsername} Wins!`;
    description = result === "black_timeout" ? "White ran out of time." : "Black wins by checkmate.";
  } else if (result === "resigned" || result === "resignation") {
    title = isWinner ? "You Won!" : "You Lost!";
    description = "Game ended by resignation.";
  } else if (result) {
    title = isWinner ? "You Won!" : "You Lost!";
    description = "Game completed.";
  }

  const iRequested = !!rematchRequestedBy && rematchRequestedBy === userId;
  const opponentRequested = !!rematchRequestedBy && rematchRequestedBy !== userId;

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="max-w-md rounded-3xl border-border/50 bg-card/95 backdrop-blur-2xl shadow-2xl">
        <AlertDialogHeader className="items-center text-center">
          <div className={`mx-auto mb-3 rounded-2xl p-4 ${isDraw ? "bg-muted" : isWinner ? "bg-primary/15" : "bg-destructive/15"}`}>
            <Crown className={`h-10 w-10 ${isDraw ? "text-muted-foreground" : isWinner ? "text-primary" : "text-destructive"}`} />
          </div>
          <AlertDialogTitle className="text-2xl font-extrabold tracking-tight">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base text-muted-foreground">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="my-4 space-y-2 rounded-2xl border border-border/50 bg-secondary/20 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{whiteUsername} (White)</span>
            <span className="text-sm font-bold tabular-nums">{whiteElo} Elo</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{blackUsername} (Black)</span>
            <span className="text-sm font-bold tabular-nums">{blackElo} Elo</span>
          </div>
        </div>

        {!tournamentId && opponentRequested && !isSpectator && (
          <div className="mb-2 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-center">
            <p className="text-sm font-semibold mb-3">Opponent wants a rematch!</p>
            <div className="flex gap-2">
              <Button disabled={rematchBusy} onClick={onAcceptRematch} className="flex-1 rounded-xl">
                <Check className="h-4 w-4 mr-1.5" /> Accept
              </Button>
              <Button disabled={rematchBusy} variant="outline" onClick={onDeclineRematch} className="flex-1 rounded-xl">
                <X className="h-4 w-4 mr-1.5" /> Decline
              </Button>
            </div>
          </div>
        )}

        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          {!tournamentId && !isSpectator && (
            iRequested ? (
              <Button disabled className="w-full font-semibold rounded-xl">
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Waiting for opponent…
              </Button>
            ) : !opponentRequested ? (
              <Button onClick={onRematch} className="w-full font-semibold rounded-xl">
                <RotateCcw className="h-4 w-4 mr-2" /> Request Rematch
              </Button>
            ) : null
          )}
          {tournamentId ? (
            <Button onClick={() => navigate(`/tournament/${tournamentId}`)} className="w-full rounded-xl">
              <Home className="h-4 w-4 mr-2" /> Return to Bracket
            </Button>
          ) : (
            <Button variant="outline" onClick={onDashboard} className="w-full rounded-xl">
              <Home className="h-4 w-4 mr-2" /> Return to Dashboard
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
