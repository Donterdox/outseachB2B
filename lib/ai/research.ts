import "server-only";
import { runResearchClaude } from "./providers/claude";
import { runResearchGemini } from "./providers/gemini";
import type { ResearchParams } from "./prompts";
import type { ResearchCandidate, ProgressFn } from "./schema";

// re-export เพื่อให้ผู้เรียกเดิม (processJob) import จากที่นี่ได้เหมือนเดิม
export type { ResearchCandidate, ProgressFn } from "./schema";

export type AiProvider = "claude" | "gemini";

// dispatcher: เลือก provider จาก params.provider → env AI_PROVIDER → default 'claude'
export async function runResearch(
  params: ResearchParams,
  onProgress: ProgressFn = () => {},
): Promise<ResearchCandidate[]> {
  const provider: AiProvider =
    params.provider ??
    (process.env.AI_PROVIDER === "gemini" ? "gemini" : "claude");

  if (provider === "gemini") return runResearchGemini(params, onProgress);
  return runResearchClaude(params, onProgress);
}
