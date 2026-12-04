const FREE_MODEL_CHAIN = [
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
] as const;

interface VercelReq {
  method?: string;
}

interface VercelRes {
  setHeader(name: string, value: string): void;
  status(code: number): VercelRes;
  json(payload: unknown): void;
}

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const chatConfigured = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    chatConfigured,
    model: FREE_MODEL_CHAIN[0],
    fallbackModels: [...FREE_MODEL_CHAIN],
  });
}
