import { NextResponse } from "next/server";
import { processJob } from "@/lib/ai/processJob";

// Worker endpoint สำหรับ serverless/worker ภายนอก (เช่น Vercel + cron/queue)
// บน dev/self-host เราเรียก processJob ตรง ๆ จาก enqueue route แทน (ดู app/api/research/route.ts)

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const secret = process.env.INTERNAL_API_SECRET;
  if (secret && req.headers.get("x-internal-secret") !== secret) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let jobId: string;
  try {
    ({ jobId } = await req.json());
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!jobId) {
    return NextResponse.json({ error: "missing jobId" }, { status: 400 });
  }

  await processJob(jobId);
  return NextResponse.json({ ok: true });
}
