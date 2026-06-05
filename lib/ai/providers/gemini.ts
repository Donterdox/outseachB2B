import "server-only";
import { GoogleGenAI, Type } from "@google/genai";
import {
  SUPER_PROMPT,
  EXTRACTION_PROMPT,
  buildResearchQuery,
  type ResearchParams,
} from "../prompts";
import { sanitizeCandidates, type ResearchCandidate, type ProgressFn } from "../schema";

// Provider: Google Gemini + Google Search grounding → structured JSON output
// ใช้โมเดล free-tier (gemini-2.5-flash) ทำ 2 เฟสเหมือน Claude: ค้น → สรุปเป็น JSON
const MODEL = "gemini-2.5-flash";

// responseSchema ของ Gemini (โครงสร้างเดียวกับ lead_candidates) — ใช้ตอนเฟสสรุป JSON
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    candidates: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          shop_name: { type: Type.STRING },
          category: { type: Type.STRING, nullable: true },
          tier: { type: Type.INTEGER, nullable: true },
          website: { type: Type.STRING, nullable: true },
          public_phone: { type: Type.STRING, nullable: true },
          public_email: { type: Type.STRING, nullable: true },
          social_links: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                url: { type: Type.STRING },
              },
              required: ["type", "url"],
            },
          },
          area: { type: Type.STRING, nullable: true },
          fit_score: { type: Type.INTEGER },
          fit_reason: { type: Type.STRING },
          sources: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["shop_name", "fit_score", "fit_reason"],
      },
    },
  },
  required: ["candidates"],
};

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini ${label} timeout`)), ms),
    ),
  ]);
}

export async function runResearchGemini(
  params: ResearchParams,
  onProgress: ProgressFn = () => {},
): Promise<ResearchCandidate[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const ai = new GoogleGenAI({ apiKey });

  // ── Phase 1: ค้นด้วย Google Search grounding → research dossier
  await onProgress("เริ่มค้นสืบจากข้อมูลธุรกิจสาธารณะ (Gemini)…");
  const r1 = await withTimeout(
    ai.models.generateContent({
      model: MODEL,
      contents: buildResearchQuery(params),
      config: {
        systemInstruction: SUPER_PROMPT,
        tools: [{ googleSearch: {} }],
      },
    }),
    4 * 60 * 1000,
    "search",
  );

  const dossier = (r1.text ?? "").trim();
  const queries = r1.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? [];
  await onProgress(
    queries.length
      ? `ค้นเว็บแล้ว ${queries.length} คำค้น (Gemini) — ล่าสุด: ${queries[queries.length - 1]}`
      : "ค้นข้อมูลเสร็จ กำลังสรุป…",
  );
  if (!dossier) {
    await onProgress("ไม่พบข้อมูลที่ตรงเงื่อนไข");
    return [];
  }

  // ── Phase 2: สรุปเป็น JSON ตาม schema (ไม่ใช้ tool)
  await onProgress("รวบรวมข้อมูลเสร็จ กำลังสรุปและให้คะแนนความเหมาะสม…");
  const r2 = await withTimeout(
    ai.models.generateContent({
      model: MODEL,
      contents: `${EXTRACTION_PROMPT}\n\n---\n${dossier}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
    2 * 60 * 1000,
    "extract",
  );

  let parsed: unknown = {};
  try {
    parsed = JSON.parse(r2.text ?? "{}");
  } catch {
    parsed = {};
  }
  return sanitizeCandidates(parsed);
}
