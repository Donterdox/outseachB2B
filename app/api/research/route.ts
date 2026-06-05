import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { processJob } from "@/lib/ai/processJob";
import type { ContactCategory } from "@/lib/supabase/types";

// Enqueue: สร้าง research_job (queued) → trigger processor แบบ fire-and-forget → คืน jobId ทันที
// งานหนักไปอยู่ที่ /api/research/process ซึ่งรันแยกจาก request ของเบราว์เซอร์
// → ออกจากหน้า/รีโหลด/ปิดแท็บ งานไม่หลุด

export const dynamic = "force-dynamic";

const MAX_LIMIT = 25;

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    category?: ContactCategory | "";
    area?: string;
    keywords?: string;
    limit?: number;
    provider?: "claude" | "gemini";
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const provider: "claude" | "gemini" =
    body.provider === "gemini" || body.provider === "claude"
      ? body.provider
      : process.env.AI_PROVIDER === "gemini"
        ? "gemini"
        : "claude";

  const params = {
    category: body.category ?? "",
    area: body.area ?? "",
    keywords: body.keywords ?? "",
    limit: Math.min(Math.max(Number(body.limit) || 5, 1), MAX_LIMIT),
    provider,
  };

  const { data: job, error } = await supabase
    .from("research_jobs")
    .insert({ params, status: "queued" })
    .select("id")
    .single();
  if (error || !job) {
    return NextResponse.json(
      { error: error?.message ?? "ไม่สามารถสร้าง job ได้" },
      { status: 500 },
    );
  }

  // เรียก processor ตรง ๆ ในโปรเซสเดียวกันแบบ detached (ไม่ await) — คืน response ทันที
  // บน dev/self-host (Node persistent) งานจะรันต่อจนจบแม้เบราว์เซอร์ออกไปแล้ว
  // (บน Vercel serverless function อาจ freeze หลังคืน response → ใช้ /api/research/process
  //  ผ่าน waitUntil หรือ worker ภายนอกแทน ดูหมายเหตุ deploy ใน CLAUDE.md)
  void processJob(job.id).catch((e) => {
    console.error("[research] processJob crashed:", e instanceof Error ? e.message : e);
  });

  return NextResponse.json({ jobId: job.id, status: "queued" });
}
