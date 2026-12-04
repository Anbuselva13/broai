import { GoogleGenAI } from "@google/genai";

const FREE_MODEL_CHAIN = [
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
] as const;

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

interface IncomingMessage {
  role: "user" | "model";
  text: string;
}

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  setHeader(name: string, value: string): void;
  status(code: number): VercelRes;
  json(payload: unknown): void;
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

function classifyError(err: unknown, attemptedModels: string[]) {
  const statusFromErr =
    typeof (err as { status?: unknown })?.status === "number"
      ? (err as { status: number }).status
      : undefined;
  const rawMessage =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const upper = rawMessage.toUpperCase();
  const triedList = attemptedModels.join(" → ");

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
      shouldFallback: false,
      message:
        "The server's GEMINI_API_KEY was rejected by Google's Gemini API. Verify GEMINI_API_KEY in Vercel Environment Variables and redeploy. Offline tools continue to work normally.",
    };
  }

  if (
    statusFromErr === 429 ||
    upper.includes("RESOURCE_EXHAUSTED") ||
    upper.includes("QUOTA") ||
    upper.includes("RATE LIMIT")
  ) {
    return {
      status: 429,
      code: "QUOTA_UNAVAILABLE",
      shouldFallback: true,
      message: `Gemini Free Tier quota is currently unavailable across all fallback models tried (${triedList}). BRO AI will not switch to paid usage automatically. Please wait a moment and try again—your offline tools (Learning, XOX, and Code Lab) remain fully usable.`,
    };
  }

  if (statusFromErr === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_UNAVAILABLE",
      shouldFallback: true,
      message: `None of the free-tier models in the fallback chain (${triedList}) were available for this API key. Offline tools continue to work.`,
    };
  }

  return {
    status: 502,
    code: "UPSTREAM_ERROR",
    shouldFallback: true,
    message: `Could not get a response from any free-tier Gemini model (${triedList}). Check your internet connection or try again shortly. Offline tools (Learning, XOX, and Code Lab) still work.`,
  };
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  res.setHeader("Cache-Control", "no-store");

  const parsed = parseMessages(req.body);
  if (parsed.error || !parsed.messages) {
    res.status(400).json({ error: parsed.error || "Invalid input.", code: "BAD_REQUEST" });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    res.status(503).json({
      code: "MISSING_API_KEY",
      error:
        "GEMINI_API_KEY is not configured on the server yet. Add GEMINI_API_KEY in Vercel Environment Variables (or local .env) and redeploy. Offline features—BRO Learning, XOX, and Code Lab—work without an API key.",
    });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const contents = parsed.messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const attempted: string[] = [];
  let lastError: unknown = null;

  for (const model of FREE_MODEL_CHAIN) {
    attempted.push(model);
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction:
            "You are BRO AI, a clear, concise, and practical assistant inside a personal workspace. Give direct, accurate answers for study help, explanations, writing, translation, and coding. Never claim to generate images, videos, or run external tools that are not connected.",
        },
      });

      const replyText = (response.text || "").trim();
      if (!replyText) {
        lastError = new Error(`Empty response from ${model}`);
        continue;
      }

      const fallbackFrom = attempted.slice(0, -1);
      res.status(200).json({
        text: replyText,
        model,
        ...(fallbackFrom.length > 0 ? { fallbackFrom } : {}),
      });
      return;
    } catch (err) {
      lastError = err;
      const classified = classifyError(err, attempted);
      if (!classified.shouldFallback) {
        res.status(classified.status).json({
          error: classified.message,
          code: classified.code,
          attemptedModels: attempted,
        });
        return;
      }
    }
  }

  const finalError = classifyError(lastError, attempted);
  res.status(finalError.status).json({
    error: finalError.message,
    code: finalError.code,
    attemptedModels: attempted,
  });
}
