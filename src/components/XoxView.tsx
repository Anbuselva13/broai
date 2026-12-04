import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { loadLocal, saveLocal, type XoxScore } from "../lib/storage";

type CellValue = "" | "X" | "O";
type GameMode = "cpu" | "two";

const WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function findWinLine(board: CellValue[]): [number, number, number] | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return line;
    }
  }
  return null;
}

function minimax(
  board: CellValue[],
  player: "X" | "O",
): { score: number; index: number } {
  const winLine = findWinLine(board);
  if (winLine) {
    return { score: board[winLine[0]] === "O" ? 1 : -1, index: -1 };
  }
  if (board.every(Boolean)) {
    return { score: 0, index: -1 };
  }

  let best: { score: number; index: number } | null = null;
  for (let i = 0; i < board.length; i++) {
    if (board[i]) continue;
    board[i] = player;
    const result = minimax(board, player === "O" ? "X" : "O");
    board[i] = "";
    if (
      !best ||
      (player === "O" ? result.score > best.score : result.score < best.score)
    ) {
      best = { score: result.score, index: i };
    }
  }
  return best ?? { score: 0, index: -1 };
}

export function XoxView() {
  const [mode, setMode] = useState<GameMode>("cpu");
  const [board, setBoard] = useState<CellValue[]>(() => Array<CellValue>(9).fill(""));
  const [turn, setTurn] = useState<"X" | "O">("X");
  const [cpuThinking, setCpuThinking] = useState(false);
  const [score, setScore] = useState<XoxScore>(() =>
    loadLocal<XoxScore>("xoxScore", { x: 0, o: 0, draws: 0 }),
  );
  const scoredRoundRef = useRef(false);

  const winLine = findWinLine(board);
  const winner = winLine ? (board[winLine[0]] as "X" | "O") : null;
  const isDraw = !winner && board.every(Boolean);
  const isOver = Boolean(winner || isDraw);

  useEffect(() => {
    saveLocal("xoxScore", score);
  }, [score]);

  // Record outcome once per completed round
  useEffect(() => {
    if (!isOver) {
      scoredRoundRef.current = false;
      return;
    }
    if (scoredRoundRef.current) return;
    scoredRoundRef.current = true;
    setScore((prev) => ({
      x: prev.x + (winner === "X" ? 1 : 0),
      o: prev.o + (winner === "O" ? 1 : 0),
      draws: prev.draws + (isDraw ? 1 : 0),
    }));
  }, [isOver, winner, isDraw]);

  // Trigger computer response on O's turn in CPU mode
  useEffect(() => {
    if (mode !== "cpu" || turn !== "O" || isOver) {
      setCpuThinking(false);
      return;
    }
    setCpuThinking(true);
    const timer = window.setTimeout(() => {
      const next = [...board];
      const move = minimax(next, "O");
      if (move.index >= 0 && !next[move.index]) {
        next[move.index] = "O";
        setBoard(next);
        setTurn("X");
      }
      setCpuThinking(false);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [board, mode, turn, isOver]);

  function startNewGame(nextMode?: GameMode) {
    if (nextMode) setMode(nextMode);
    setBoard(Array<CellValue>(9).fill(""));
    setTurn("X");
    setCpuThinking(false);
    scoredRoundRef.current = false;
  }

  function handleCellClick(index: number) {
    if (board[index] || isOver || cpuThinking) return;
    if (mode === "cpu" && turn === "O") return;
    const next = [...board];
    next[index] = turn;
    setBoard(next);
    setTurn(turn === "X" ? "O" : "X");
  }

  function handleResetScore() {
    setScore({ x: 0, o: 0, draws: 0 });
  }

  const statusText = winner
    ? mode === "cpu"
      ? winner === "X"
        ? "You win!"
        : "Computer wins."
      : `Player ${winner} wins!`
    : isDraw
      ? "Draw game."
      : mode === "cpu"
        ? turn === "X"
          ? "Your turn (X)"
          : "Computer is choosing…"
        : `Player ${turn}'s turn`;

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
            XOX
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Works offline · Classic Tic-Tac-Toe vs unbeatable CPU or 2 players
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div
          role="group"
          aria-label="Game mode"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => startNewGame("cpu")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              mode === "cpu"
                ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            You vs Computer
          </button>
          <button
            type="button"
            onClick={() => startNewGame("two")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              mode === "two"
                ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Two Players
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Game Board Card */}
        <section className="lg:col-span-7 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 flex flex-col items-center space-y-6">
          <div className="w-full flex items-center justify-between gap-4">
            <p
              aria-live="polite"
              className="text-base font-medium text-[var(--text-primary)]"
            >
              {statusText}
            </p>
            <button
              type="button"
              onClick={() => startNewGame()}
              className="btn-gold inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>New game</span>
            </button>
          </div>

          <div
            role="grid"
            aria-label="Tic-Tac-Toe board"
            className="grid grid-cols-3 gap-3 w-full max-w-[320px]"
          >
            {board.map((val, idx) => {
              const isWinCell = Boolean(winLine?.includes(idx));
              const disabled = Boolean(val) || isOver || cpuThinking;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleCellClick(idx)}
                  aria-label={`Cell ${idx + 1}${val ? `, ${val}` : ", empty"}`}
                  className={`aspect-square rounded-xl font-display text-4xl sm:text-5xl font-semibold flex items-center justify-center border transition-colors cursor-pointer disabled:cursor-default ${
                    isWinCell
                      ? "bg-[var(--gold-soft)] border-[var(--gold)] text-[var(--gold)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--gold)] hover:enabled:border-[var(--gold)]"
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </section>

        {/* Session Scoreboard */}
        <section className="lg:col-span-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Scoreboard
            </h2>
            <button
              type="button"
              onClick={handleResetScore}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--gold)] transition-colors cursor-pointer"
            >
              Reset scores
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
              <div className="text-xs text-[var(--text-muted)]">
                {mode === "cpu" ? "You (X)" : "Player X"}
              </div>
              <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[var(--gold)]">
                {score.x}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
              <div className="text-xs text-[var(--text-muted)]">Draws</div>
              <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                {score.draws}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center">
              <div className="text-xs text-[var(--text-muted)]">
                {mode === "cpu" ? "CPU (O)" : "Player O"}
              </div>
              <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                {score.o}
              </div>
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-3 border-t border-[var(--border-subtle)]">
            In computer mode, the AI uses minimax search—perfect play from both
            sides always ends in a draw.
          </p>
        </section>
      </div>
    </div>
  );
}
