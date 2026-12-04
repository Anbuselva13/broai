import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { loadLocal, saveLocal, type Flashcard } from "../lib/storage";

const PRESET_MINUTES = [15, 25, 45] as const;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Audio playback optional if blocked by browser autoplay policy
  }
}

export function LearningView() {
  const [cards, setCards] = useState<Flashcard[]>(() => {
    const raw = loadLocal<Array<{ id?: string; front?: string; back?: string; f?: string; b?: string }>>(
      "cards",
      [],
    );
    return raw
      .map((item, index) => ({
        id: item.id || `card-${index}-${Date.now()}`,
        front: item.front ?? item.f ?? "",
        back: item.back ?? item.b ?? "",
      }))
      .filter((c) => c.front && c.back);
  });

  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [query, setQuery] = useState("");
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  // Focus timer state
  const [minutes, setMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [completedBanner, setCompletedBanner] = useState<boolean>(false);
  const [sessionsCompleted, setSessionsCompleted] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  useEffect(() => {
    saveLocal("cards", cards);
  }, [cards]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setHasStarted(false);
          setCompletedBanner(true);
          setSessionsCompleted((s) => s + 1);
          if (soundEnabled) playGentleChime();
          return minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, minutes, soundEnabled]);

  function handleAddCard(e: React.FormEvent) {
    e.preventDefault();
    const f = front.trim();
    const b = back.trim();
    if (!f || !b) return;
    const next: Flashcard = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      front: f,
      back: b,
    };
    setCards((prev) => [next, ...prev]);
    setFront("");
    setBack("");
  }

  function handleDeleteCard(id: string) {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setFlippedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function toggleFlip(id: string) {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleSelectPreset(mins: number) {
    if (running) return;
    setMinutes(mins);
    setSecondsLeft(mins * 60);
    setHasStarted(false);
    setCompletedBanner(false);
  }

  function handleToggleTimer() {
    setCompletedBanner(false);
    if (running) {
      setRunning(false);
    } else {
      setHasStarted(true);
      setRunning(true);
    }
  }

  function handleResetTimer() {
    setRunning(false);
    setHasStarted(false);
    setCompletedBanner(false);
    setSecondsLeft(minutes * 60);
  }

  const totalSeconds = minutes * 60;
  const progressPct = Math.min(
    100,
    Math.max(0, ((totalSeconds - secondsLeft) / totalSeconds) * 100),
  );

  const filteredCards = query.trim()
    ? cards.filter(
        (c) =>
          c.front.toLowerCase().includes(query.toLowerCase()) ||
          c.back.toLowerCase().includes(query.toLowerCase()),
      )
    : cards;

  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-[var(--border-subtle)] space-y-1.5">
        <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
          BRO LEARNING
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Works offline · Flashcards and Focus Timer saved in your browser
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Flashcards Panel */}
        <section className="lg:col-span-7 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Flashcards
            </h2>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {cards.length} {cards.length === 1 ? "card" : "cards"}
            </span>
          </div>

          <form onSubmit={handleAddCard} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={front}
                onChange={(e) => setFront(e.target.value)}
                aria-label="Flashcard question"
                placeholder="Question (front)"
                className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--gold)] focus:outline-none"
              />
              <input
                type="text"
                value={back}
                onChange={(e) => setBack(e.target.value)}
                aria-label="Flashcard answer"
                placeholder="Answer (back)"
                className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--gold)] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-muted)]">
                Click any card below to flip between question and answer.
              </span>
              <button
                type="submit"
                disabled={!front.trim() || !back.trim()}
                className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add card</span>
              </button>
            </div>
          </form>

          {cards.length > 2 && (
            <div className="relative">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter flashcards"
                placeholder="Filter cards…"
                className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] pl-9 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--gold)] focus:outline-none"
              />
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border-subtle)]">
            {filteredCards.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-6 text-center">
                {cards.length === 0
                  ? "No flashcards yet. Add a question and answer above to begin."
                  : "No flashcards match your filter."}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredCards.map((card) => {
                  const isFlipped = Boolean(flippedIds[card.id]);
                  return (
                    <div
                      key={card.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleFlip(card.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleFlip(card.id);
                        }
                      }}
                      className={`relative min-h-[120px] p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between ${
                        isFlipped
                          ? "bg-[var(--gold-soft)] border-[var(--gold)]"
                          : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-medium text-[var(--gold)]">
                          {isFlipped ? "Answer" : "Question"}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete flashcard"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCard(card.id);
                          }}
                          className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed break-words">
                        {isFlipped ? card.back : card.front}
                      </p>
                      <span className="mt-3 text-[11px] text-[var(--text-muted)]">
                        Click to view {isFlipped ? "question" : "answer"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Focus Timer Panel */}
        <section className="lg:col-span-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Focus Timer
            </h2>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? "Mute completion chime" : "Enable completion chime"}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{soundEnabled ? "Chime on" : "Muted"}</span>
            </button>
          </div>

          {/* Preset Duration Segmented Control */}
          <div
            role="group"
            aria-label="Focus duration presets"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            {PRESET_MINUTES.map((preset) => {
              const active = minutes === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={running}
                  onClick={() => handleSelectPreset(preset)}
                  className={`py-2 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    active
                      ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {preset} min
                </button>
              );
            })}
          </div>

          {/* Timer Readout */}
          <div className="py-4 text-center space-y-4">
            <div
              aria-live="off"
              className="font-display text-6xl font-semibold tracking-tight tabular-nums text-[var(--gold)]"
            >
              {formatTimer(secondsLeft)}
            </div>

            <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full bg-[var(--gold)] transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </div>

          {completedBanner && (
            <div
              role="status"
              className="flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[var(--success-soft)] border border-[var(--success)] text-sm text-[var(--success)]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Focus session finished. Take a short break or start another.</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleTimer}
              className="btn-gold inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{hasStarted ? "Resume" : "Start"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetTimer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--gold)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Completed this visit</span>
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {sessionsCompleted}
            </span>
          </div>
        </section>
      </div>

      {/* Honest Scope Note */}
      <p className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-5 py-4 text-sm text-[var(--text-muted)]">
        Notes, quizzes, maths practice, and other study tools from{" "}
        <code className="font-mono text-xs">bro learning.html</code> are not
        included in this first version because only the combined starter file
        was attached. Attach{" "}
        <code className="font-mono text-xs">bro learning.html</code> in a
        follow-up message to merge those tools in.
      </p>
    </div>
  );
}
