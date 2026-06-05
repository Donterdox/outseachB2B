import { z } from "zod";

// schema/ชนิดข้อมูลร่วมของผลลัพธ์ research (ใช้ได้ทุก provider) — แยกไว้กันวงจร import
export const CATEGORY_VALUES = [
  "lifestyle",
  "pharmacy",
  "dental_clinic",
  "personal_care",
  "beauty_home",
  "fmcg",
  "household",
  "other",
] as const;

export const CandidateSchema = z.object({
  shop_name: z.string(),
  category: z.enum(CATEGORY_VALUES).nullable(),
  tier: z.number().int().nullable(),
  website: z.string().nullable(),
  public_phone: z.string().nullable(),
  public_email: z.string().nullable(),
  social_links: z.array(z.object({ type: z.string(), url: z.string() })),
  area: z.string().nullable(),
  fit_score: z.number().int(),
  fit_reason: z.string(),
  sources: z.array(z.string()),
});
export const ResultSchema = z.object({ candidates: z.array(CandidateSchema) });

export type ResearchCandidate = z.infer<typeof CandidateSchema>;
export type ProgressFn = (msg: string) => void | Promise<void>;

// แปลง JSON ดิบ (เช่นจาก Gemini) ให้เป็น ResearchCandidate[] แบบ tolerant
// (ไม่ throw ถ้า field เพี้ยน — coerce/ทิ้งค่าที่ใช้ไม่ได้)
export function sanitizeCandidates(raw: unknown): ResearchCandidate[] {
  const arr = Array.isArray((raw as { candidates?: unknown })?.candidates)
    ? ((raw as { candidates: unknown[] }).candidates)
    : [];
  const out: ResearchCandidate[] = [];
  for (const item of arr) {
    const c = (item ?? {}) as Record<string, unknown>;
    const name = typeof c.shop_name === "string" ? c.shop_name.trim() : "";
    if (!name) continue;

    const category =
      typeof c.category === "string" &&
      (CATEGORY_VALUES as readonly string[]).includes(c.category)
        ? (c.category as ResearchCandidate["category"])
        : null;

    const social_links = Array.isArray(c.social_links)
      ? c.social_links
          .map((l) => l as { type?: unknown; url?: unknown })
          .filter((l) => typeof l?.url === "string" && l.url)
          .map((l) => ({ type: String(l.type ?? "link"), url: String(l.url) }))
      : [];

    out.push({
      shop_name: name,
      category,
      tier: typeof c.tier === "number" ? c.tier : null,
      website: typeof c.website === "string" ? c.website : null,
      public_phone: typeof c.public_phone === "string" ? c.public_phone : null,
      public_email: typeof c.public_email === "string" ? c.public_email : null,
      social_links,
      area: typeof c.area === "string" ? c.area : null,
      fit_score: typeof c.fit_score === "number" ? c.fit_score : 0,
      fit_reason: typeof c.fit_reason === "string" ? c.fit_reason : "",
      sources: Array.isArray(c.sources)
        ? c.sources.filter((s): s is string => typeof s === "string")
        : [],
    });
  }
  return out;
}
