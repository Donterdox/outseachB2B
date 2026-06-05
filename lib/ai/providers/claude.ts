import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  SUPER_PROMPT,
  EXTRACTION_PROMPT,
  buildResearchQuery,
  type ResearchParams,
} from "../prompts";
import { ResultSchema, type ResearchCandidate, type ProgressFn } from "../schema";

// Provider: Anthropic Claude + web_search/web_fetch (server tools) → structured output
const MODEL = "claude-opus-4-8";
const MAX_PAUSE_CONTINUATIONS = 8; // server-tool (web search) อาจ pause_turn หลายรอบ

function textOf(content: Anthropic.Messages.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

function searchTermOf(block: unknown): string | null {
  const b = block as {
    type?: string;
    name?: string;
    input?: { query?: string; url?: string };
  };
  if (b.type !== "server_tool_use") return null;
  if (b.name === "web_search" && b.input?.query) return b.input.query;
  if (b.name === "web_fetch" && b.input?.url) return b.input.url;
  return null;
}

export async function runResearchClaude(
  params: ResearchParams,
  onProgress: ProgressFn = () => {},
): Promise<ResearchCandidate[]> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }
  const client = new Anthropic();
  const signal = AbortSignal.timeout(5 * 60 * 1000); // backstop กันค้างถาวร

  const baseArgs = {
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" as const },
    output_config: { effort: "low" as const },
    system: [
      {
        type: "text" as const,
        text: SUPER_PROMPT,
        cache_control: { type: "ephemeral" as const },
      },
    ],
    tools: [
      { type: "web_search_20260209" as const, name: "web_search" as const },
      { type: "web_fetch_20260209" as const, name: "web_fetch" as const },
    ],
  };

  const messages: Anthropic.Messages.MessageParam[] = [
    { role: "user", content: buildResearchQuery(params) },
  ];

  await onProgress("เริ่มค้นสืบจากข้อมูลธุรกิจสาธารณะ (Claude)…");

  let searchCount = 0;
  const onBlock = (block: Anthropic.Messages.ContentBlock) => {
    const term = searchTermOf(block);
    if (term == null) return;
    searchCount++;
    void onProgress(`ค้นเว็บ/อ่านหน้าธุรกิจแล้ว ${searchCount} แหล่ง — ล่าสุด: ${term}`);
  };

  const runTurn = async () => {
    const stream = client.messages.stream({ ...baseArgs, messages }, { signal });
    stream.on("contentBlock", onBlock);
    return stream.finalMessage();
  };

  let response = await runTurn();
  let guard = 0;
  while (response.stop_reason === "pause_turn" && guard < MAX_PAUSE_CONTINUATIONS) {
    guard++;
    messages.push({ role: "assistant", content: response.content });
    response = await runTurn();
  }

  const dossier = textOf(response.content).trim();
  if (!dossier) {
    await onProgress("ไม่พบข้อมูลที่ตรงเงื่อนไข");
    return [];
  }

  await onProgress("รวบรวมข้อมูลเสร็จ กำลังสรุปและให้คะแนนความเหมาะสม…");
  const parsed = await client.messages.parse(
    {
      model: MODEL,
      max_tokens: 8000,
      thinking: { type: "disabled" },
      messages: [
        { role: "user", content: `${EXTRACTION_PROMPT}\n\n---\n${dossier}` },
      ],
      output_config: { format: zodOutputFormat(ResultSchema) },
    },
    { signal },
  );

  return parsed.parsed_output?.candidates ?? [];
}
