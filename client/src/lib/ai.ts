import type { AiBoard } from "./serialize";

const API = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export type AiMode = "cluster" | "flowchart" | "plan";

export interface ClusterResult {
  clusters: { title: string; itemIds: string[] }[];
}
export interface FlowResult {
  nodes: { id: string; label: string; kind: "start" | "step" | "decision" | "end" }[];
  edges: { from: string; to: string; label?: string }[];
}
export interface PlanResult {
  phases: { title: string; tasks: { title: string; owner?: string; estimate?: string }[] }[];
}

export type AiResponse =
  | { source: "groq" | "demo"; mode: "cluster"; result: ClusterResult }
  | { source: "groq" | "demo"; mode: "flowchart"; result: FlowResult }
  | { source: "groq" | "demo"; mode: "plan"; result: PlanResult };

export async function runAi(mode: AiMode, board: AiBoard, instructions: string, signal?: AbortSignal): Promise<AiResponse> {
  let res: Response;
  try {
    res = await fetch(`${API}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, board, instructions: instructions.trim() || undefined }),
      signal,
    });
  } catch {
    throw new Error("Could not reach the AI API. Check that the Vercel API function is deployed.");
  }
  const data = await res.json().catch(() => null);
  if (!data || typeof data !== "object") {
    throw new Error("The AI API did not return JSON. Deploy the Vercel API route and check its function logs.");
  }
  if (!res.ok) {
    const message = "error" in data && typeof data.error === "string" ? data.error : "The AI request failed.";
    throw new Error(message);
  }
  if (!("mode" in data) || !("result" in data)) {
    throw new Error("The AI API route is missing or misconfigured. Redeploy the latest GitHub commit to Vercel.");
  }
  return data as AiResponse;
}

export async function suggestCompletion(text: string, neighbors: string[], signal?: AbortSignal): Promise<string> {
  try {
    const res = await fetch(`${API}/api/ai/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, neighbors }),
      signal,
    });
    if (!res.ok) return "";
    const data = await res.json();
    return typeof data.suggestion === "string" ? data.suggestion : "";
  } catch {
    return "";
  }
}

export async function fetchHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch(`${API}/api/health`);
    if (!res.ok) return { ok: false, aiConfigured: false };
    const data = await res.json();
    return { ok: true, aiConfigured: Boolean(data.aiConfigured) };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}
