import { ScrollArea } from "@/components/ui/scroll-area";

interface MoveHistoryProps {
  moves: string[];
}

export default function MoveHistory({ moves }: MoveHistoryProps) {
  const pairs: [string, string | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push([moves[i], moves[i + 1]]);
  }

  return (
    <div className="rounded-lg border border-border bg-card flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold">Moves</h3>
      </div>
      <ScrollArea className="flex-1 px-4 py-2">
        {pairs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No moves yet</p>
        ) : (
          <div className="space-y-0.5">
            {pairs.map(([white, black], i) => (
              <div key={i} className="flex items-center text-sm font-mono">
                <span className="w-8 text-muted-foreground text-right mr-3">{i + 1}.</span>
                <span className="w-16">{white}</span>
                <span className="w-16 text-muted-foreground">{black ?? ""}</span>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
