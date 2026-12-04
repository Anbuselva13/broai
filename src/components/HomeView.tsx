import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CloudSun,
  Code2,
  Gamepad2,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { CrownLogo } from "./CrownLogo";
import {
  clearAllBroData,
  loadLocal,
  type ChatMessage,
  type Flashcard,
  type PageId,
  type WeatherRecord,
} from "../lib/storage";

interface HomeViewProps {
  onNavigate: (page: PageId) => void;
  onDataCleared: () => void;
}

interface WorkspaceTile {
  id: PageId;
  title: string;
  description: string;
  requirement: string;
  icon: typeof MessageSquare;
}

const WORKSPACE_TILES: WorkspaceTile[] = [
  {
    id: "chat",
    title: "BRO AI Assistant",
    description:
      "Chat with Gemini through your local Express server for explanations, summaries, writing, and code help.",
    requirement: "Requires internet · Server API key",
    icon: MessageSquare,
  },
  {
    id: "learn",
    title: "BRO LEARNING",
    description:
      "Create flip flashcards and run 15, 25, or 45-minute focus sessions directly in your browser.",
    requirement: "Works offline",
    icon: BookOpen,
  },
  {
    id: "weather",
    title: "BRO WEATHER",
    description:
      "Search any city for live temperature, humidity, wind speed, and a 5-day forecast via Open-Meteo.",
    requirement: "Requires internet · No API key",
    icon: CloudSun,
  },
  {
    id: "games",
    title: "XOX",
    description:
      "Play classic Tic-Tac-Toe offline against an unbeatable computer opponent or a friend on the same device.",
    requirement: "Works offline",
    icon: Gamepad2,
  },
  {
    id: "code",
    title: "BRO CODE LAB",
    description:
      "Write HTML, CSS, and JavaScript side by side, preview in a sandboxed frame, and download a standalone file.",
    requirement: "Works offline",
    icon: Code2,
  },
];

export function HomeView({ onNavigate, onDataCleared }: HomeViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const savedChats = loadLocal<ChatMessage[]>("chat", []).filter((m) => !m.error);
  const savedCards = loadLocal<Flashcard[]>("cards", []);
  const savedWeather = loadLocal<WeatherRecord | null>("wx", null);

  function handleConfirmClear() {
    clearAllBroData();
    setConfirmClear(false);
    onDataCleared();
  }

  return (
    <div className="space-y-10">
      {/* Hero Header */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 pb-8 border-b border-[var(--border-subtle)]">
        <div className="space-y-3 max-w-2xl">
          <div className="flex items-center gap-3">
            <CrownLogo className="w-9 h-9 shrink-0" />
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
              Welcome to BRO AI
            </h1>
          </div>
          <p className="text-base text-[var(--text-muted)] leading-relaxed">
            One black-and-gold workspace for Gemini chat, offline study tools,
            city weather forecasts, XOX, and sandboxed HTML prototyping.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("chat")}
          className="btn-gold inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <span>Open BRO AI Chat</span>
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {/* Primary Workspace Grid */}
      <section aria-labelledby="workspace-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="workspace-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Workspace Modules
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            5 active modules · Text &amp; utility tools only
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {WORKSPACE_TILES.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onNavigate(tile.id)}
                className="group text-left flex flex-col justify-between p-5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--gold)] transition-colors duration-150 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className="w-4 h-4 text-[var(--gold)] shrink-0"
                        aria-hidden="true"
                      />
                      <h3 className="text-lg font-semibold text-[var(--text-primary)] truncate">
                        {tile.title}
                      </h3>
                    </div>
                    <ArrowUpRight
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--gold)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    {tile.description}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--gold)]">
                  {tile.requirement}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Local Storage Summary & Data Controls */}
      <section
        aria-labelledby="local-data-heading"
        className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2
              id="local-data-heading"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              Your data stays in this browser
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Chats, flashcards, Code Lab drafts, and the last weather forecast
              are stored locally in your browser. Nothing is stored on a BRO AI
              database. Image and video generation are not connected in this
              version.
            </p>
          </div>

          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--danger)] hover:text-[var(--danger)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Clear all local data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmClear}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)] transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3.5 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[var(--border-subtle)]">
          <div>
            <div className="text-xs text-[var(--text-muted)]">Saved chat messages</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              {savedChats.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)]">Flashcards in deck</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              {savedCards.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)]">Cached weather city</div>
            <div className="mt-1 text-sm font-medium text-[var(--text-primary)] truncate">
              {savedWeather ? savedWeather.place : "None cached yet"}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
