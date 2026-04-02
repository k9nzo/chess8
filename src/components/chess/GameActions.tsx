import { Flag, Handshake, TimerReset, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface GameActionsProps {
  onResign: () => void;
  onOfferDraw: () => void;
  onAddTime: () => void;
  hasPreMove: boolean;
  onCancelPreMove: () => void;
  disabled: boolean;
}

export default function GameActions({
  onResign,
  onOfferDraw,
  onAddTime,
  hasPreMove,
  onCancelPreMove,
  disabled,
}: GameActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Resign */}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="sm" disabled={disabled} className="gap-1.5 rounded-xl border-border/50 bg-card/60 backdrop-blur-sm">
            <Flag className="h-3.5 w-3.5" /> Resign
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="rounded-2xl border-border bg-card/95 backdrop-blur-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Resign this game?</AlertDialogTitle>
            <AlertDialogDescription>This will count as a loss. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onResign} className="rounded-xl bg-destructive text-destructive-foreground">Resign</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Draw */}
      <Button variant="outline" size="sm" disabled={disabled} onClick={onOfferDraw} className="gap-1.5 rounded-xl border-border/50 bg-card/60 backdrop-blur-sm">
        <Handshake className="h-3.5 w-3.5" /> Draw
      </Button>

      {/* +30s */}
      <Button variant="outline" size="sm" disabled={disabled} onClick={onAddTime} className="gap-1.5 rounded-xl border-border/50 bg-card/60 backdrop-blur-sm">
        <TimerReset className="h-3.5 w-3.5" /> +30s
      </Button>

      {/* Cancel pre-move */}
      {hasPreMove && (
        <Button variant="outline" size="sm" onClick={onCancelPreMove} className="gap-1.5 rounded-xl border-destructive/50 text-destructive bg-card/60 backdrop-blur-sm">
          <X className="h-3.5 w-3.5" /> Cancel Pre-move
        </Button>
      )}
    </div>
  );
}
