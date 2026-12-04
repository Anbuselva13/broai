import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import {
  loadLocal,
  saveLocal,
  type ChatMessage,
  type PageId,
} from "../lib/storage";
import { ChatMessageBody } from "./ChatMessageBody";

interface ChatViewProps {
  onNavigate: (page: PageId) => void;
}

interface HealthState {
  checked: boolean;
  reachable: boolean;
  chatConfigured: boolean;
  model: string;
  fallbackModels: string[];
  diagnostic?: string;
}

const DEFAULT_FALLBACK_CHAIN = [
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

const STARTER_PROMPTS = [
  "Explain how HTTP caching works in simple terms",
  "Give me 5 study flashcards on photosynthesis",
  "Write a clean responsive CSS grid snippet",
  "Summarize the difference between let, const, and var in JavaScript",
];

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ChatView({ onNavigate }: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const raw = loadLocal<
      Array<{
        id?: string;
        role: string;
        text: string;
        model?: string;
        fallbackFrom?: string[];
        error?: boolean;
        bad?: boolean;
      }>
    >("chat", []);
    return raw.map((m, idx) => ({
      id: m.id || `legacy-${idx}`,
      role: m.role === "user" ? "user" : "model",
      text: m.text,
      model: m.model,
      fallbackFrom: m.fallbackFrom,
      error: Boolean(m.error || m.bad),
    }));
  });
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState>({
    checked: false,
    reachable: true,
    chatConfigured: true,
    model: DEFAULT_FALLBACK_CHAIN[0],
    fallbackModels: DEFAULT_FALLBACK_CHAIN,
  });

  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveLocal("chat", messages);
  }, [messages]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    let cancelled = false;

    async function checkHealth(attempt = 0) {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("application/json")) {
          if (attempt === 0) {
            window.setTimeout(() => {
              if (!cancelled) void checkHealth(1);
            }, 900);
            return;
          }
          if (!cancelled) {
            setHealth({
              checked: true,
              reachable: false,
              chatConfigured: false,
              model: DEFAULT_FALLBACK_CHAIN[0],
              fallbackModels: DEFAULT_FALLBACK_CHAIN,
              diagnostic:
                res.status === 404 || !contentType.includes("application/json")
                  ? "API endpoint /api/health was not found on this host. Make sure the latest api/ files are deployed on Vercel or run locally with npm run dev."
                  : `API health check returned HTTP ${res.status}. Check your server logs or Vercel Function logs.`,
            });
          }
          return;
        }

        const data = (await res.json()) as {
          chatConfigured?: boolean;
          model?: string;
          fallbackModels?: string[];
        };
        if (cancelled) return;
        const primary = data.model || DEFAULT_FALLBACK_CHAIN[0];
        setHealth({
          checked: true,
          reachable: true,
          chatConfigured: Boolean(data.chatConfigured),
          model: primary,
          fallbackModels:
            Array.isArray(data.fallbackModels) && data.fallbackModels.length > 0
              ? data.fallbackModels
              : DEFAULT_FALLBACK_CHAIN,
        });
      } catch {
        if (attempt === 0) {
          window.setTimeout(() => {
            if (!cancelled) void checkHealth(1);
          }, 900);
          return;
        }
        if (!cancelled) {
          setHealth({
            checked: true,
            reachable: false,
            chatConfigured: false,
            model: DEFAULT_FALLBACK_CHAIN[0],
            fallbackModels: DEFAULT_FALLBACK_CHAIN,
            diagnostic:
              "Cannot reach the BRO AI API server. Check your internet connection or ensure the backend server is running.",
          });
        }
      }
    }

    void checkHealth(0);
    return () => {
      cancelled = true;
    };
  }, []);

  async function requestReply(historyForApi: ChatMessage[]) {
    setSending(true);
    setValidationError("");

    const payload = historyForApi
      .filter((m) => !m.error)
      .slice(-20)
      .map((m) => ({
        role: m.role === "user" ? ("user" as const) : ("model" as const),
        text: m.text,
      }));

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payload }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        text?: string;
        model?: string;
        fallbackFrom?: string[];
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.text) {
        const errorText =
          data.error ||
          `Server returned HTTP ${response.status}. Offline tools remain available.`;
        setMessages((prev) => [
          ...prev,
          { id: makeId(), role: "model", text: errorText, error: true, code: data.code },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            role: "model",
            text: data.text!,
            model: data.model,
            fallbackFrom: data.fallbackFrom,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: "model",
          error: true,
          code: "OFFLINE",
          text: "Cannot reach the BRO AI server. Make sure you are online and running the app via its Node server (npm run dev). Offline features—Learning, XOX, and Code Lab—continue to work.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSend(textOverride?: string) {
    if (sending) return;
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed) return;
    if (trimmed.length > 4000) {
      setValidationError("Message is too long (4,000 characters maximum).");
      return;
    }

    const cleaned = messages.filter((m) => !m.error);
    const nextHistory: ChatMessage[] = [
      ...cleaned,
      { id: makeId(), role: "user", text: trimmed },
    ];
    setMessages(nextHistory);
    setInput("");
    void requestReply(nextHistory);
  }

  function handleRegenerate() {
    if (sending || messages.length === 0) return;
    const withoutLast = messages.slice(0, -1).filter((m) => !m.error);
    if (withoutLast.length === 0 || withoutLast[withoutLast.length - 1].role !== "user") {
      return;
    }
    setMessages(withoutLast);
    void requestReply(withoutLast);
  }

  function handleNewChat() {
    if (sending) return;
    setMessages([]);
    setValidationError("");
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
            BRO AI Assistant
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Requires internet · Free Tier chain:{" "}
            {health.fallbackModels.join(" → ")} · Text chat only
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewChat}
          disabled={sending || messages.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--gold)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>New chat</span>
        </button>
      </header>

      {/* Honest disclosures & server readiness */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-5 py-4 text-sm text-[var(--text-muted)] space-y-2">
        <p>
          Messages are forwarded through your own local server to Google&apos;s
          Gemini API using a free-tier model. BRO AI never switches to paid
          billing automatically. Avoid sending passwords, private documents, or
          sensitive health details.
        </p>

        {health.checked && !health.reachable && (
          <div className="flex items-start gap-2.5 pt-2 border-t border-[var(--border-subtle)] text-[var(--danger)]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {health.diagnostic ||
                "Backend API unreachable right now."}{" "}
              Meanwhile,{" "}
              <button
                type="button"
                onClick={() => onNavigate("learn")}
                className="underline font-medium cursor-pointer"
              >
                Learning
              </button>
              ,{" "}
              <button
                type="button"
                onClick={() => onNavigate("games")}
                className="underline font-medium cursor-pointer"
              >
                XOX
              </button>
              , and{" "}
              <button
                type="button"
                onClick={() => onNavigate("code")}
                className="underline font-medium cursor-pointer"
              >
                Code Lab
              </button>{" "}
              work offline.
            </span>
          </div>
        )}

        {health.checked && health.reachable && !health.chatConfigured && (
          <div className="flex items-start gap-2.5 pt-2 border-t border-[var(--border-subtle)] text-[var(--danger)]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Server API key is not configured yet. Set{" "}
              <code className="font-mono text-xs">GEMINI_API_KEY</code> in your
              server environment (or <code className="font-mono text-xs">.env</code>{" "}
              file locally) and restart the server. Offline tools remain ready.
            </span>
          </div>
        )}
      </div>

      {/* Chat Workspace Container */}
      <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col">
        <div
          aria-live="polite"
          className="min-h-[300px] max-h-[54vh] overflow-y-auto p-5 space-y-4"
        >
          {messages.length === 0 ? (
            <div className="py-6 space-y-5">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Start a conversation
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Ask for explanations, summaries, translations, study help, or
                  code snippets.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(prompt)}
                    className="text-left px-4 py-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--gold)] text-sm text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isUser = msg.role === "user";
              const isLatest = index === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[80%] rounded-xl px-4 py-3 text-sm leading-relaxed break-words ${
                      isUser
                        ? "whitespace-pre-wrap bg-[var(--gold-soft)] text-[var(--text-primary)] border border-[var(--border-strong)]"
                        : msg.error
                          ? "whitespace-pre-wrap bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]"
                          : "bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="text-[11px] font-medium mb-1 opacity-75">
                      {isUser
                        ? "You"
                        : msg.error
                          ? "Notice"
                          : msg.fallbackFrom && msg.fallbackFrom.length > 0 && msg.model
                            ? `BRO AI · ${msg.model} (fallback)`
                            : "BRO AI"}
                    </div>
                    {isUser || msg.error ? (
                      <div>{msg.text}</div>
                    ) : (
                      <ChatMessageBody text={msg.text} />
                    )}

                    {!isUser && !msg.error && (
                      <div className="flex items-center gap-4 mt-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="inline-flex items-center gap-1.5 text-[var(--gold)] hover:underline cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {isLatest && (
                          <button
                            type="button"
                            disabled={sending}
                            onClick={handleRegenerate}
                            className="inline-flex items-center gap-1.5 text-[var(--gold)] hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}

                    {msg.error && isLatest && (
                      <div className="flex flex-wrap items-center gap-4 mt-3 pt-2 border-t border-[var(--danger)]/30 text-xs">
                        <button
                          type="button"
                          disabled={sending}
                          onClick={handleRegenerate}
                          className="inline-flex items-center gap-1.5 font-semibold underline cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Try again</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate("learn")}
                          className="underline cursor-pointer"
                        >
                          Use BRO Learning offline
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate("games")}
                          className="underline cursor-pointer"
                        >
                          Play XOX offline
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--gold)]" aria-hidden="true" />
              <span>Waiting for Gemini response…</span>
            </div>
          )}
          <div ref={logEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-[var(--border-subtle)] space-y-3"
        >
          <textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (validationError) setValidationError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            aria-label="Message BRO AI"
            placeholder="Ask for an explanation, summary, translation, code, or homework help…"
            className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-y focus:border-[var(--gold)] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-muted)]">
              {validationError ? (
                <span className="text-[var(--danger)]">{validationError}</span>
              ) : (
                <span>
                  Press Enter to send · Shift+Enter for a new line ·{" "}
                  <span className="font-mono tabular-nums">
                    {input.length}/4000
                  </span>
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-gold inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
