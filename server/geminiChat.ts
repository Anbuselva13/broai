import { GoogleGenAI } from "@google/genai";

const DEFAULT_FREE_TIER_MODEL = "gemini-4-hydrogen";
const ALLOWED_FREE_MODELS = new Set([
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
]);

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

export interface IncomingMessage {
  role: "user" | "model";
  text: string;
}

export interface ChatHandlerResult {
  status: number;
  body: Record<string, unknown>;
}

export function getActiveModel(): string {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  return ALLOWED_FREE_MODELS.has(configured)
    ? configured
    : DEFAULT_FREE_TIER_MODEL;
}

export function getHealthStatus() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const configured = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
  return {
    ok: true,
    chatConfigured: configured,
    model: getActiveModel(),
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseMessages(body: unknown): { messages?: IncomingMessage[]; error?: string } {
  let payload = body;
  if (typeof payload === "string") {
    if (payload.length > 128 * 1024) {
      return { error: "Request body is too large." };
    }
    try {
      payload = JSON.parse(payload);
    } catch {
      return { error: "Invalid JSON body." };
    }
  }

  if (!payload || typeof payload !== "object") {
    return { error: "Invalid request body." };
  }

  const rawMessages = (payload as { messages?: unknown }).messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { error: "Please provide at least one chat message." };
  }
  if (rawMessages.length > MAX_MESSAGES) {
    return { error: `Conversation slice exceeds the ${MAX_MESSAGES}-message limit.` };
  }

  const sanitized: IncomingMessage[] = [];
  for (const item of rawMessages) {
    if (!item || typeof item !== "object") {
      return { error: "Malformed message entry." };
    }
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if (role !== "user" && role !== "model") {
      return { error: "Each message must have role 'user' or 'model'." };
    }
    if (typeof text !== "string") {
      return { error: "Message text must be a string." };
    }
    const trimmed = text.trim();
    if (!trimmed) {
      return { error: "Messages cannot be empty." };
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return {
        error: `Each message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      };
    }
    sanitized.push({ role, text: trimmed });
  }

  if (sanitized[sanitized.length - 1].role !== "user") {
    return { error: "The latest message must be from the user." };
  }

  return { messages: sanitized };
}

function classifyGeminiError(
  err: unknown,
  activeModel: string,
): { status: number; message: string; code: string } {
  const statusFromErr =
    typeof (err as { status?: unknown })?.status === "number"
      ? (err as { status: number }).status
      : undefined;
  const rawMessage =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const upper = rawMessage.toUpperCase();

  if (
    statusFromErr === 429 ||
    upper.includes("RESOURCE_EXHAUSTED") ||
    upper.includes("QUOTA") ||
    upper.includes("RATE LIMIT")
  ) {
    return {
      status: 429,
      code: "QUOTA_UNAVAILABLE",
      message:
        "Gemini Free Tier quota is currently unavailable or reached its limit. BRO AI will not switch to paid usage automatically. Please wait a moment and try again—your offline tools (Learning, XOX, and Code Lab) remain fully usable.",
    };
  }

  if (
    statusFromErr === 401 ||
    statusFromErr === 403 ||
    upper.includes("API_KEY_INVALID") ||
    upper.includes("PERMISSION_DENIED") ||
    upper.includes("API KEY NOT VALID")
  ) {
    return {
      status: 403,
      code: "INVALID_KEY",
      message:
        "The server's GEMINI_API_KEY was rejected by Google's Gemini API. Verify the key configured in your server environment (or Vercel Environment Variables) and redeploy/restart. Offline tools continue to work normally.",
    };
  }

  if (statusFromErr === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_UNAVAILABLE",
      message: `The configured free-tier model (${activeModel}) was not found for this key. Check GEMINI_MODEL in your server environment.`,
    };
  }

  return {
    status: 502,
    code: "UPSTREAM_ERROR",
    message:
      "Could not reach the Gemini API right now. Check your internet connection or try again shortly. Offline tools (Learning, XOX, and Code Lab) still work.",
  };
}

export async function handleChatRequest(body: unknown): Promise<ChatHandlerResult> {
  const parsed = parseMessages(body);
  if (parsed.error || !parsed.messages) {
    return {
      status: 400,
      body: { error: parsed.error || "Invalid input.", code: "BAD_REQUEST" },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        code: "MISSING_API_KEY",
        error:
          "GEMINI_API_KEY is not configured on the server yet. Set GEMINI_API_KEY in your server environment (or Vercel Environment Variables) and redeploy/restart. Offline features—BRO Learning, XOX, and Code Lab—work without an API key.",
      },
    };
  }

  const activeModel = getActiveModel();

  try {
    const contents = parsed.messages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    const response = await ai.models.generateContent({
      model: activeModel,
      contents,
      config: {
        systemInstruction:
          "You are BRO AI, a clear, concise, and practical assistant inside a personal workspace. Give direct, accurate answers for study help, explanations, writing, translation, and coding. Never claim to generate images, videos, or run external tools that are not connected.",
      },
    });

    const replyText = (response.text || "").trim();
    if (!replyText) {
      return {
        status: 502,
        body: {
          code: "EMPTY_RESPONSE",
          error: "Gemini returned an empty response. Try rephrasing your message.",
        },
      };
    }

    return {
      status: 200,
      body: {
        text: replyText,
        model: activeModel,
      },
    };
  } catch (err) {
    const classified = classifyGeminiError(err, activeModel);
    return {
      status: classified.status,
      body: {
        error: classified.message,
        code: classified.code,
      },
    };
  }
}
