import { Chess } from "chess.js";

interface CapturedPiecesProps {
  game: Chess;
  color: "white" | "black";
}

const PIECE_UNICODE: Record<string, string> = {
  wp: "♙", wn: "♘", wb: "♗", wr: "♖", wq: "♕",
  bp: "♟", bn: "♞", bb: "♝", br: "♜", bq: "♛",
};

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const PIECE_ORDER = ["q", "r", "b", "n", "p"];

const INITIAL_PIECES: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };

export default function CapturedPieces({ game, color }: CapturedPiecesProps) {
  // Count pieces on board
  const board = game.board();
  const onBoard: Record<string, Record<string, number>> = { w: {}, b: {} };
  for (const row of board) {
    for (const sq of row) {
      if (sq) {
        onBoard[sq.color][sq.type] = (onBoard[sq.color][sq.type] || 0) + 1;
      }
    }
  }

  // "captured by white" = black pieces missing from board
  const capturedColor = color === "white" ? "b" : "w";
  const captured: string[] = [];
  for (const piece of PIECE_ORDER) {
    const initial = INITIAL_PIECES[piece] || 0;
    const remaining = onBoard[capturedColor]?.[piece] || 0;
    const count = initial - remaining;
    for (let i = 0; i < count; i++) {
      captured.push(piece);
    }
  }

  // Material advantage
  const myMaterial = captured.reduce((sum, p) => sum + (PIECE_VALUES[p] || 0), 0);
  const opponentCapturedColor = color === "white" ? "w" : "b";
  let opponentMaterial = 0;
  for (const piece of PIECE_ORDER) {
    const initial = INITIAL_PIECES[piece] || 0;
    const remaining = onBoard[opponentCapturedColor]?.[piece] || 0;
    opponentMaterial += (initial - remaining) * (PIECE_VALUES[piece] || 0);
  }
  const advantage = myMaterial - opponentMaterial;

  if (captured.length === 0) return <div className="h-6" />;

  return (
    <div className="flex items-center gap-0.5 h-6 px-1">
      {captured.map((piece, i) => (
        <span key={i} className="text-base leading-none opacity-70">
          {PIECE_UNICODE[`${capturedColor}${piece}`]}
        </span>
      ))}
      {advantage > 0 && (
        <span className="text-xs font-semibold text-muted-foreground ml-1">+{advantage}</span>
      )}
    </div>
  );
}
