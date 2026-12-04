import { getHealthStatus } from "../server/geminiChat";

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

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json(getHealthStatus());
}
