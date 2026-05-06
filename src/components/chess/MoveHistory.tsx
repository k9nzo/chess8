import { ScrollArea } from "@/components/ui/scroll-area";
import { useEffect, useRef } from "react";

interface MoveHistoryProps {
  moves: string[];
}

export default function MoveHistory({ moves }: MoveHistoryProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const pairs: [string, string | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push([moves[i], moves[i + 1]]);
  }

  useEffect(() => {
    // Scroll only the internal container — never the page.
    const el = viewportRef.current;
    if (!el) return;
    // ScrollArea viewport is a child with [data-radix-scroll-area-viewport]
    const viewport = el.querySelector<HTMLDivElement>("[data-radix-scroll-area-viewport]") ?? el;
    viewport.scrollTop = viewport.scrollHeight;
  }, [moves.length]);

  return (
    <div className="rounded-2xl border border-border/50 bg-card/70 backdrop-blur-xl flex flex-col h-full shadow-lg">
      <div className="px-4 py-3 border-b border-border/50">
        <h3 className="text-sm font-semibold">Moves</h3>
      </div>
      <ScrollArea className="flex-1 px-4 py-2">
        {pairs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No moves yet</p>
        ) : (
          <div className="space-y-0.5">
            {pairs.map(([white, black], i) => (
              <div key={i} className="flex items-center text-sm font-mono rounded-lg hover:bg-secondary/40 px-1 py-0.5 transition-colors">
                <span className="w-8 text-muted-foreground text-right mr-3">{i + 1}.</span>
                <span className="w-16 font-medium">{white}</span>
                <span className="w-16 text-muted-foreground">{black ?? ""}</span>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
