import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { runResearch } from "@/lib/ai/research";
import { tierForCategory } from "@/lib/tiers";
import { norm, digits, host } from "@/lib/dedupe";
import type {
  ContactCategory,
  LeadCandidateInsert,
  ProgressEntry,
  ResearchParams,
} from "@/lib/supabase/types";

// ประมวลผล research job: ค้นสืบจริง → dedupe → insert คิว → อัปเดตสถานะ
// เรียกได้ทั้งแบบ detached ใน enqueue route (dev/self-host) และผ่าน process route (worker/serverless)
// ใช้ service-role client (ไม่มี session) จึงต้องระบุ owner_id เองทุก insert

function clampScore(n: number | null | undefined): number | null {
  if (n == null || Number.isNaN(n)) return null;
  return Math.min(100, Math.max(0, Math.round(n)));
}

export async function processJob(jobId: string): Promise<void> {
  const db = createServiceClient();

  const { data: job, error: jobErr } = await db
    .from("research_jobs")
    .select("*")
    .eq("id", jobId)
    .single();
  if (jobErr || !job) {
    console.error(`[research] job ${jobId} not found:`, jobErr?.message);
    return;
  }
  if (job.status !== "queued") {
    console.log(`[research] job ${jobId} already ${job.status} — skip`);
    return;
  }

  console.log(`[research] processJob start ${jobId}`, job.params);

  const log: ProgressEntry[] = [];
  const report = async (msg: string) => {
    log.push({ at: new Date().toISOString(), msg });
    await db
      .from("research_jobs")
      .update({ progress_step: msg, progress_log: log })
      .eq("id", jobId);
  };

  await db.from("research_jobs").update({ status: "running" }).eq("id", jobId);

  try {
    const p = (job.params ?? {}) as ResearchParams;
    const candidates = await runResearch(
      {
        category: p.category ?? "",
        area: p.area ?? "",
        keywords: p.keywords ?? "",
        limit: p.limit ?? 5,
        provider: p.provider,
      },
      report,
    );
    await report(`ได้ candidate ${candidates.length} ราย กำลังคัดกรองรายการซ้ำ…`);

    // dedupe กับ contacts + candidate ในคิว ของ owner คนนี้
    const [{ data: existingContacts }, { data: existingCandidates }] =
      await Promise.all([
        db
          .from("contacts")
          .select("shop_name, website, phone, email")
          .eq("owner_id", job.owner_id),
        db
          .from("lead_candidates")
          .select("shop_name, website, public_phone, public_email")
          .eq("owner_id", job.owner_id)
          .eq("status", "pending_review"),
      ]);

    const seenNames = new Set<string>();
    const seenHosts = new Set<string>();
    const seenPhones = new Set<string>();
    const seenEmails = new Set<string>();
    for (const c of existingContacts ?? []) {
      seenNames.add(norm(c.shop_name));
      if (c.website) seenHosts.add(host(c.website));
      if (c.phone) seenPhones.add(digits(c.phone));
      if (c.email) seenEmails.add(norm(c.email));
    }
    for (const c of existingCandidates ?? []) {
      seenNames.add(norm(c.shop_name));
      if (c.website) seenHosts.add(host(c.website));
      if (c.public_phone) seenPhones.add(digits(c.public_phone));
      if (c.public_email) seenEmails.add(norm(c.public_email));
    }

    const researchQuery = [p.category, p.area, p.keywords]
      .filter(Boolean)
      .join(" · ");
    const fresh: LeadCandidateInsert[] = [];
    let duplicates = 0;

    for (const c of candidates) {
      if (!c.shop_name?.trim()) continue;
      const isDup =
        seenNames.has(norm(c.shop_name)) ||
        (c.website && seenHosts.has(host(c.website))) ||
        (c.public_phone && seenPhones.has(digits(c.public_phone))) ||
        (c.public_email && seenEmails.has(norm(c.public_email)));
      if (isDup) {
        duplicates++;
        continue;
      }
      seenNames.add(norm(c.shop_name));
      if (c.website) seenHosts.add(host(c.website));

      const category = (c.category ?? null) as ContactCategory | null;
      fresh.push({
        owner_id: job.owner_id,
        shop_name: c.shop_name.trim(),
        category,
        tier: c.tier ?? tierForCategory(category),
        website: c.website,
        public_phone: c.public_phone,
        public_email: c.public_email,
        social_links: c.social_links ?? [],
        area: c.area,
        fit_score: clampScore(c.fit_score),
        fit_reason: c.fit_reason,
        sources: c.sources ?? [],
        research_query: researchQuery || null,
        status: "pending_review",
      });
    }

    let inserted = 0;
    if (fresh.length > 0) {
      const { data, error } = await db
        .from("lead_candidates")
        .insert(fresh)
        .select("id");
      if (error) throw new Error(error.message);
      inserted = data?.length ?? 0;
    }

    await db
      .from("research_jobs")
      .update({
        status: "done",
        found: candidates.length,
        inserted,
        duplicates,
        progress_step: `เสร็จแล้ว · เพิ่มเข้าคิว ${inserted} · ซ้ำ/ข้าม ${duplicates}`,
        finished_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    console.log(
      `[research] processJob done ${jobId} — found ${candidates.length}, inserted ${inserted}, dup ${duplicates}`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[research] processJob error ${jobId}:`, message);
    await db
      .from("research_jobs")
      .update({
        status: "error",
        error: message,
        finished_at: new Date().toISOString(),
      })
      .eq("id", jobId);
  }
}
