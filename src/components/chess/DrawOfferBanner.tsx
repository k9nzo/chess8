import { Button } from "@/components/ui/button";
import { Handshake } from "lucide-react";

interface DrawOfferBannerProps {
  onAccept: () => void;
  onDecline: () => void;
}

export default function DrawOfferBanner({ onAccept, onDecline }: DrawOfferBannerProps) {
  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/10 backdrop-blur-xl p-4 flex items-center justify-between gap-3 animate-reveal-up">
      <div className="flex items-center gap-2">
        <Handshake className="h-5 w-5 text-primary" />
        <span className="text-sm font-semibold">Your opponent offers a draw</span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={onDecline} className="rounded-xl">
          Decline
        </Button>
        <Button size="sm" onClick={onAccept} className="rounded-xl">
          Accept
        </Button>
      </div>
    </div>
  );
}
